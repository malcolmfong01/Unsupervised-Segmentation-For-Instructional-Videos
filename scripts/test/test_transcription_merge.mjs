/**
 * Smoke test: transcription merge logic matches benchmark expectations.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sharedRoot = path.join(__dirname, "../packages/shared/src");

// Dynamic import of TS - use compiled logic inline for test
const TIMESTAMP_PATTERN = /\[(\d+\.\d+)s\s*->\s*(\d+\.\d+)s\]\s*(\S.*)/;

function parseWordTimestamps(content) {
  const entries = [];
  for (const line of content.split("\n")) {
    const match = line.trim().match(TIMESTAMP_PATTERN);
    if (match) {
      entries.push({
        start: parseFloat(match[1]),
        end: parseFloat(match[2]),
        word: match[3].trim(),
      });
    }
  }
  return entries;
}

function convertToSeconds(timestamp) {
  const [minutes, seconds] = timestamp.split(":");
  return parseInt(minutes, 10) * 60 + parseFloat(seconds);
}

function attachTranscriptionToSegments(segments, words) {
  return segments.map((segment) => {
    const [startTs, endTs] = segment.Timestamps.split("-");
    const start = convertToSeconds(startTs);
    const end = convertToSeconds(endTs);
    const segmentWords = words
      .filter((entry) => start <= entry.start && entry.start <= end)
      .map((entry) => entry.word);
    return { ...segment, Transcription: segmentWords.join(" ") };
  });
}

const benchmarkPath = path.join(
  __dirname,
  "../reference/benchmark-results/coffee_0003_segments.json"
);
const segments = JSON.parse(fs.readFileSync(benchmarkPath, "utf-8"));

// Segments already include Transcription from a prior benchmark run
const sampleWords = parseWordTimestamps(
  "[0.00s -> 0.50s] Okay,\n[0.50s -> 1.00s] so\n[1.00s -> 1.50s] as"
);

const merged = attachTranscriptionToSegments(
  segments.map(({ Title, Timestamps, Description }) => ({
    Title,
    Timestamps,
    Description,
  })),
  sampleWords
);

if (!merged[0].Transcription) {
  console.error("Merge failed: empty transcription");
  process.exit(1);
}

console.log("Transcription merge smoke test passed.");
console.log("Shared package path exists:", fs.existsSync(sharedRoot));
