import type { SegmentationProfile } from "./segmentation-config";
import { validatePhraseGroups } from "./schemas";
import type { HtmSegmentLabel, Segment, WordEntry } from "./types";

const TIMESTAMP_PATTERN = /\[(\d+\.\d+)s\s*->\s*(\d+\.\d+)s\]\s*(\S.*)/;

const INSTRUCTIONAL_PHRASE_MAX_DURATION_SEC = 8;
const INSTRUCTIONAL_PHRASE_MAX_WORDS = 12;
const INSTRUCTIONAL_PHRASE_MIN_DURATION_SEC = 3;
const INSTRUCTIONAL_SHORT_PHRASE_MERGE_WINDOW_SEC = 15;

const HTM_PHRASE_MAX_DURATION_SEC = 10;
const HTM_PHRASE_MAX_WORDS = 15;
const HTM_PHRASE_MIN_CLAUSE_SPLIT_SEC = 4.5;
const HTM_GAP_FILL_MAX_SEC = 1.5;
const HTM_MICRO_PHRASE_MAX_SEC = 2;
const HTM_MICRO_GAP_MAX_SEC = 0.8;
const HTM_COMMA_MERGE_GAP_MAX_SEC = 1;
const HTM_COMMA_MERGE_MAX_COMBINED_SEC = 18;
const HTM_ALIGNABLE_SENTENCE_MAX_GAP_SEC = 1.5;
const HTM_ALIGNABLE_SENTENCE_MAX_DURATION_SEC = 18;
const HTM_ALIGNABLE_TARGET_DURATION_SEC = 7;
const HTM_ALIGNABLE_COALESCE_GAP_SEC = 2.5;

export interface PhraseGroupingOptions {
  profile?: SegmentationProfile;
}

export interface TranscriptPhrase {
  start: number;
  end: number;
  text: string;
}

interface PhraseGroupingConfig {
  maxDurationSec: number;
  maxWords: number;
  mergeShortPhrases: boolean;
  minPhraseDurationSec: number;
  shortPhraseMergeWindowSec: number;
  splitOnClauses: boolean;
  minClauseSplitSec: number;
}

function resolvePhraseGroupingConfig(
  profile: SegmentationProfile = "htm-align"
): PhraseGroupingConfig {
  if (profile === "instructional") {
    return {
      maxDurationSec: INSTRUCTIONAL_PHRASE_MAX_DURATION_SEC,
      maxWords: INSTRUCTIONAL_PHRASE_MAX_WORDS,
      mergeShortPhrases: true,
      minPhraseDurationSec: INSTRUCTIONAL_PHRASE_MIN_DURATION_SEC,
      shortPhraseMergeWindowSec: INSTRUCTIONAL_SHORT_PHRASE_MERGE_WINDOW_SEC,
      splitOnClauses: false,
      minClauseSplitSec: HTM_PHRASE_MIN_CLAUSE_SPLIT_SEC,
    };
  }

  return {
    maxDurationSec: HTM_PHRASE_MAX_DURATION_SEC,
    maxWords: HTM_PHRASE_MAX_WORDS,
    mergeShortPhrases: true,
    minPhraseDurationSec: INSTRUCTIONAL_PHRASE_MIN_DURATION_SEC,
    shortPhraseMergeWindowSec: INSTRUCTIONAL_SHORT_PHRASE_MERGE_WINDOW_SEC,
    splitOnClauses: false,
    minClauseSplitSec: HTM_PHRASE_MIN_CLAUSE_SPLIT_SEC,
  };
}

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

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

export function formatTimestampRange(startSec: number, endSec: number): string {
  return `${formatClock(startSec)}-${formatClock(endSec)}`;
}

function endsSentence(word: string): boolean {
  return /[.!?]$/.test(word);
}

function endsClause(word: string): boolean {
  return /[,;]$/.test(word);
}

function shouldBreakPhrase(
  entry: WordEntry,
  lineStart: number,
  bufferLength: number,
  config: PhraseGroupingConfig
): boolean {
  const duration = entry.end - lineStart;
  if (endsSentence(entry.word)) {
    return true;
  }
  if (duration >= config.maxDurationSec || bufferLength >= config.maxWords) {
    return true;
  }
  if (
    config.splitOnClauses &&
    endsClause(entry.word) &&
    duration >= config.minClauseSplitSec
  ) {
    return true;
  }
  return false;
}

