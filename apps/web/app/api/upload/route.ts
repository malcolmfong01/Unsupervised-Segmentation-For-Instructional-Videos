import fs from "fs/promises";
import path from "path";
import { NextRequest } from "next/server";
import {
  ALLOWED_EXTENSIONS,
  getMaxUploadBytes,
  getUploadDir,
} from "@/lib/config";
import { jsonError, jsonOk } from "@/lib/api-response";
import { convertMpgToMp4 } from "@/lib/ffmpeg";
import { transcribeVideoFile } from "@/lib/transcription-client";

export const runtime = "nodejs";
export const maxDuration = 600;

function secureFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return jsonError("No file provided", 400);
    }

    const ext = path.extname(file.name).slice(1).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return jsonError(
        "Invalid file type. Allowed: mp4, webm, ogg, mpg, mpeg",
        400
      );
    }

    if (file.size > getMaxUploadBytes()) {
      return jsonError("File exceeds maximum upload size (100 MB)", 413);
    }

    const uploadDir = getUploadDir();
    await fs.mkdir(uploadDir, { recursive: true });

    let filename = secureFilename(file.name);
    let filepath = path.join(uploadDir, filename);

    await fs.writeFile(filepath, Buffer.from(await file.arrayBuffer()));

    if (ext === "mpg" || ext === "mpeg") {
      const mp4Name = `${path.parse(filename).name}.mp4`;
      const mp4Path = path.join(uploadDir, mp4Name);
      await convertMpgToMp4(filepath, mp4Path);
      await fs.unlink(filepath).catch(() => undefined);
      filename = mp4Name;
      filepath = mp4Path;
    }

    await transcribeVideoFile(filepath, uploadDir);

    const videoId = path.parse(filename).name;
    const outExt = path.extname(filename).slice(1).toLowerCase();
    const mimeTypes: Record<string, string> = {
      mp4: "video/mp4",
      webm: "video/webm",
      ogg: "video/ogg",
      mpeg: "video/mp4",
    };

    return jsonOk({
      videoId,
      videoUrl: `/api/uploads/${filename}`,
      mimeType: mimeTypes[outExt] ?? "video/mp4",
      transcriptionStatus: "completed",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    return jsonError(message, 500);
  }
}
