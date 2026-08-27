"use client";

import { useEffect, useState } from "react";
import type { Segment, Summary } from "@unsupervised-segmentation/shared";
import { SegmentTable } from "./SegmentTable";
import { SummaryCard } from "./SummaryCard";

interface VideoProcessorProps {
  videoId: string;
}

export function VideoProcessor({ videoId }: VideoProcessorProps) {
  const [loading, setLoading] = useState(false);
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [geminiReady, setGeminiReady] = useState(false);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setGeminiReady(json.data.gemini.ok);
      })
      .catch(() => setGeminiReady(false));
  }, []);

  async function run(action: "segments" | "summary") {
    setLoading(true);
    setError(null);
    if (action === "segments") setSummary(null);
    else setSegments(null);

    try {
      const res = await fetch(`/api/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message ?? "Processing failed");
      }

      if (action === "segments") {
        setSegments(json.data);
      } else {
        setSummary(json.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Processing failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="processor-section">
      <p className="status-text">Transcription complete</p>
      <div className="action-buttons">
        <button
          type="button"
          onClick={() => run("segments")}
          disabled={loading || !geminiReady}
          title={
            geminiReady
              ? undefined
              : "Add GEMINI_API_KEY to apps/web/.env.local first"
          }
        >
          Generate segments
        </button>
        <button
          type="button"
          onClick={() => run("summary")}
          disabled={loading || !geminiReady}
          title={
            geminiReady
              ? undefined
              : "Add GEMINI_API_KEY to apps/web/.env.local first"
          }
        >
          Generate summary
        </button>
      </div>
      {!geminiReady && (
        <p className="error-text">
          Gemini API key not configured — segments and summary are disabled until
          you set <code>GEMINI_API_KEY</code> in <code>apps/web/.env.local</code>.
        </p>
      )}

      {loading && <p className="loader">Processing… this can take 1–3 minutes.</p>}
      {error && <p className="error-text">{error}</p>}

      <div className="output-area">
        {segments && <SegmentTable segments={segments} />}
        {summary && <SummaryCard summary={summary} />}
      </div>
    </div>
  );
}
