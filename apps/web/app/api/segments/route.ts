import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api-response";
import {
  generateSegments,
  generateHtmAlignSegments,
  generateVisionOnlySegments,
  generateVisionTextSegments,
  getClient,
  refineBoundaries,
  resolveVideoPath,
  resolveWordTimestampsPath,
  uploadVideo,
  resolveMimeType,
} from "@/lib/gemini";
import { getGeminiModel } from "@/lib/config";

export const runtime = "nodejs";
export const maxDuration = 300;

type SegmentMode = "heuristic" | "gemini-grouped" | "vision-only" | "vision-text" | "full-refined";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const videoId = body?.videoId as string | undefined;
    const mode = (body?.mode as SegmentMode | undefined) ?? "gemini-grouped";

    if (!videoId) {
      return jsonError("videoId is required", 400);
    }

    const videoPath = await resolveVideoPath(videoId);

    if (mode === "vision-only") {
      const { segments } = await generateVisionOnlySegments(videoPath);
      return jsonOk(segments);
    }

    if (mode === "vision-text") {
      const wordTimestampsPath = await resolveWordTimestampsPath(videoId);
      const { segments } = await generateVisionTextSegments(videoPath, wordTimestampsPath);
      return jsonOk(segments);
    }

    const wordTimestampsPath = await resolveWordTimestampsPath(videoId);

    if (mode === "heuristic") {
      const client = getClient();
      const model = getGeminiModel();
      const uploaded = await uploadVideo(client, videoPath);
      const fileUri = uploaded.uri;
      if (!fileUri) throw new Error("Uploaded file has no URI");
      const mimeType = resolveMimeType(uploaded);
      const { segments } = await generateHtmAlignSegments(
        client, model, fileUri, mimeType, videoPath, wordTimestampsPath,
        { skipGeminiGrouping: true }
      );
      return jsonOk(segments);
    }

    const { segments } = await generateSegments(videoPath, wordTimestampsPath);

    if (mode === "full-refined") {
      const { segments: refined } = await refineBoundaries(videoPath, segments);
      return jsonOk(refined);
    }

    return jsonOk(segments);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Segmentation failed";
    return jsonError(message, 500);
  }
}
