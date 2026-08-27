import fs from "fs/promises";
import path from "path";
import {
  attachTranscriptionToSegments,
  buildHtmAlignPhraseUnits,
  buildWhisperAnchoredSegments,
  extractJsonFromText,
  formatTimestampRange,
  formatTranscriptForPrompt,
  groupWordsIntoBasePhrases,
  HTM_LABELING_RESPONSE_JSON_SCHEMA,
  HTM_PHRASE_GROUPING_RESPONSE_JSON_SCHEMA,
  htmAlignBoundaryRefinementPrompt,
  htmAlignLabelingPrompt,
  htmAlignPhraseGroupingPrompt,
  htmAlignVisionOnlyPrompt,
  htmAlignVisionTextPrompt,
  mergeHtmLabels,
  parseHtmLabelsJson,
  parseHtmPhraseGroupsJson,
  parseSegmentsJson,
  parseWordTimestamps,
  SEGMENT_RESPONSE_JSON_SCHEMA,
  segmentationPrompt,
  validatePhraseGroups,
  type Segment,
  type TranscriptPhrase,
  type WordEntry,
} from "@unsupervised-segmentation/shared";
import type { GoogleGenAI } from "@google/genai";
import { getGeminiModel, getSegmentationSettings, getUploadDir } from "../config";
import { getClient, resolveMimeType, uploadVideo } from "./client";
import { streamWithSchemaFallback, textOnlyParts, videoAndTextParts } from "./stream";

const HTM_LABEL_BATCH_SIZE = 30;
const HTM_GROUP_BATCH_SIZE = 80;

async function readWordEntries(wordTimestampsPath: string): Promise<WordEntry[]> {
  const wordContent = await fs.readFile(wordTimestampsPath, "utf-8");
  return parseWordTimestamps(wordContent);
}

async function fetchGeminiPhraseGroupsChunk(
  client: GoogleGenAI,
  model: string,
  videoName: string,
  chunk: TranscriptPhrase[],
  indexOffset: number
): Promise<number[][]> {
  const promptPhrases = chunk.map((phrase, index) => ({
    index,
    timestamps: formatTimestampRange(phrase.start, phrase.end),
    text: phrase.text,
  }));
  const promptText = htmAlignPhraseGroupingPrompt(videoName, promptPhrases);
  const raw = await streamWithSchemaFallback(
    client,
    model,
    textOnlyParts(promptText),
    HTM_PHRASE_GROUPING_RESPONSE_JSON_SCHEMA
  );
  const localGroups = parseHtmPhraseGroupsJson(raw, chunk.length);
  return localGroups.map((group) => group.map((index) => index + indexOffset));
}

async function fetchGeminiPhraseGroups(
  client: GoogleGenAI,
  model: string,
  videoName: string,
  basePhrases: TranscriptPhrase[]
): Promise<number[][]> {
  const groups: number[][] = [];
  for (let offset = 0; offset < basePhrases.length; offset += HTM_GROUP_BATCH_SIZE) {
    const chunk = basePhrases.slice(offset, offset + HTM_GROUP_BATCH_SIZE);
    const chunkGroups = await fetchGeminiPhraseGroupsChunk(
      client, model, videoName, chunk, offset
    );
    groups.push(...chunkGroups);
  }
  return groups;
}

async function generateHtmAlignSegmentsRaw(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string,
  words: WordEntry[],
  options?: { skipGeminiGrouping?: boolean }
): Promise<{ rawJson: string; phraseGroups: number[][] | undefined }> {
  const basePhrases = groupWordsIntoBasePhrases(words, { profile: "htm-align" });
  if (!basePhrases.length) {
    throw new Error("No speech phrases from Whisper timestamps");
  }

  let phraseGroups: number[][] | undefined;
  if (options?.skipGeminiGrouping) {
    phraseGroups = undefined;
  } else {
    try {
      phraseGroups = await fetchGeminiPhraseGroups(client, model, videoName, basePhrases);
    } catch (err) {
      console.warn("Gemini phrase grouping failed, using heuristic:", err instanceof Error ? err.message : err);
      phraseGroups = undefined;
    }
  }

  const phrases = buildHtmAlignPhraseUnits(basePhrases, phraseGroups);
  const anchored = buildWhisperAnchoredSegments(phrases);
  if (!anchored.length) {
    throw new Error("No HTM-Align segments after phrase grouping");
  }

  const labels = [];
  for (let offset = 0; offset < anchored.length; offset += HTM_LABEL_BATCH_SIZE) {
    const chunk = anchored.slice(offset, offset + HTM_LABEL_BATCH_SIZE);
    const promptText = htmAlignLabelingPrompt(videoName, chunk);
    const raw = await streamWithSchemaFallback(
      client, model,
      videoAndTextParts(fileUri, mimeType, promptText),
      HTM_LABELING_RESPONSE_JSON_SCHEMA
    );
    labels.push(...parseHtmLabelsJson(raw));
  }

  const rawJson = JSON.stringify({ phraseGroups: phraseGroups ?? null, segments: labels });
  return { rawJson, phraseGroups };
}

