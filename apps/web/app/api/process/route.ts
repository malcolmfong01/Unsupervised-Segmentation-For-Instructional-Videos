import { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api-response";
import {
  generateSegmentsAndSummary,
  resolveVideoPath,
  resolveWordTimestampsPath,
} from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const videoId = body?.videoId as string | undefined;

    if (!videoId) {
      return jsonError("videoId is required", 400);
    }

    const videoPath = await resolveVideoPath(videoId);
    const wordTimestampsPath = await resolveWordTimestampsPath(videoId);
    const { segments, summary } = await generateSegmentsAndSummary(
      videoPath,
      wordTimestampsPath
    );

    return jsonOk({ segments, summary });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Processing failed";
    return jsonError(message, 500);
  }
}