/** Group Whisper words into phrase units for segmentation / HTM-Align. */
export function groupWordsIntoPhrases(
  words: WordEntry[],
  options: PhraseGroupingOptions = {}
): TranscriptPhrase[] {
  const basePhrases = groupWordsIntoBasePhrases(words, options);
  if (options.profile === "instructional") {
    return basePhrases;
  }
  return buildHtmAlignPhraseUnits(basePhrases);
}

/** Whisper phrases after refinement, before HTM alignable-sentence assembly. */
export function groupWordsIntoBasePhrases(
  words: WordEntry[],
  options: PhraseGroupingOptions = {}
): TranscriptPhrase[] {
  if (!words.length) {
    return [];
  }

  const config = resolvePhraseGroupingConfig(options.profile);
  const phrases: TranscriptPhrase[] = [];
  let lineStart: number | null = null;
  let buffer: string[] = [];

  const flushPhrase = (end: number) => {
    if (!buffer.length || lineStart === null) {
      return;
    }
    phrases.push({
      start: lineStart,
      end,
      text: buffer.join(" "),
    });
    buffer = [];
    lineStart = null;
  };

  for (const entry of words) {
    if (lineStart === null) {
      lineStart = entry.start;
    }
    buffer.push(entry.word);

    if (shouldBreakPhrase(entry, lineStart, buffer.length, config)) {
      flushPhrase(entry.end);
    }
  }

  if (buffer.length && lineStart !== null) {
    flushPhrase(words[words.length - 1].end);
  }

  let result = config.mergeShortPhrases
    ? consolidateShortPhrases(phrases, config)
    : phrases;

  if (options.profile !== "instructional") {
    result = refineHtmAlignPhrases(result);
  }

  return result;
}

/** Build HTM-Align segment phrases using heuristics or Gemini grouping. */
export function buildHtmAlignPhraseUnits(
  basePhrases: TranscriptPhrase[],
  groups?: number[][]
): TranscriptPhrase[] {
  if (!basePhrases.length) {
    return [];
  }
  if (groups?.length) {
    return applyGeminiPhraseGroups(basePhrases, groups);
  }

  const expanded = expandPhraseEndsToAlignableSpans(basePhrases);
  const merged = mergeToAlignableSentences(basePhrases);
  return dedupePhrasesBySpan([...expanded, ...merged]);
}

/** Apply Gemini phrase groups: wide spans for IoU plus retained starts for R@1. */
export function applyGeminiPhraseGroups(
  phrases: TranscriptPhrase[],
  groups: number[][]
): TranscriptPhrase[] {
  const validated = validatePhraseGroups(phrases.length, groups);
  const output: TranscriptPhrase[] = [];

  for (const indices of validated) {
    const members = indices.map((index) => phrases[index]);
    const groupStart = members[0].start;
    const groupEnd = Math.max(...members.map((phrase) => phrase.end));
    const mergedText = members.map((phrase) => phrase.text).join(" ").trim();

    output.push({
      start: groupStart,
      end: groupEnd,
      text: mergedText,
    });

    for (const member of members) {
      output.push({
        start: member.start,
        end: groupEnd,
        text: member.text,
      });
    }
  }

  return dedupePhrasesBySpan(output);
}

function phraseDuration(phrase: TranscriptPhrase): number {
  return phrase.end - phrase.start;
}

function lastWord(text: string): string {
  const words = text.trim().split(/\s+/);
  return words[words.length - 1] ?? "";
}

/** Extend phrase ends across short silent gaps (keeps all starts). */
function fillInterPhraseGaps(phrases: TranscriptPhrase[]): TranscriptPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }

  const filled = phrases.map((phrase) => ({ ...phrase }));
  for (let index = 0; index < filled.length - 1; index += 1) {
    const current = filled[index];
    const next = filled[index + 1];
    const gap = next.start - current.end;
    if (gap >= 0 && gap <= HTM_GAP_FILL_MAX_SEC) {
      current.end = next.start;
    }
  }
  return filled;
}

