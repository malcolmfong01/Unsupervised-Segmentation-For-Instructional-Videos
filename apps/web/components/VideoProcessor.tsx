"use client";

import { useState, type RefObject } from "react";
import { useSystemStatus } from "@/hooks/useSystemStatus";
import type { Segment, Summary } from "@unsupervised-segmentation/shared";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Tab,
  Tabs,
} from "@mui/material";
import { VIDEO_READY_MESSAGE } from "./SystemStatus";
import { SegmentTable } from "./SegmentTable";
import { SummaryCard } from "./SummaryCard";
import { indexAtTime, parseTimestampRange } from "@/lib/parse-timestamps";
import { useSpanPlayback } from "@/hooks/useSpanPlayback";

interface VideoProcessorProps {
  videoId: string;
  videoRef: RefObject<HTMLVideoElement | null>;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <Box
      role="tabpanel"
      hidden={value !== index}
      id={`results-tabpanel-${index}`}
      aria-labelledby={`results-tab-${index}`}
      sx={{ pt: 2 }}
    >
      {value === index && children}
    </Box>
  );
}

export function VideoProcessor({ videoId, videoRef }: VideoProcessorProps) {
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const { geminiReady, status } = useSystemStatus();
  const { playSpan, selectedIndex, currentTime, spanPlaying } =
    useSpanPlayback(videoRef);

  async function runAll() {
    setLoading(true);
    setError(null);
    setSegments(null);
    setSummary(null);
    setLoadingStep("Generating segments and summary…");

    try {
      const res = await fetch("/api/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message ?? "Processing failed");
      }

      setSegments(json.data.segments);
      setSummary(json.data.summary);
      setActiveTab(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Processing failed");
    } finally {
      setLoading(false);
      setLoadingStep(null);
    }
  }

  const hasResults = segments !== null && summary !== null;
  const showGenerateButton = !hasResults;
  const showReadyHint = !hasResults && !loading;
  const transcriptionOk = status?.transcription.ok ?? true;
  const activeIndex =
    segments == null
      ? null
      : indexAtTime(
          segments.map((segment) => segment.Timestamps),
          currentTime
        );

  function handleSelect(index: number) {
    if (!segments) return;
    const { start, end } = parseTimestampRange(segments[index].Timestamps);
    playSpan(index, start, end);
  }

  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          {showReadyHint && (
            <Alert severity="success">{VIDEO_READY_MESSAGE}</Alert>
          )}

          {showGenerateButton && (
            <Button
              onClick={runAll}
              disabled={loading || !geminiReady}
              title={
                geminiReady
                  ? undefined
                  : "Add GEMINI_API_KEY to apps/web/.env.local first"
              }
              startIcon={
                loading ? (
                  <CircularProgress size={18} color="inherit" />
                ) : undefined
              }
              sx={{ alignSelf: "center" }}
            >
              {loading ? "Generating results…" : "Generate results"}
            </Button>
          )}

          {!geminiReady && (
            <Alert severity="warning">
              Language model API key not configured — set{" "}
              <code>GEMINI_API_KEY</code> in <code>apps/web/.env.local</code>.
              This lab path will not start a Gemini call until the key is set.
            </Alert>
          )}

          {!transcriptionOk && status && (
            <Alert severity="warning">
              Whisper is offline. Start{" "}
              <code>npm run dev:transcription</code> before uploading. Live
              generate cannot hang on a missing key, but it cannot transcribe
              without this service.
            </Alert>
          )}

          {loading && loadingStep && (
            <Alert severity="info" icon={<CircularProgress size={16} />}>
              {loadingStep} This can take 1–2 minutes.
            </Alert>
          )}

          {error && <Alert severity="error">{error}</Alert>}

          {segments !== null && (
            <Box>
              <Tabs
                value={activeTab}
                onChange={(_, v) => setActiveTab(v)}
                aria-label="Results tabs"
              >
                <Tab
                  label="Segments"
                  id="results-tab-0"
                  aria-controls="results-tabpanel-0"
                  disabled={!segments}
                />
                <Tab
                  label="Summary"
                  id="results-tab-1"
                  aria-controls="results-tabpanel-1"
                  disabled={!summary}
                />
              </Tabs>

              <TabPanel value={activeTab} index={0}>
                {segments && (
                  <SegmentTable
                    segments={segments}
                    selectedIndex={spanPlaying ? selectedIndex : null}
                    activeIndex={activeIndex}
                    onSelect={handleSelect}
                  />
                )}
              </TabPanel>
              <TabPanel value={activeTab} index={1}>
                {summary && <SummaryCard summary={summary} />}
              </TabPanel>
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
