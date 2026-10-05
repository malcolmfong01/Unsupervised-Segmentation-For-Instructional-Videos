import { getSegmentationSettings, getTranscriptionServiceUrl } from "@/lib/config";
import { jsonOk } from "@/lib/api-response";

export const runtime = "nodejs";

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return false;
  if (key === "your_key_here") return false;
  return key.length > 10;
}

export async function GET() {
  const transcriptionUrl = getTranscriptionServiceUrl();
  let transcriptionOk = false;
  let transcriptionError: string | null = null;
  let whisperModel = "unknown";

  try {
    const res = await fetch(`${transcriptionUrl}/health`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const body = await res.json();
      transcriptionOk = body.status === "ok";
      whisperModel = body.whisper_model ?? "unknown";
    } else {
      transcriptionError = `HTTP ${res.status}`;
    }
  } catch (e) {
    transcriptionError =
      e instanceof Error ? e.message : "Transcription service unreachable";
  }

  const geminiConfigured = isGeminiConfigured();
  const segmentation = getSegmentationSettings();

  return jsonOk({
    transcription: {
      ok: transcriptionOk,
      url: transcriptionUrl,
      model: whisperModel,
      error: transcriptionError,
    },
    gemini: {
      ok: geminiConfigured,
      model: process.env.GEMINI_MODEL ?? "gemini-3.6-flash",
      error: geminiConfigured
        ? null
        : "Set GEMINI_API_KEY in apps/web/.env.local (free key from Google AI Studio)",
    },
    segmentation: {
      profile: segmentation.profile,
      granularity: segmentation.granularity,
    },
    ready: transcriptionOk && geminiConfigured,
  });
}
