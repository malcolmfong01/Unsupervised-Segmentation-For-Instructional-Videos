"use client";

import { useState } from "react";

interface UploadResult {
  videoId: string;
  videoUrl: string;
  mimeType?: string;
}

interface UploadFormProps {
  onUploadComplete: (result: UploadResult) => void;
}

export function UploadForm({ onUploadComplete }: UploadFormProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const fileInput = e.currentTarget.elements.namedItem(
      "file"
    ) as HTMLInputElement;
    const file = fileInput.files?.[0];
    if (!file) {
      setError("Please select a video file.");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message ?? "Upload failed");
      }

      onUploadComplete({
        videoId: json.data.videoId,
        videoUrl: json.data.videoUrl,
        mimeType: json.data.mimeType,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="upload-area">
      <p>Upload an instructional video (MP4, WEBM, OGG, MPG — max 100 MB).</p>
      <p className="hint">
        Transcription runs automatically after upload (may take a few minutes on
        CPU).
      </p>
      <form onSubmit={handleSubmit}>
        <input type="file" name="file" accept="video/*" required />
        <button type="submit" disabled={uploading}>
          {uploading ? "Uploading & transcribing…" : "Upload video"}
        </button>
      </form>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
