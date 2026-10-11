/**
 * Run only the boundary edit on saved segment JSON.
 *
 * Grouping and titles are not called again. Speech clocks are not recomputed.
 * The input files are the "before" list. This script writes a new "after" list
 * and restores any upload-dir segment file that refineBoundaries overwrites.
 *
 * Run from apps/web so repo-root resolution and .env.local match the app:
 *   npx tsx scripts/refine-saved-segments.ts
 */
import { createHash } from "crypto";
import fs from "fs/promises";
import path from "path";
import { refineBoundaries } from "../lib/gemini/htm-align";
import {
  getGeminiModel,
  getGeminiTemperature,
  getSegmentationProfile,
} from "../lib/config";
import type { Segment } from "@unsupervised-segmentation/shared";

const REPO_ROOT = path.resolve(process.cwd(), "../..");
const INPUT_DIR = path.join(
  REPO_ROOT,
  "results/htm_align/ablation_e0c56a3/predictions_gemini_grouped"
);
const OUTPUT_DIR = path.join(
  REPO_ROOT,
  "results/htm_align/ablation_e0c56a3/predictions_boundary_edit"
);
const VIDEO_DIR = path.join(REPO_ROOT, "data/htm_align/videos");
const UPLOAD_DIR = path.join(REPO_ROOT, "storage/uploads");
const VIDEO_LIST = path.join(REPO_ROOT, "data/htm_align/splits/pilot_10.txt");

function loadEnvFile(text: string): void {
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const eq = trimmed.indexOf("=");
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function retryDelayMs(message: string, attempt: number): number {
  const match = message.match(/retry in ([0-9.]+)s/i);
  if (match) return (Number(match[1]) + 2) * 1000;
  if (message.includes("503") || message.toUpperCase().includes("UNAVAILABLE")) {
    return 90_000;
  }
  return Math.min(60_000 * attempt, 180_000);
}

function isRetryable(message: string): boolean {
  const upper = message.toUpperCase();
  if (upper.includes("PERDAY") || upper.includes("FREE_TIER_REQUESTS")) return false;
  return (
    message.includes("429") ||
    upper.includes("RESOURCE_EXHAUSTED") ||
    message.includes("503") ||
    upper.includes("UNAVAILABLE") ||
    upper.includes("HIGH DEMAND") ||
    upper.includes("TIMED OUT") ||
    upper.includes("FETCH FAILED")
  );
}

async function loadVideoIds(): Promise<string[]> {
  const text = await fs.readFile(VIDEO_LIST, "utf-8");
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

async function loadSegments(videoId: string): Promise<{ segments: Segment[]; raw: string }> {
  const inputPath = path.join(INPUT_DIR, `${videoId}_segments.json`);
  const raw = await fs.readFile(inputPath, "utf-8");
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(`No segments in ${inputPath}`);
  }
  for (const item of parsed) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof (item as Segment).Title !== "string" ||
      typeof (item as Segment).Timestamps !== "string"
    ) {
      throw new Error(`Bad segment in ${inputPath}`);
    }
  }
  return { segments: parsed as Segment[], raw };
}

async function refineOne(videoId: string, segments: Segment[]): Promise<Segment[]> {
  const videoPath = path.join(VIDEO_DIR, `${videoId}.mp4`);
  await fs.access(videoPath);
  const uploadSeg = path.join(UPLOAD_DIR, `${videoId}_segments.json`);
  let backup: string | null = null;
  try {
    await fs.access(uploadSeg);
    backup = `${uploadSeg}.bak-boundary-edit`;
    await fs.copyFile(uploadSeg, backup);
  } catch {
    backup = null;
  }

  try {
    const result = await refineBoundaries(videoPath, segments);
    return result.segments;
  } finally {
    if (backup) {
      await fs.copyFile(backup, uploadSeg);
      await fs.unlink(backup);
    }
  }
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const envText = await fs.readFile(path.join(process.cwd(), ".env.local"), "utf-8");
  loadEnvFile(envText);

  const videoIds = await loadVideoIds();
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const run = {
    started_at: new Date().toISOString(),
    model: getGeminiModel(),
    temperature: getGeminiTemperature(),
    segmentation_profile: getSegmentationProfile(),
    input_dir: "results/htm_align/ablation_e0c56a3/predictions_gemini_grouped",
    output_dir: "results/htm_align/ablation_e0c56a3/predictions_boundary_edit",
    video_list: "data/htm_align/splits/pilot_10.txt",
    grouping_rerun: false,
    labeling_rerun: false,
    transcription_rerun: false,
    videos: [] as Array<Record<string, unknown>>,
  };

  console.log(
    `model=${run.model} temperature=${run.temperature} profile=${run.segmentation_profile} videos=${videoIds.length} dry_run=${dryRun}`
  );

  for (const videoId of videoIds) {
    const outputPath = path.join(OUTPUT_DIR, `${videoId}_segments.json`);
    const { segments, raw } = await loadSegments(videoId);
    const inputSha = sha256(raw);
    try {
      await fs.access(outputPath);
      console.log(`SKIP ${videoId} (output exists, ${segments.length} input segments)`);
      run.videos.push({
        video_id: videoId,
        status: "skipped_existing",
        input_segments: segments.length,
        input_sha256: inputSha,
      });
      continue;
    } catch {
      // not written yet
    }

    if (dryRun) {
      console.log(`DRY ${videoId} input_segments=${segments.length} sha256=${inputSha.slice(0, 12)}`);
      run.videos.push({
        video_id: videoId,
        status: "dry_run",
        input_segments: segments.length,
        input_sha256: inputSha,
      });
      continue;
    }

    const started = Date.now();
    let refined: Segment[] | null = null;
    let lastError = "";
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        console.log(`START ${videoId} input_segments=${segments.length} attempt=${attempt}`);
        refined = await refineOne(videoId, segments);
        break;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        console.error(`FAIL ${videoId} attempt=${attempt}: ${lastError}`);
        if (!isRetryable(lastError) || attempt === 5) break;
        const delay = retryDelayMs(lastError, attempt);
        console.log(`WAIT ${videoId} ${Math.round(delay / 1000)}s`);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    if (!refined) {
      run.videos.push({
        video_id: videoId,
        status: "failed",
        input_segments: segments.length,
        input_sha256: inputSha,
        error: lastError,
      });
      continue;
    }

    await fs.writeFile(outputPath, JSON.stringify(refined, null, 2), "utf-8");
    const elapsedSec = Math.round((Date.now() - started) / 1000);
    console.log(`DONE ${videoId} output_segments=${refined.length} elapsed_sec=${elapsedSec}`);
    run.videos.push({
      video_id: videoId,
      status: "done",
      input_segments: segments.length,
      output_segments: refined.length,
      input_sha256: inputSha,
      elapsed_sec: elapsedSec,
    });
  }

  const finished = { ...run, finished_at: new Date().toISOString() };
  await fs.writeFile(path.join(OUTPUT_DIR, "run.json"), JSON.stringify(finished, null, 2), "utf-8");
  const failed = finished.videos.filter((row) => row.status === "failed").length;
  console.log(`FINISHED failed=${failed} output=${OUTPUT_DIR}`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
