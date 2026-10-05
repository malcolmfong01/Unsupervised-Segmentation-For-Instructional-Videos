import { convertToSeconds } from "@unsupervised-segmentation/shared";

export function parseTimestampRange(timestamps: string): {
  start: number;
  end: number;
} {
  const [startTs, endTs] = timestamps.split("-");
  return {
    start: convertToSeconds(startTs.trim()),
    end: convertToSeconds(endTs.trim()),
  };
}

export function indexAtTime(
  timestamps: string[],
  timeSec: number
): number | null {
  for (let i = 0; i < timestamps.length; i += 1) {
    const { start, end } = parseTimestampRange(timestamps[i]);
    if (timeSec >= start && timeSec < end) {
      return i;
    }
  }
  return null;
}
