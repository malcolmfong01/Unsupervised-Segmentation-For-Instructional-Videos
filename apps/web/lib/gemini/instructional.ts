import fs from "fs/promises";
import path from "path";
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
  type WordEntry,
} from "@unsupervised-segmentation/shared";
import { getGeminiModel, getSegmentationSettings, getUploadDir } from "../config";
import { getClient, resolveMimeType, uploadVideo } from "./client";
import { streamWithSchemaFallback, videoAndTextParts } from "./stream";

async function readWordEntries(wordTimestampsPath: string): Promise<WordEntry[]> {
  const wordContent = await fs.readFile(wordTimestampsPath, "utf-8");
  return parseWordTimestamps(wordContent);
}

export async function generateInstructionalSegmentsRaw(
  client: ReturnType<typeof getClient>,
  model: string,
  fileUri: string,
  mimeType: string,
  videoName: string
): Promise<string> {
  const promptText = segmentationPrompt(videoName, getSegmentationSettings());
  return streamWithSchemaFallback(
    client,
    model,
    videoAndTextParts(fileUri, mimeType, promptText),
    SEGMENT_RESPONSE_JSON_SCHEMA
  );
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

  const mimeType = resolveMimeType(uploaded);
  const rawJson = await streamWithSchemaFallback(
    client,
    model,
    videoAndTextParts(fileUri, mimeType, summaryPrompt(videoName)),
    SUMMARY_RESPONSE_JSON_SCHEMA
  );
  const summary = parseSummaryJson(rawJson);
  const outputPath = path.join(getUploadDir(), `${videoName}_summary.json`);
  await fs.writeFile(outputPath, JSON.stringify(summary, null, 4), "utf-8");

  return { summary, outputPath };
}

export async function generateSegments(
  videoPath: string,
  wordTimestampsPath: string
): Promise<{ segments: Segment[]; outputPath: string }> {
  const client = getClient();
  const model = getGeminiModel();
  const videoName = path.parse(videoPath).name;
  const settings = getSegmentationSettings();

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");
  const mimeType = resolveMimeType(uploaded);

  let rawJson: string;
  if (settings.profile === "htm-align") {
    const { generateHtmAlignSegments } = await import("./htm-align");
    return generateHtmAlignSegments(client, model, fileUri, mimeType, videoPath, wordTimestampsPath);
  }

  rawJson = await generateInstructionalSegmentsRaw(client, model, fileUri, mimeType, videoName);
  const words = await readWordEntries(wordTimestampsPath);

  let segments: Segment[];
  try {
    segments = attachTranscriptionToSegments(parseSegmentsJson(rawJson), words);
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
  const settings = getSegmentationSettings();

  const uploaded = await uploadVideo(client, videoPath);
  const fileUri = uploaded.uri;
  if (!fileUri) throw new Error("Uploaded file has no URI");
  const mimeType = resolveMimeType(uploaded);

  const summaryRawPromise = streamWithSchemaFallback(
    client,
    model,
    videoAndTextParts(fileUri, mimeType, summaryPrompt(videoName)),
    SUMMARY_RESPONSE_JSON_SCHEMA
  );

  let segments: Segment[];
  if (settings.profile === "htm-align") {
    const { generateHtmAlignSegments } = await import("./htm-align");
    const result = await generateHtmAlignSegments(client, model, fileUri, mimeType, videoPath, wordTimestampsPath);
    segments = result.segments;
  } else {
    const rawJson = await generateInstructionalSegmentsRaw(client, model, fileUri, mimeType, videoName);
    const words = await readWordEntries(wordTimestampsPath);
    segments = attachTranscriptionToSegments(parseSegmentsJson(rawJson), words);
  }

  const summaryRaw = await summaryRawPromise;
  const summary = parseSummaryJson(summaryRaw);

  const segmentsOutputPath = path.join(getUploadDir(), `${videoName}_segments.json`);
  const summaryOutputPath = path.join(getUploadDir(), `${videoName}_summary.json`);

  await Promise.all([
    fs.writeFile(segmentsOutputPath, JSON.stringify(segments, null, 4), "utf-8"),
    fs.writeFile(summaryOutputPath, JSON.stringify(summary, null, 4), "utf-8"),
  ]);

  return { segments, summary, segmentsOutputPath, summaryOutputPath };
}