/** Merge sub-2s fragments into the previous phrase when speech is continuous. */
function mergeMicroPhrases(phrases: TranscriptPhrase[]): TranscriptPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }

  const merged: TranscriptPhrase[] = [];
  for (const phrase of phrases) {
    const previous = merged[merged.length - 1];
    const gap = previous ? phrase.start - previous.end : Number.POSITIVE_INFINITY;
    if (
      previous &&
      phraseDuration(phrase) < HTM_MICRO_PHRASE_MAX_SEC &&
      gap >= 0 &&
      gap <= HTM_MICRO_GAP_MAX_SEC &&
      !endsSentence(lastWord(previous.text))
    ) {
      merged[merged.length - 1] = {
        start: previous.start,
        end: phrase.end,
        text: `${previous.text} ${phrase.text}`.trim(),
      };
      continue;
    }
    merged.push({ ...phrase });
  }
  return merged;
}

/** Merge comma-separated continuations within one spoken clause. */
function mergeCommaContinuations(phrases: TranscriptPhrase[]): TranscriptPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }

  const merged: TranscriptPhrase[] = [];
  for (const phrase of phrases) {
    const previous = merged[merged.length - 1];
    const gap = previous ? phrase.start - previous.end : Number.POSITIVE_INFINITY;
    const combinedDuration = previous
      ? phrase.end - previous.start
      : phraseDuration(phrase);

    if (
      previous &&
      endsClause(lastWord(previous.text)) &&
      !endsSentence(lastWord(previous.text)) &&
      gap >= 0 &&
      gap <= HTM_COMMA_MERGE_GAP_MAX_SEC &&
      combinedDuration <= HTM_COMMA_MERGE_MAX_COMBINED_SEC
    ) {
      merged[merged.length - 1] = {
        start: previous.start,
        end: phrase.end,
        text: `${previous.text} ${phrase.text}`.trim(),
      };
      continue;
    }
    merged.push({ ...phrase });
  }
  return merged;
}

function refineHtmAlignPhrases(phrases: TranscriptPhrase[]): TranscriptPhrase[] {
  return mergeCommaContinuations(
    mergeMicroPhrases(fillInterPhraseGaps(phrases))
  );
}

