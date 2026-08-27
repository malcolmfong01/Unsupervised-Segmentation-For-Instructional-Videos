"use client";

import { useCallback, useEffect, useState } from "react";

export interface StatusPayload {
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

const POLL_INTERVAL_MS = 15_000;

async function fetchStatus(): Promise<StatusPayload | null> {
  try {
    const res = await fetch("/api/status");
    const json = await res.json();
    if (json.success) return json.data;
    return null;
  } catch {
    return null;
  }
}

export function useSystemStatus() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const next = await fetchStatus();
    setStatus(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  return {
    status,
    loading,
    ready: status?.ready ?? false,
    geminiReady: status?.gemini.ok ?? false,
    refresh,
  };
}
