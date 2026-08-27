import type { Segment, Summary } from "./types";

/** Strip markdown fences and parse JSON from model output. */
export function extractJsonFromText(raw: string): unknown {
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    text = fenced[1].trim();
  }

  try {
    return JSON.parse(text);
  } catch {
    const arrayStart = text.indexOf("[");
    const objectStart = text.indexOf("{");
    let start = -1;
    if (arrayStart >= 0 && (objectStart < 0 || arrayStart < objectStart)) {
      start = arrayStart;
    } else if (objectStart >= 0) {
      start = objectStart;
    }
    if (start >= 0) {
      const candidate = text.slice(start);
      const endBracket = candidate.lastIndexOf("]");
      const endBrace = candidate.lastIndexOf("}");
      const end = Math.max(endBracket, endBrace);
      if (end > 0) {
        return JSON.parse(candidate.slice(0, end + 1));
      }
    }
    throw new Error("Could not parse JSON from model response");
  }
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[\s_-]/g, "");
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val !== "string" || !val.trim()) continue;
    const nk = normalizeKey(key);
    if (keys.some((k) => normalizeKey(k) === nk)) return val.trim();
  }
  return undefined;
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() && !Number.isNaN(Number(val))) {
      return Number(val);
    }
  }
  for (const [key, val] of Object.entries(obj)) {
    const nk = normalizeKey(key);
    if (!keys.some((k) => normalizeKey(k) === nk)) continue;
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() && !Number.isNaN(Number(val))) {
      return Number(val);
    }
  }
  return undefined;
}

function secondsToTimestamp(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function formatTimestampValue(value: string | number): string {
  if (typeof value === "number") return secondsToTimestamp(value);
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return secondsToTimestamp(Number(trimmed));
  }
  return trimmed.replace(/\s+/g, "");
}

function normalizeTimestampRange(ts: string): string {
  return ts
    .replace(/\s*(?:to|–|—)\s*/gi, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, "");
}

function buildTimestamps(obj: Record<string, unknown>): string | undefined {
  const direct = pickString(obj, [
    "Timestamps",
    "timestamps",
    "timestamp",
    "time",
    "time_range",
    "Time",
    "timeRange",
  ]);
  if (direct) return normalizeTimestampRange(direct);

  const start =
    pickString(obj, ["start", "start_time", "time_start", "Start", "from"]) ??
    (() => {
      const sec = pickNumber(obj, [
        "start_seconds",
        "startSeconds",
        "start_sec",
        "startSec",
      ]);
      return sec !== undefined ? secondsToTimestamp(sec) : undefined;
    })();

  const end =
    pickString(obj, ["end", "end_time", "time_end", "End", "to"]) ??
    (() => {
      const sec = pickNumber(obj, [
        "end_seconds",
        "endSeconds",
        "end_sec",
        "endSec",
      ]);
      return sec !== undefined ? secondsToTimestamp(sec) : undefined;
    })();

  if (start && end) {
    return normalizeTimestampRange(
      `${formatTimestampValue(start)}-${formatTimestampValue(end)}`
    );
  }

  const range = obj.range ?? obj.timeRange ?? obj.time_range;
  if (typeof range === "object" && range !== null) {
    return buildTimestamps(range as Record<string, unknown>);
  }

  return undefined;
}

function normalizeSegment(item: unknown): Segment | null {
  if (typeof item !== "object" || item === null) return null;
  const o = item as Record<string, unknown>;

  const title = pickString(o, [
    "Title",
    "title",
    "name",
    "step",
    "segment_title",
    "segmentTitle",
    "step_title",
  ]);
  const timestamps = buildTimestamps(o);
  const description = pickString(o, [
    "Description",
    "description",
    "desc",
    "details",
    "content",
    "text",
  ]);

  if (!title || !timestamps || !description) return null;

  return {
    Title: title,
    Timestamps: timestamps,
    Description: description,
  };
}

function looksLikeSegmentObject(data: unknown): data is Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return false;
  }
  return normalizeSegment(data) !== null;
}

