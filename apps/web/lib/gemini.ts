import fs from "fs/promises";
import path from "path";
import { createPartFromUri, GoogleGenAI } from "@google/genai";
import {
  attachTranscriptionToSegments,
  buildHtmAlignPhraseUnits,
  buildWhisperAnchoredSegments,
  extractJsonFromText,
  formatTranscriptForPrompt,
  formatTimestampRange,
  groupWordsIntoBasePhrases,
  HTM_LABELING_RESPONSE_JSON_SCHEMA,
  HTM_PHRASE_GROUPING_RESPONSE_JSON_SCHEMA,
  htmAlignLabelingPrompt,
  htmAlignPhraseGroupingPrompt,
  mergeHtmLabels,
  parseHtmLabelsJson,
  parseHtmPhraseGroupsJson,
  parseSegmentsJson,
  parseSummaryJson,
  parseWordTimestamps,
  SEGMENT_RESPONSE_JSON_SCHEMA,
  segmentationPrompt,
  SUMMARY_RESPONSE_JSON_SCHEMA,
  summaryPrompt,
  validatePhraseGroups,
  type Segment,
  type Summary,
  type TranscriptPhrase,
  type WordEntry,
} from "@unsupervised-segmentation/shared";
import {
  getGeminiGenerationConfig,
  getGeminiModel,
  getSegmentationSettings,
  getUploadDir,
} from "./config";

const FILE_POLL_MS = 1000;
const FILE_POLL_MAX_ATTEMPTS = 120;
const HTM_LABEL_BATCH_SIZE = 30;
const HTM_GROUP_BATCH_SIZE = 80;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  const key = apiKey?.trim();
  if (!key || key === "your_key_here") {
    throw new Error(
      "GEMINI_API_KEY is not set. Edit apps/web/.env.local and add a free key from https://aistudio.google.com/apikey — then restart npm run dev."
    );
  }
  return new GoogleGenAI({ apiKey });
}

async function waitForFileActive(
  client: GoogleGenAI,
  fileName: string
): Promise<void> {
  for (let attempt = 0; attempt < FILE_POLL_MAX_ATTEMPTS; attempt++) {
    const fileInfo = await client.files.get({ name: fileName });
    if (fileInfo.state === "ACTIVE") return;
    if (fileInfo.state === "FAILED") {
      throw new Error(`Gemini file processing failed: ${fileName}`);
    }
    await new Promise((resolve) => setTimeout(resolve, FILE_POLL_MS));
  }
  throw new Error("Timed out waiting for Gemini to process the video");
}

async function uploadVideo(client: GoogleGenAI, videoPath: string) {
  const uploaded = await client.files.upload({ file: videoPath });
  if (!uploaded.name) {
    throw new Error("Failed to upload video to Gemini");
  }
  await waitForFileActive(client, uploaded.name);
  return uploaded;
}

async function streamJsonResponse(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  promptText: string,
  responseJsonSchema?: unknown
): Promise<string> {
  const baseConfig = getGeminiGenerationConfig();
  const stream = await client.models.generateContentStream({
    model,
    contents: [
      { role: "user", parts: [createPartFromUri(fileUri, mimeType)] },
      { role: "user", parts: [{ text: promptText }] },
    ],
    config: {
      ...baseConfig,
      ...(responseJsonSchema
        ? { responseJsonSchema, responseSchema: undefined }
        : {}),
    },
  });

  let data = "";
  for await (const chunk of stream) {
    data += chunk.text ?? "";
  }
  if (!data.trim()) {
    throw new Error("Gemini returned an empty response");
  }
  return data;
}

async function streamWithSchemaFallback(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  promptText: string,
  responseJsonSchema?: unknown
): Promise<string> {
  try {
    return await streamJsonResponse(
      client,
      model,
      fileUri,
      mimeType,
      promptText,
      responseJsonSchema
    );
  } catch {
    return streamJsonResponse(
      client,
      model,
      fileUri,
      mimeType,
      promptText
    );
  }
}

async function streamTextJsonResponse(
  client: GoogleGenAI,
  model: string,
  promptText: string,
  responseJsonSchema?: unknown
): Promise<string> {
  const baseConfig = getGeminiGenerationConfig();
  const stream = await client.models.generateContentStream({
    model,
    contents: [{ role: "user", parts: [{ text: promptText }] }],
    config: {
      ...baseConfig,
      ...(responseJsonSchema
        ? { responseJsonSchema, responseSchema: undefined }
        : {}),
    },
  });

  let data = "";
  for await (const chunk of stream) {
    data += chunk.text ?? "";
  }
  if (!data.trim()) {
    throw new Error("Gemini returned an empty text response");
  }
  return data;
}

async function streamTextWithSchemaFallback(
  client: GoogleGenAI,
  model: string,
  promptText: string,
  responseJsonSchema?: unknown
): Promise<string> {
  try {
    return await streamTextJsonResponse(
      client,
      model,
      promptText,
      responseJsonSchema
    );
  } catch {
    return streamTextJsonResponse(client, model, promptText);
  }
}

