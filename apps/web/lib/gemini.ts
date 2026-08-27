import fs from "fs/promises";
import path from "path";
import { createPartFromUri, GoogleGenAI } from "@google/genai";
import {
  attachTranscriptionToSegments,
  parseSegmentsJson,
  parseSummaryJson,
  parseWordTimestamps,
  SEGMENT_RESPONSE_JSON_SCHEMA,
  segmentationPrompt,
  SUMMARY_RESPONSE_JSON_SCHEMA,
  summaryPrompt,
  type Segment,
  type Summary,
} from "@unsupervised-segmentation/shared";
import {
  getGeminiGenerationConfig,
  getGeminiModel,
  getSegmentGranularity,
  getUploadDir,
} from "./config";

const FILE_POLL_MS = 1000;
const FILE_POLL_MAX_ATTEMPTS = 120;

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

async function fetchSegmentRawJson(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string
): Promise<string> {
  return streamWithSchemaFallback(
    client,
    model,
    fileUri,
    mimeType,
    segmentationPrompt(videoName, getSegmentGranularity()),
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
}

async function fetchSummaryRawJson(
  client: GoogleGenAI,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string
): Promise<string> {
  return streamWithSchemaFallback(
    client,
    model,
    fileUri,
    mimeType,
    summaryPrompt(videoName),
    SUMMARY_RESPONSE_JSON_SCHEMA
  );
}

async function parseSegmentsRawJson(
  rawJson: string,
  videoName: string,
  wordTimestampsPath: string
): Promise<Segment[]> {
  let segments: Segment[];
  try {
    segments = parseSegmentsJson(rawJson);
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

  const wordContent = await fs.readFile(wordTimestampsPath, "utf-8");
  return attachTranscriptionToSegments(
    segments,
    parseWordTimestamps(wordContent)
  );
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
    videoName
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
  const rawJson = await fetchSummaryRawJson(
    client,
    model,
    fileUri,
    mimeType,
    videoName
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
    fetchSegmentRawJson(client, model, fileUri, mimeType, videoName),
    fetchSummaryRawJson(client, model, fileUri, mimeType, videoName),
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

export async function resolveWordTimestampsPath(): Promise<string> {
  return path.join(getUploadDir(), "word_timestamps.txt");
}
