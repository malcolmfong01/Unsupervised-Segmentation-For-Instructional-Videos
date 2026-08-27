import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

/** Video encoders that work without GPL libx264 (e.g. Anaconda FFmpeg). */
const VIDEO_ENCODER_ATTEMPTS = [
  ["-c:v", "h264_videotoolbox"],
  ["-c:v", "libopenh264"],
  ["-c:v", "mpeg4", "-q:v", "5"],
];

const AUDIO_ARGS = ["-c:a", "aac", "-b:a", "128k"];

/**
 * Convert MPG/MPEG to MP4 for browser playback and Gemini upload.
 * Tries Mac VideoToolbox first, then OpenH264 (no GPL libx264 required).
 */
export async function convertMpgToMp4(
  inputFile: string,
  outputFile: string
): Promise<void> {
  let lastError: Error | null = null;

  for (const videoArgs of VIDEO_ENCODER_ATTEMPTS) {
    try {
      await execFileAsync(
        "ffmpeg",
        ["-y", "-i", inputFile, ...videoArgs, ...AUDIO_ARGS, outputFile],
        { timeout: 600_000 }
      );
      return;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  const detail = lastError?.message ?? "unknown error";
  throw new Error(
    `Could not convert video to MP4. Install Homebrew FFmpeg (brew install ffmpeg) for best results, or check the file. ${detail}`
  );
}
