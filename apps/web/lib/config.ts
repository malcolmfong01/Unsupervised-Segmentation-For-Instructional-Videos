import {
  resolveSegmentationSettings,
  type SegmentGranularity,
  type SegmentationProfile,
  SEGMENTATION_PROFILE_ENV,
  SEGMENT_GRANULARITY_ENV,
} from "@unsupervised-segmentation/shared";
import path from "path";

export type { SegmentGranularity, SegmentationProfile };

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

/** Single source of truth: instructional (app) vs htm-align (benchmark). */
export function getSegmentationSettings() {
  return resolveSegmentationSettings({
    segmentationProfile: process.env[SEGMENTATION_PROFILE_ENV],
    segmentGranularity: process.env[SEGMENT_GRANULARITY_ENV],
  });
}

export function getSegmentationProfile(): SegmentationProfile {
  return getSegmentationSettings().profile;
}

/** Only used when profile is instructional. */
export function getSegmentGranularity(): SegmentGranularity {
  return getSegmentationSettings().granularity;
}

export function getGeminiGenerationConfig() {
  const profile = getSegmentationProfile();
  return {
    temperature: getGeminiTemperature(),
    topP: 0.95,
    topK: 40,
    maxOutputTokens: profile === "htm-align" ? 16384 : 8192,
    responseMimeType: "application/json" as const,
  };
}