async function generateHtmAlignFallbackRaw(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string,
  words: WordEntry[]
): Promise<string> {
  const settings = getSegmentationSettings();
  const transcriptHint = formatTranscriptForPrompt(words, { profile: settings.profile });
  const promptText = segmentationPrompt(videoName, { ...settings, transcriptHint });
  return streamWithSchemaFallback(
    client, model,
    videoAndTextParts(fileUri, mimeType, promptText),
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
}

function parseHtmAlignResult(rawJson: string, words: WordEntry[]): Segment[] {
  const basePhrases = groupWordsIntoBasePhrases(words, { profile: "htm-align" });
  if (!basePhrases.length) {
    return parseSegmentsJson(rawJson);
  }

  let phraseGroups: number[][] | undefined;
  let labelsSource = rawJson;
  try {
    const parsed = extractJsonFromText(rawJson) as Record<string, unknown>;
    if (Array.isArray(parsed.phraseGroups)) {
      phraseGroups = validatePhraseGroups(basePhrases.length, parsed.phraseGroups as number[][]);
    }
    if (Array.isArray(parsed.segments)) {
      labelsSource = JSON.stringify({ segments: parsed.segments });
    }
  } catch {
    phraseGroups = undefined;
  }

  const phrases = buildHtmAlignPhraseUnits(basePhrases, phraseGroups);
  const anchored = buildWhisperAnchoredSegments(phrases);
  try {
    return mergeHtmLabels(anchored, parseHtmLabelsJson(labelsSource));
  } catch {
    return parseSegmentsJson(rawJson);
  }
}

export async function generateVisionOnlySegments(
  videoPath: string
): Promise<{ segments: Segment[]; outputPath: string }> {
  const client = getClient();
  const model = getGeminiModel();
  const videoName = path.parse(videoPath).name;

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");
  const mimeType = resolveMimeType(uploaded);

  const promptText = htmAlignVisionOnlyPrompt(videoName);
  const rawJson = await streamWithSchemaFallback(
    client, model,
    videoAndTextParts(fileUri, mimeType, promptText),
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
  const segments = parseSegmentsJson(rawJson);
  const outputPath = path.join(getUploadDir(), `${videoName}_segments.json`);
  await fs.writeFile(outputPath, JSON.stringify(segments, null, 4), "utf-8");
  return { segments, outputPath };
}

export async function generateVisionTextSegments(
  videoPath: string,
  wordTimestampsPath: string
): Promise<{ segments: Segment[]; outputPath: string }> {
  const client = getClient();
  const model = getGeminiModel();
  const videoName = path.parse(videoPath).name;
  const words = await readWordEntries(wordTimestampsPath);
  const transcriptText = words.map((w) => w.word).join(" ");

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");
  const mimeType = resolveMimeType(uploaded);

  const promptText = htmAlignVisionTextPrompt(videoName, transcriptText);
  const rawJson = await streamWithSchemaFallback(
    client, model,
    videoAndTextParts(fileUri, mimeType, promptText),
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
  const segments = parseSegmentsJson(rawJson);
  const outputPath = path.join(getUploadDir(), `${videoName}_segments.json`);
  await fs.writeFile(outputPath, JSON.stringify(segments, null, 4), "utf-8");
  return { segments, outputPath };
}

export async function refineBoundaries(
  videoPath: string,
  segments: Segment[]
): Promise<{ segments: Segment[]; outputPath: string }> {
  const client = getClient();
  const model = getGeminiModel();
  const videoName = path.parse(videoPath).name;

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");
  const mimeType = resolveMimeType(uploaded);

  const promptText = htmAlignBoundaryRefinementPrompt(videoName, segments);
  const rawJson = await streamWithSchemaFallback(
    client, model,
    videoAndTextParts(fileUri, mimeType, promptText),
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
  const refined = parseSegmentsJson(rawJson);
  if (refined.length !== segments.length) {
    console.warn(`Refinement returned ${refined.length} segments (expected ${segments.length}), using original`);
    return { segments, outputPath: path.join(getUploadDir(), `${videoName}_segments.json`) };
  }

  const outputPath = path.join(getUploadDir(), `${videoName}_segments.json`);
  await fs.writeFile(outputPath, JSON.stringify(refined, null, 4), "utf-8");
  return { segments: refined, outputPath };
}

export async function generateHtmAlignSegments(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoPath: string,
  wordTimestampsPath: string,
  options?: { skipGeminiGrouping?: boolean }
): Promise<{ segments: Segment[]; outputPath: string }> {
  const videoName = path.parse(videoPath).name;
  const words = await readWordEntries(wordTimestampsPath);

  let rawJson: string;
  try {
    const result = await generateHtmAlignSegmentsRaw(client, model, fileUri, mimeType, videoName, words, options);
    rawJson = result.rawJson;
  } catch (err) {
    console.warn("HTM-Align primary path failed, using fallback:", err instanceof Error ? err.message : err);
    rawJson = await generateHtmAlignFallbackRaw(client, model, fileUri, mimeType, videoName, words);
  }

  let segments: Segment[];
  try {
    segments = attachTranscriptionToSegments(parseHtmAlignResult(rawJson, words), words);
  } catch (parseErr) {
    const debugPath = path.join(getUploadDir(), `${videoName}_segments_raw.txt`);
    await fs.writeFile(debugPath, rawJson, "utf-8");
    const hint = parseErr instanceof Error ? parseErr.message : "Invalid JSON";
    throw new Error(`${hint} (raw response saved to ${debugPath})`);
  }

  const outputPath = path.join(getUploadDir(), `${videoName}_segments.json`);
  await fs.writeFile(outputPath, JSON.stringify(segments, null, 4), "utf-8");
  return { segments, outputPath };
}