async function readWordEntries(wordTimestampsPath: string): Promise<WordEntry[]> {
  const wordContent = await fs.readFile(wordTimestampsPath, "utf-8");
  return parseWordTimestamps(wordContent);
}

function buildWhisperPhraseSegments(
  words: WordEntry[],
  phraseGroups?: number[][]
) {
  const settings = getSegmentationSettings();
  const basePhrases = groupWordsIntoBasePhrases(words, {
    profile: settings.profile,
  });
  const phrases =
    settings.profile === "htm-align"
      ? buildHtmAlignPhraseUnits(basePhrases, phraseGroups)
      : basePhrases;

  return {
    basePhrases,
    phrases,
    anchored: buildWhisperAnchoredSegments(phrases),
  };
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
  const raw = await streamTextWithSchemaFallback(
    client,
    model,
    promptText,
    HTM_PHRASE_GROUPING_RESPONSE_JSON_SCHEMA
  );
  const localGroups = parseHtmPhraseGroupsJson(raw, chunk.length);
  return localGroups.map((group) =>
    group.map((index) => index + indexOffset)
  );
}

async function fetchGeminiPhraseGroups(
  client: GoogleGenAI,
  model: string,
  videoName: string,
  basePhrases: TranscriptPhrase[]
): Promise<number[][]> {
  const groups: number[][] = [];
  for (
    let offset = 0;
    offset < basePhrases.length;
    offset += HTM_GROUP_BATCH_SIZE
  ) {
    const chunk = basePhrases.slice(offset, offset + HTM_GROUP_BATCH_SIZE);
    const chunkGroups = await fetchGeminiPhraseGroupsChunk(
      client,
      model,
      videoName,
      chunk,
      offset
    );
    groups.push(...chunkGroups);
  }
  return groups;
}

async function parseHtmAlignSegments(
  rawJson: string,
  words: WordEntry[]
): Promise<Segment[]> {
  const basePhrases = groupWordsIntoBasePhrases(words, { profile: "htm-align" });
  if (!basePhrases.length) {
    return parseSegmentsJson(rawJson);
  }

  let phraseGroups: number[][] | undefined;
  let labelsSource = rawJson;
  try {
    const parsed = extractJsonFromText(rawJson) as Record<string, unknown>;
    if (Array.isArray(parsed.phraseGroups)) {
      phraseGroups = validatePhraseGroups(
        basePhrases.length,
        parsed.phraseGroups as number[][]
      );
    }
    if (Array.isArray(parsed.segments)) {
      labelsSource = JSON.stringify({ segments: parsed.segments });
    }
  } catch {
    phraseGroups = undefined;
  }

  const { anchored } = buildWhisperPhraseSegments(words, phraseGroups);
  try {
    return mergeHtmLabels(anchored, parseHtmLabelsJson(labelsSource));
  } catch {
    return parseSegmentsJson(rawJson);
  }
}

