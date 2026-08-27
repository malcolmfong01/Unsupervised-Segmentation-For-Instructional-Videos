import { createPartFromUri, GoogleGenAI } from "@google/genai";
import { getGeminiGenerationConfig } from "../config";

export interface StreamContentsPart {
  fileUri?: string;
  mimeType?: string;
  text?: string;
}

function buildContents(parts: StreamContentsPart[]) {
  return parts.map((part) => {
    if (part.fileUri && part.mimeType) {
      return { role: "user" as const, parts: [createPartFromUri(part.fileUri, part.mimeType)] };
    }
    return { role: "user" as const, parts: [{ text: part.text! }] };
  });
}

async function streamResponse(
  client: GoogleGenAI,
  model: string,
  parts: StreamContentsPart[],
  responseJsonSchema?: unknown
): Promise<string> {
  const baseConfig = getGeminiGenerationConfig();
  const stream = await client.models.generateContentStream({
    model,
    contents: buildContents(parts),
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

export async function streamWithSchemaFallback(
  client: GoogleGenAI,
  model: string,
  parts: StreamContentsPart[],
  responseJsonSchema?: unknown
): Promise<string> {
  try {
    return await streamResponse(client, model, parts, responseJsonSchema);
  } catch (err) {
    console.warn("Gemini schema-constrained call failed, retrying without schema:", err instanceof Error ? err.message : err);
    return streamResponse(client, model, parts);
  }
}

export function videoAndTextParts(fileUri: string, mimeType: string, promptText: string): StreamContentsPart[] {
  return [
    { fileUri, mimeType },
    { text: promptText },
  ];
}

export function textOnlyParts(promptText: string): StreamContentsPart[] {
  return [{ text: promptText }];
}
