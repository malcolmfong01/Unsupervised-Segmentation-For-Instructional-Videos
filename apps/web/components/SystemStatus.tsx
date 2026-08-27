"use client";

import { useEffect, useState } from "react";

interface StatusPayload {
  transcription: {
    ok: boolean;
    url: string;
    model: string;
    error: string | null;
  };
  gemini: {
    ok: boolean;
    model: string;
    error: string | null;
  };
  ready: boolean;
}

export function SystemStatus() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/status");
        const json = await res.json();
        if (json.success) setStatus(json.data);
      } catch {
        setStatus(null);
      } finally {
        setLoading(false);
      }
    }
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, []);

  if (loading) {
    return <div className="system-status loading">Checking services…</div>;
  }

  if (!status) {
    return (
      <div className="system-status error">
        Could not reach the app API. Is <code>npm run dev</code> running?
      </div>
    );
  }

  return (
    <div className={`system-status ${status.ready ? "ready" : "warning"}`}>
      <h2>System status</h2>
      <ul>
        <li className={status.transcription.ok ? "ok" : "bad"}>
          <strong>Transcription</strong> ({status.transcription.model}) —{" "}
          {status.transcription.ok
            ? "Running"
            : status.transcription.error ?? "Offline"}
        </li>
        <li className={status.gemini.ok ? "ok" : "bad"}>
          <strong>Gemini</strong> ({status.gemini.model}) —{" "}
          {status.gemini.ok ? "API key set" : "API key missing"}
        </li>
      </ul>
      {!status.gemini.ok && (
        <p className="setup-hint">
          Segments and summary need a free key. Edit{" "}
          <code>apps/web/.env.local</code>, set <code>GEMINI_API_KEY</code>, then
          restart <code>npm run dev</code>. Get one at{" "}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
          >
            Google AI Studio
          </a>
          .
        </p>
      )}
      {!status.transcription.ok && (
        <p className="setup-hint">
          Start the transcription service:{" "}
          <code>cd services/transcription && source .venv/bin/activate && uvicorn main:app --port 8001</code>
        </p>
      )}
      {status.ready && (
        <p className="ready-hint">All set — upload a video below.</p>
      )}
    </div>
  );
}