async function generateInstructionalSegmentsRaw(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string
): Promise<string> {
  const promptText = segmentationPrompt(videoName, getSegmentationSettings());
  return streamWithSchemaFallback(
    client,
    model,
    fileUri,
    mimeType,
    promptText,
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
}

async function generateHtmAlignSegmentsRaw(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string,
  words: WordEntry[]
): Promise<string> {
  const basePhrases = groupWordsIntoBasePhrases(words, { profile: "htm-align" });
  if (!basePhrases.length) {
    throw new Error("No speech phrases from Whisper timestamps");
  }

  let phraseGroups: number[][] | undefined;
  try {
    phraseGroups = await fetchGeminiPhraseGroups(
      client,
      model,
      videoName,
      basePhrases
    );
  } catch {
    phraseGroups = undefined;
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
      client,
      model,
      fileUri,
      mimeType,
      promptText,
      HTM_LABELING_RESPONSE_JSON_SCHEMA
    );
    labels.push(...parseHtmLabelsJson(raw));
  }

  return JSON.stringify({
    phraseGroups: phraseGroups ?? null,
    segments: labels,
  });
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
  const transcriptHint = formatTranscriptForPrompt(words, {
    profile: settings.profile,
  });
  const promptText = segmentationPrompt(videoName, {
    ...settings,
    transcriptHint,
  });
  return streamWithSchemaFallback(
    client,
    model,
    fileUri,
    mimeType,
    promptText,
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
}

async function fetchSegmentRawJson(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string,
  wordTimestampsPath: string
): Promise<string> {
  const settings = getSegmentationSettings();
  if (settings.profile !== "htm-align") {
    return generateInstructionalSegmentsRaw(
      client,
      model,
      fileUri,
      mimeType,
      videoName
    );
  }

  const words = await readWordEntries(wordTimestampsPath);
  try {
    return await generateHtmAlignSegmentsRaw(
      client,
      model,
      fileUri,
      mimeType,
      videoName,
      words
    );
  } catch {
    return generateHtmAlignFallbackRaw(
      client,
      model,
      fileUri,
      mimeType,
      videoName,
      words
    );
  }
}

async function parseSegmentsRawJson(
  rawJson: string,
  videoName: string,
  wordTimestampsPath: string
): Promise<Segment[]> {
  const settings = getSegmentationSettings();
  const words = await readWordEntries(wordTimestampsPath);

  try {
    const segments =
      settings.profile === "htm-align"
        ? await parseHtmAlignSegments(rawJson, words)
        : parseSegmentsJson(rawJson);
    return attachTranscriptionToSegments(segments, words);
  } catch (parseErr) {
    const debugPath = path.join(
      getUploadDir(),
      `${videoName}_segments_raw.txt`
    );
    await fs.writeFile(debugPath, rawJson, "utf-8");
    const hint =
      parseErr instanceof Error ? parseErr.message : "Invalid JSON";
    throw new Error(`${hint} (raw response saved to ${debugPath})`);
  }
}

export async function generateSegments(
  videoPath: string,
  wordTimestampsPath: string
): Promise<{ segments: Segment[]; outputPath: string }> {
  const client = getClient();
  const model = getGeminiModel();
  const videoName = path.parse(videoPath).name;

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");

  const mimeType = uploaded.mimeType ?? "video/mp4";
  const rawJson = await fetchSegmentRawJson(
    client,
    model,
    fileUri,
    mimeType,
    videoName,
    wordTimestampsPath
  );
  const segments = await parseSegmentsRawJson(
    rawJson,
    videoName,
    wordTimestampsPath
  );

  const outputPath = path.join(
    getUploadDir(),
    `${videoName}_segments.json`
  );
  await fs.writeFile(outputPath, JSON.stringify(segments, null, 4), "utf-8");

  return { segments, outputPath };
}

export async function generateSummary(
  videoPath: string
): Promise<{ summary: Summary; outputPath: string }> {
  const client = getClient();
  const model = getGeminiModel();
  const videoName = path.parse(videoPath).name;

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");

  const mimeType = uploaded.mimeType ?? "video/mp4";
  const rawJson = await streamWithSchemaFallback(
    client,
    model,
    fileUri,
    mimeType,
    summaryPrompt(videoName),
    SUMMARY_RESPONSE_JSON_SCHEMA
  );
  const summary = parseSummaryJson(rawJson);
  const outputPath = path.join(getUploadDir(), `${videoName}_summary.json`);
  await fs.writeFile(outputPath, JSON.stringify(summary, null, 4), "utf-8");

  return { summary, outputPath };
}

export async function generateSegmentsAndSummary(
  videoPath: string,
  wordTimestampsPath: string
): Promise<{
  segments: Segment[];
  summary: Summary;
  segmentsOutputPath: string;
  summaryOutputPath: string;
}> {
  const client = getClient();
  const model = getGeminiModel();
  const videoName = path.parse(videoPath).name;

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");

  const mimeType = uploaded.mimeType ?? "video/mp4";
  const [segmentsRaw, summaryRaw] = await Promise.all([
    fetchSegmentRawJson(
      client,
      model,
      fileUri,
      mimeType,
      videoName,
      wordTimestampsPath
    ),
    streamWithSchemaFallback(
      client,
      model,
      fileUri,
      mimeType,
      summaryPrompt(videoName),
      SUMMARY_RESPONSE_JSON_SCHEMA
    ),
  ]);

  const [segments, summary] = await Promise.all([
    parseSegmentsRawJson(segmentsRaw, videoName, wordTimestampsPath),
    Promise.resolve(parseSummaryJson(summaryRaw)),
  ]);

  const segmentsOutputPath = path.join(
    getUploadDir(),
    `${videoName}_segments.json`
  );
  const summaryOutputPath = path.join(
    getUploadDir(),
    `${videoName}_summary.json`
  );

  await Promise.all([
    fs.writeFile(
      segmentsOutputPath,
      JSON.stringify(segments, null, 4),
      "utf-8"
    ),
    fs.writeFile(
      summaryOutputPath,
      JSON.stringify(summary, null, 4),
      "utf-8"
    ),
  ]);

  return {
    segments,
    summary,
    segmentsOutputPath,
    summaryOutputPath,
  };
}

export async function resolveVideoPath(videoId: string): Promise<string> {
  const uploadDir = getUploadDir();
  for (const ext of ["mp4", "webm", "ogg", "mpeg"]) {
    const candidate = path.join(uploadDir, `${videoId}.${ext}`);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error(`Video not found for id: ${videoId}`);
}

export async function resolveWordTimestampsPath(
  videoId: string
): Promise<string> {
  const uploadDir = getUploadDir();
  const perVideoPath = path.join(uploadDir, `${videoId}_word_timestamps.txt`);
  try {
    await fs.access(perVideoPath);
    return perVideoPath;
  } catch {
    const legacyPath = path.join(uploadDir, "word_timestamps.txt");
    await fs.access(legacyPath);
    return legacyPath;
  }
}
