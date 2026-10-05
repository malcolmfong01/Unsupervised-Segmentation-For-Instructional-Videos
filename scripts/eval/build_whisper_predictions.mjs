#!/usr/bin/env node
/**
 * Build segment predictions from word timestamps only (no Gemini).
 *
 * Usage:
 *   npx tsx scripts/eval/build_whisper_predictions.mjs VIDEO_ID [word_timestamps.txt]
 *   npx tsx scripts/eval/build_whisper_predictions.mjs --video-list path/to/ids.txt
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  attachTranscriptionToSegments,
  buildWhisperAnchoredSegments,
  groupWordsIntoBasePhrases,
  groupWordsIntoPhrases,
  parseWordTimestamps,
} from "../../packages/shared/src/transcription.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, "../..");
const defaultUploadDir = path.join(repoRoot, "storage/uploads");
const defaultOutputDir = path.join(repoRoot, "results/htm_align/predictions_heuristic");

function loadVideoIds(argPath) {
  return fs
    .readFileSync(argPath, "utf-8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

function phrasesForWords(words, units) {
  if (units === "base") {
    return groupWordsIntoBasePhrases(words, { profile: "htm-align" });
  }
  return groupWordsIntoPhrases(words, { profile: "htm-align" });
}

function buildForVideo(videoId, wordFile, outputDir, units) {
  const resolvedWordFile =
    wordFile || path.join(defaultUploadDir, `${videoId}_word_timestamps.txt`);
  const outputFile = path.join(outputDir, `${videoId}_segments.json`);

  if (!fs.existsSync(resolvedWordFile)) {
    throw new Error(`Missing word timestamps: ${resolvedWordFile}`);
  }

  const words = parseWordTimestamps(fs.readFileSync(resolvedWordFile, "utf-8"));
  const phrases = phrasesForWords(words, units);
  const anchored = buildWhisperAnchoredSegments(phrases);
  const segments = attachTranscriptionToSegments(anchored, words);

  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputFile, JSON.stringify(segments, null, 2));
  console.log(`Wrote ${segments.length} segments -> ${outputFile}`);
}

function parseArgs(argv) {
  const listIndex = argv.indexOf("--video-list");
  const outputIndex = argv.indexOf("--output-dir");
  const unitsIndex = argv.indexOf("--units");
  const outputDir =
    outputIndex !== -1
      ? path.resolve(argv[outputIndex + 1])
      : defaultOutputDir;
  const units = unitsIndex !== -1 ? argv[unitsIndex + 1] : "base";
  if (units !== "phrases" && units !== "base") {
    throw new Error("--units must be phrases or base");
  }

  if (listIndex !== -1) {
    const listPath = argv[listIndex + 1];
    if (!listPath) {
      throw new Error("--video-list requires a path");
    }
    return {
      videoIds: loadVideoIds(path.resolve(listPath)),
      outputDir,
      units,
    };
  }

  const videoId = argv[2];
  if (!videoId || videoId.startsWith("--")) {
    throw new Error(
      "Usage: build_whisper_predictions.mjs VIDEO_ID [word_timestamps.txt]\n" +
        "   or: build_whisper_predictions.mjs --video-list path/to/ids.txt [--output-dir DIR] [--units phrases|base]"
    );
  }

  return {
    videoIds: [videoId],
    wordFile: argv[3] && !argv[3].startsWith("--") ? argv[3] : undefined,
    outputDir,
    units,
  };
}

try {
  const { videoIds, wordFile, outputDir, units } = parseArgs(process.argv);
  let failures = 0;
  for (const videoId of videoIds) {
    try {
      buildForVideo(videoId, wordFile, outputDir, units);
    } catch (error) {
      failures += 1;
      console.error(`FAIL ${videoId}: ${error.message}`);
    }
  }
  if (failures) {
    process.exit(1);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
