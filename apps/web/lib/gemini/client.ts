import fs from "fs/promises";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { parseWordTimestamps, type WordEntry } from "@unsupervised-segmentation/shared";
import { getUploadDir } from "../config";

const FILE_POLL_MS = 1000;
const FILE_POLL_MAX_ATTEMPTS = 120;
const DEFAULT_MIME_TYPE = "video/mp4";

let cachedClient: GoogleGenAI | null = null;

export function getClient(): GoogleGenAI {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.GEMINI_API_KEY;
  const key = apiKey?.trim();
  if (!key || key === "your_key_here") {
    throw new Error(
      "GEMINI_API_KEY is not set. Edit apps/web/.env.local and add a free key from https://aistudio.google.com/apikey — then restart npm run dev."
    );
  }
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

async function waitForFileActive(
  client: GoogleGenAI,
  fileName: string
): Promise<void> {
  for (let attempt = 0; attempt < FILE_POLL_MAX_ATTEMPTS; attempt++) {
    const fileInfo = await client.files.get({ name: fileName });
    if (fileInfo.state === "ACTIVE") return;
    if (fileInfo.state === "FAILED") {
      throw new Error(`Gemini file processing failed: ${fileName}`);
    }
    await new Promise((resolve) => setTimeout(resolve, FILE_POLL_MS));
  }
  throw new Error("Timed out waiting for Gemini to process the video");
}

export async function uploadVideo(client: GoogleGenAI, videoPath: string) {
  const uploaded = await client.files.upload({ file: videoPath });
  if (!uploaded.name) {
    throw new Error("Failed to upload video to Gemini");
  }
  await waitForFileActive(client, uploaded.name);
  return uploaded;
}

export function resolveMimeType(uploaded: { mimeType?: string }): string {
  return uploaded.mimeType ?? DEFAULT_MIME_TYPE;
}

export async function resolveVideoPath(videoId: string): Promise<string> {
  const uploadDir = getUploadDir();
  for (const ext of ["mp4", "webm", "ogg", "mpeg"]) {
    const candidate = path.join(uploadDir, `${videoId}.${ext}`);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error(`Video not found for id: ${videoId}`);
}

export async function resolveWordTimestampsPath(
  videoId: string
): Promise<string> {
  const uploadDir = getUploadDir();
  const perVideoPath = path.join(uploadDir, `${videoId}_word_timestamps.txt`);
  try {
    await fs.access(perVideoPath);
    return perVideoPath;
  } catch {
    const legacyPath = path.join(uploadDir, "word_timestamps.txt");
    await fs.access(legacyPath);
    return legacyPath;
  }
}

export async function readWordEntries(wordTimestampsPath: string): Promise<WordEntry[]> {
  const wordContent = await fs.readFile(wordTimestampsPath, "utf-8");
  return parseWordTimestamps(wordContent);
}
