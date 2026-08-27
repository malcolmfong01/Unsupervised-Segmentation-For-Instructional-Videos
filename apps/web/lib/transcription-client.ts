import { getTranscriptionServiceUrl } from "./config";

export async function transcribeVideoFile(
  videoPath: string,
  outputDir: string
): Promise<void> {
  const baseUrl = getTranscriptionServiceUrl();

  const health = await fetch(`${baseUrl}/health`);
  if (!health.ok) {
    throw new Error(
      `Transcription service is not running at ${baseUrl}. Start it first (see README).`
    );
  }

  const response = await fetch(`${baseUrl}/transcribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ video_path: videoPath, output_dir: outputDir }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || "Transcription failed");
  }
}
