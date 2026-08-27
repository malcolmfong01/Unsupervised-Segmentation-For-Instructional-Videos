import type { SegmentGranularity } from "@unsupervised-segmentation/shared";
import path from "path";

export type { SegmentGranularity };

const REPO_ROOT = path.resolve(process.cwd(), "../..");

export function getRepoRoot(): string {
  return REPO_ROOT;
}

export function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR;
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(REPO_ROOT, configured);
  }
  return path.join(REPO_ROOT, "storage", "uploads");
}

export function getMaxUploadBytes(): number {
  const mb = parseInt(process.env.UPLOAD_MAX_MB ?? "100", 10);
  return mb * 1024 * 1024;
}

export const ALLOWED_EXTENSIONS = new Set([
  "mp4",
  "webm",
  "ogg",
  "mpg",
  "mpeg",
]);

export function getTranscriptionServiceUrl(): string {
  return (
    process.env.TRANSCRIPTION_SERVICE_URL ?? "http://localhost:8001"
  ).replace(/\/$/, "");
}

/** Best free-tier multimodal model for instructional video segmentation. */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
}

export function getGeminiTemperature(): number {
  const value = parseFloat(process.env.GEMINI_TEMPERATURE ?? "0.4");
  return Number.isFinite(value) ? value : 0.4;
}

/** How aggressively to split instructional steps (see packages/shared prompts). */
export function getSegmentGranularity(): SegmentGranularity {
  const value = process.env.SEGMENT_GRANULARITY?.trim().toLowerCase();
  return value === "fine" ? "fine" : "balanced";
}

export function getGeminiGenerationConfig() {
  return {
    temperature: getGeminiTemperature(),
    topP: 0.95,
    topK: 40,
    maxOutputTokens: 8192,
    responseMimeType: "application/json" as const,
  };
}