function unwrapSegmentList(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (typeof data === "object" && data !== null) {
    const o = data as Record<string, unknown>;

    if (looksLikeSegmentObject(o)) return [o];

    for (const key of [
      "segments",
      "Segments",
      "steps",
      "Steps",
      "chapters",
      "Chapters",
      "data",
      "results",
      "items",
    ]) {
      const val = o[key];
      if (Array.isArray(val)) return val;
    }
  }
  throw new Error("Response is not a JSON array of segments");
}

export function isSegmentArray(data: unknown): data is Segment[] {
  return (
    Array.isArray(data) &&
    data.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Segment).Title === "string" &&
        typeof (item as Segment).Timestamps === "string" &&
        typeof (item as Segment).Description === "string"
    )
  );
}

export function isSummary(data: unknown): data is Summary {
  return (
    typeof data === "object" &&
    data !== null &&
    typeof (data as Summary).Title === "string" &&
    typeof (data as Summary).Duration === "string" &&
    typeof (data as Summary).Summary === "string" &&
    Array.isArray((data as Summary).MainPoints) &&
    Array.isArray((data as Summary).Keywords)
  );
}

export function parseSegmentsJson(raw: string): Segment[] {
  const parsed = extractJsonFromText(raw);
  const list = unwrapSegmentList(parsed);
  const segments = list
    .map(normalizeSegment)
    .filter((s): s is Segment => s !== null);

  if (segments.length === 0) {
    const preview = raw.trim().slice(0, 400);
    throw new Error(
      `Gemini returned invalid segment JSON. Expected objects with Title, Timestamps (or start/end), and Description. Preview: ${preview}`
    );
  }
  return segments;
}

function normalizeSummary(data: unknown): Summary | null {
  if (typeof data !== "object" || data === null) return null;
  const o = data as Record<string, unknown>;

  const nested =
    typeof o.summary === "object" && o.summary !== null
      ? (o.summary as Record<string, unknown>)
      : o;

  const title = pickString(nested, ["Title", "title"]);
  const duration = pickString(nested, ["Duration", "duration", "length"]);
  const summaryText = pickString(nested, ["Summary", "summary", "overview"]);
  const mainPoints = nested.MainPoints ?? nested.main_points ?? nested.mainPoints;
  const keywords = nested.Keywords ?? nested.keywords;

  const points = Array.isArray(mainPoints) ? mainPoints.map(String) : [];
  const keys = Array.isArray(keywords) ? keywords.map(String) : [];

  if (!title || !duration || !summaryText) return null;

  return {
    Title: title,
    Duration: duration,
    MainPoints: points,
    Summary: summaryText,
    Keywords: keys,
  };
}

export function parseSummaryJson(raw: string): Summary {
  const parsed = extractJsonFromText(raw);
  const summary =
    normalizeSummary(parsed) ??
    (typeof parsed === "object" &&
    parsed !== null &&
    "summary" in (parsed as object)
      ? normalizeSummary((parsed as Record<string, unknown>).summary)
      : null);

  if (!summary) {
    throw new Error("Gemini returned invalid summary JSON");
  }
  return summary;
}

/** Object wrapper is more reliable than a bare array with Gemini structured output. */
export const SEGMENT_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    segments: {
      type: "array",
      description:
        "Ordered instructional steps; one primary action per segment; contiguous timestamps from 0:00 to video end; never merge intro with tool location or loosen-on-ground with jacking/removal.",
      items: {
        type: "object",
        properties: {
          Title: {
            type: "string",
            description:
              "Short imperative step title (e.g. Locate spare and jack).",
          },
          Timestamps: {
            type: "string",
            description:
              "Contiguous range M:SS-M:SS or MM:SS-MM:SS; no overlap with other segments.",
          },
          Description: {
            type: "string",
            description:
              "What is seen and the single primary action in this step only.",
          },
        },
        required: ["Title", "Timestamps", "Description"],
      },
    },
  },
  required: ["segments"],
} as const;

export const SUMMARY_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    Title: { type: "string" },
    Duration: { type: "string" },
    MainPoints: { type: "array", items: { type: "string" } },
    Summary: { type: "string" },
    Keywords: { type: "array", items: { type: "string" } },
  },
  required: ["Title", "Duration", "MainPoints", "Summary", "Keywords"],
} as const;