function dedupePhrasesBySpan(phrases: TranscriptPhrase[]): TranscriptPhrase[] {
  const seen = new Set<string>();
  const unique: TranscriptPhrase[] = [];
  for (const phrase of phrases) {
    const key = `${phrase.start.toFixed(3)}-${phrase.end.toFixed(3)}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(phrase);
  }
  return unique.sort((left, right) => left.start - right.start);
}

/** Group consecutive phrases that belong to one alignable sentence. */
function groupAlignableSentenceSpans(
  phrases: TranscriptPhrase[],
  maxGapSec = HTM_ALIGNABLE_SENTENCE_MAX_GAP_SEC,
  maxDurationSec = HTM_ALIGNABLE_SENTENCE_MAX_DURATION_SEC
): TranscriptPhrase[][] {
  if (!phrases.length) {
    return [];
  }

  const groups: TranscriptPhrase[][] = [[{ ...phrases[0] }]];
  for (let index = 1; index < phrases.length; index += 1) {
    const phrase = phrases[index];
    const current = groups[groups.length - 1];
    const previous = current[current.length - 1];
    const gap = phrase.start - previous.end;
    const combinedDuration = phrase.end - current[0].start;

    if (
      !endsSentence(lastWord(previous.text)) &&
      gap >= 0 &&
      gap <= maxGapSec &&
      combinedDuration < maxDurationSec
    ) {
      current.push({ ...phrase });
      continue;
    }
    groups.push([{ ...phrase }]);
  }
  return groups;
}

/** Extend phrase ends to the alignable-sentence span while keeping each phrase start (helps IoU + R@1). */
export function expandPhraseEndsToAlignableSpans(
  phrases: TranscriptPhrase[],
  maxGapSec = HTM_ALIGNABLE_SENTENCE_MAX_GAP_SEC,
  maxDurationSec = HTM_ALIGNABLE_SENTENCE_MAX_DURATION_SEC
): TranscriptPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }

  return groupAlignableSentenceSpans(phrases, maxGapSec, maxDurationSec).flatMap(
    (group) => {
      const groupEnd = Math.max(...group.map((phrase) => phrase.end));
      return group.map((phrase) => ({
        ...phrase,
        end: groupEnd,
      }));
    }
  );
}

/** Merge consecutive phrases into alignable-sentence-length units for HTM-Align GT. */
export function mergeToAlignableSentences(
  phrases: TranscriptPhrase[],
  maxGapSec = HTM_ALIGNABLE_SENTENCE_MAX_GAP_SEC,
  maxDurationSec = HTM_ALIGNABLE_SENTENCE_MAX_DURATION_SEC
): TranscriptPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }

  const merged: TranscriptPhrase[] = [];
  for (const phrase of phrases) {
    const previous = merged[merged.length - 1];
    const gap = previous ? phrase.start - previous.end : Number.POSITIVE_INFINITY;
    const combinedDuration = previous
      ? phrase.end - previous.start
      : phraseDuration(phrase);

    if (
      previous &&
      !endsSentence(lastWord(previous.text)) &&
      gap >= 0 &&
      gap <= maxGapSec &&
      combinedDuration < maxDurationSec
    ) {
      merged[merged.length - 1] = {
        start: previous.start,
        end: phrase.end,
        text: `${previous.text} ${phrase.text}`.trim(),
      };
      continue;
    }
    merged.push({ ...phrase });
  }
  return merged;
}

/** Merge adjacent short sentences toward HTM-Align GT median duration (~7s). */
export function coalesceShortAlignableSentences(
  phrases: TranscriptPhrase[],
  targetDurationSec = HTM_ALIGNABLE_TARGET_DURATION_SEC,
  maxGapSec = HTM_ALIGNABLE_COALESCE_GAP_SEC,
  maxDurationSec = HTM_ALIGNABLE_SENTENCE_MAX_DURATION_SEC
): TranscriptPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }

  const merged: TranscriptPhrase[] = [];
  for (const phrase of phrases) {
    const previous = merged[merged.length - 1];
    const gap = previous ? phrase.start - previous.end : Number.POSITIVE_INFINITY;
    const previousDuration = previous ? phraseDuration(previous) : 0;
    const combinedDuration = previous
      ? phrase.end - previous.start
      : phraseDuration(phrase);

    if (
      previous &&
      previousDuration < targetDurationSec &&
      phraseDuration(phrase) < targetDurationSec &&
      gap >= 0 &&
      gap <= maxGapSec &&
      combinedDuration < maxDurationSec
    ) {
      merged[merged.length - 1] = {
        start: previous.start,
        end: phrase.end,
        text: `${previous.text} ${phrase.text}`.trim(),
      };
      continue;
    }
    merged.push({ ...phrase });
  }
  return merged;
}

function consolidateShortPhrases(
  phrases: TranscriptPhrase[],
  config: PhraseGroupingConfig
): TranscriptPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }

  const merged: TranscriptPhrase[] = [];
  for (const phrase of phrases) {
    const duration = phrase.end - phrase.start;
    const previous = merged[merged.length - 1];
    if (
      previous &&
      duration < config.minPhraseDurationSec &&
      phrase.end - previous.start < config.shortPhraseMergeWindowSec &&
      !endsSentence(lastWord(previous.text))
    ) {
      merged[merged.length - 1] = {
        start: previous.start,
        end: phrase.end,
        text: `${previous.text} ${phrase.text}`.trim(),
      };
      continue;
    }
    merged.push({ ...phrase });
  }
  return merged;
}

/** Phrase lines for the HTM-Align fallback prompt transcript hint. */
export function formatTranscriptForPrompt(
  words: WordEntry[],
  options: PhraseGroupingOptions = {}
): string {
  return groupWordsIntoPhrases(words, options)
    .map((phrase) => `[${formatClock(phrase.start)}] ${phrase.text}`)
    .join("\n");
}

export function buildWhisperAnchoredSegments(phrases: TranscriptPhrase[]): Segment[] {
  return phrases.map((phrase) => {
    const words = phrase.text.split(/\s+/).filter(Boolean);
    return {
      Title: words.slice(0, 6).join(" "),
      Timestamps: formatTimestampRange(phrase.start, phrase.end),
      Description: phrase.text,
      Transcription: phrase.text,
    };
  });
}

export function mergeHtmLabels(
  anchored: Segment[],
  labels: HtmSegmentLabel[]
): Segment[] {
  return anchored.map((segment, index) => {
    const label = labels[index];
    if (!label) {
      return segment;
    }
    return {
      ...segment,
      Title: label.Title?.trim() || segment.Title,
      Description: label.Description?.trim() || segment.Description,
    };
  });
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
