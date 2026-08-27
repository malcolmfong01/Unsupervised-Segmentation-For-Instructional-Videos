import type { Segment, WordEntry } from "./types";

const TIMESTAMP_PATTERN = /\[(\d+\.\d+)s\s*->\s*(\d+\.\d+)s\]\s*(\S.*)/;

export function parseWordTimestamps(content: string): WordEntry[] {
  const entries: WordEntry[] = [];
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

export function convertToSeconds(timestamp: string): number {
  const [minutes, seconds] = timestamp.split(":");
  return parseInt(minutes, 10) * 60 + parseFloat(seconds);
}

export function attachTranscriptionToSegments(
  segments: Segment[],
  words: WordEntry[]
): Segment[] {
  return segments.map((segment) => {
    const [startTs, endTs] = segment.Timestamps.split("-");
    const start = convertToSeconds(startTs);
    const end = convertToSeconds(endTs);
    const segmentWords = words
      .filter((entry) => start <= entry.start && entry.start <= end)
      .map((entry) => entry.word);
    return {
      ...segment,
      Transcription: segmentWords.join(" "),
    };
  });
}
