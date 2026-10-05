import type { TranscriptPhrase, WordEntry } from "@unsupervised-segmentation/shared";
import { formatTimestampRange } from "@unsupervised-segmentation/shared";

export function headAndTail<T>(
  items: T[],
  headCount = 3,
  tailCount = 3
): { head: T[]; tail: T[]; omitted: number } {
  if (items.length <= headCount + tailCount) {
    return { head: items, tail: [], omitted: 0 };
  }
  return {
    head: items.slice(0, headCount),
    tail: items.slice(items.length - tailCount),
    omitted: items.length - headCount - tailCount,
  };
}

export function formatWordClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

export function formatPhraseLine(phrase: TranscriptPhrase): string {
  return `${formatTimestampRange(phrase.start, phrase.end)}  ${phrase.text}`;
}

export function formatWordLine(entry: WordEntry): string {
  return `${formatWordClock(entry.start)}  ${entry.word}`;
}
