"use client";

import { useEffect, useState } from "react";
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

interface VideoProcessorProps {
  videoId: string;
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

export function VideoProcessor({ videoId }: VideoProcessorProps) {
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [geminiReady, setGeminiReady] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setGeminiReady(json.data.gemini.ok);
      })
      .catch(() => setGeminiReady(false));
  }, []);

  async function runAll() {
    setLoading(true);
    setError(null);
    setSegments(null);
    setSummary(null);

    try {
      setLoadingStep("Generating segments…");
      const segmentsRes = await fetch("/api/segments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });
      const segmentsJson = await segmentsRes.json();
      if (!segmentsRes.ok || !segmentsJson.success) {
        throw new Error(segmentsJson.message ?? "Segment generation failed");
      }
      setSegments(segmentsJson.data);

      setLoadingStep("Generating summary…");
      const summaryRes = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });
      const summaryJson = await summaryRes.json();
      if (!summaryRes.ok || !summaryJson.success) {
        throw new Error(summaryJson.message ?? "Summary generation failed");
      }
      setSummary(summaryJson.data);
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
            </Alert>
          )}

          {loading && loadingStep && (
            <Alert severity="info" icon={<CircularProgress size={16} />}>
              {loadingStep} This can take 1–3 minutes.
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
                {segments && <SegmentTable segments={segments} />}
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
