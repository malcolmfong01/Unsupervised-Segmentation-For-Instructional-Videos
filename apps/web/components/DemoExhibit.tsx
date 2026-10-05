"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  attachTranscriptionToSegments,
  formatTimestampRange,
  groupWordsIntoBasePhrases,
} from "@unsupervised-segmentation/shared";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { MonoLine } from "./HeadTailList";
import { PipelineStageCard } from "./PipelineStageCard";
import { SegmentTable } from "./SegmentTable";
import { useSpanPlayback } from "@/hooks/useSpanPlayback";
import {
  DEMO_TITLE,
  DEMO_VIDEO_SRC,
  demoSegments,
  demoWords,
} from "@/lib/demo";
import { formatPhraseLine, formatWordLine } from "@/lib/demo/preview";
import { indexAtTime, parseTimestampRange } from "@/lib/parse-timestamps";

const STAGE_MS = 1100;
const MAX_STAGE = 4;
const STAGE_LABELS = [
  "Video",
  "Whisper",
  "Phrases",
  "Gemini",
  "Chapters",
] as const;

export function DemoExhibit() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", {
    defaultMatches: false,
  });
  const [stage, setStage] = useState(MAX_STAGE);
  const [running, setRunning] = useState(false);
  const [played, setPlayed] = useState(false);
  const { playSpan, selectedIndex, currentTime } = useSpanPlayback(videoRef);

  const phrases = useMemo(
    () => groupWordsIntoBasePhrases(demoWords, { profile: "htm-align" }),
    []
  );
  const labeledSegments = useMemo(
    () => attachTranscriptionToSegments(demoSegments, demoWords),
    []
  );

  useEffect(() => {
    if (reduceMotion) {
      setStage(MAX_STAGE);
      setRunning(false);
    }
  }, [reduceMotion]);

  useEffect(() => {
    if (!running || reduceMotion) return undefined;
    if (stage >= MAX_STAGE) {
      setRunning(false);
      return undefined;
    }
    const id = window.setTimeout(() => setStage((s) => s + 1), STAGE_MS);
    return () => window.clearTimeout(id);
  }, [running, stage, reduceMotion]);

  const activeIndex = indexAtTime(
    labeledSegments.map((segment) => segment.Timestamps),
    currentTime
  );

  function startWalkthrough() {
    setPlayed(true);
    setStage(0);
    setRunning(true);
  }

  function skipToChapters() {
    setRunning(false);
    setStage(MAX_STAGE);
  }

  function handleSelect(index: number) {
    const { start, end } = parseTimestampRange(
      labeledSegments[index].Timestamps
    );
    playSpan(index, start, end);
  }

  return (
    <Stack spacing={3} sx={{ alignItems: "stretch" }}>
      <Box sx={{ textAlign: "center" }}>
        <Typography variant="h4" sx={{ fontWeight: 700, textWrap: "balance" }}>
          Instructional Video Segmentator
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          This app cuts a how-to video into titled chapters with a start and an
          end.
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          sx={{ justifyContent: "center", mt: 1.5, flexWrap: "wrap", gap: 1 }}
        >
          <Chip
            label="Recorded pipeline E run — no API calls"
            color="primary"
            variant="outlined"
          />
          <Chip label={DEMO_TITLE} variant="outlined" />
        </Stack>
      </Box>

      <Alert severity="info">
        Replay of a real HTM-Align video. Live upload and Gemini live at{" "}
        <Link href="/lab">/lab</Link> (instructional profile, not this eval
        path).
      </Alert>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
        <Button onClick={startWalkthrough} disabled={running} sx={{ minHeight: 44 }}>
          {running
            ? "Playing walkthrough…"
            : played
              ? "Replay walkthrough"
              : "Play walkthrough"}
        </Button>
        <Button
          variant="outlined"
          onClick={skipToChapters}
          disabled={stage === MAX_STAGE && !running}
          sx={{ minHeight: 44 }}
        >
          Skip to chapters
        </Button>
      </Stack>

      <Stack
        direction="row"
        spacing={1}
        sx={{ flexWrap: "wrap", gap: 1 }}
        aria-label={`Pipeline progress, step ${Math.min(stage + 1, 5)} of 5`}
      >
        {STAGE_LABELS.map((label, index) => (
          <Chip
            key={label}
            label={`${index + 1} ${label}`}
            color={stage >= index ? "primary" : "default"}
            variant={stage === index ? "filled" : "outlined"}
            sx={{ minHeight: 36 }}
          />
        ))}
      </Stack>

      <Card>
        <CardContent
          sx={{
            p: 0,
            "&:last-child": { pb: 0 },
            overflow: "hidden",
          }}
        >
          <video
            ref={videoRef}
            controls
            preload="metadata"
            src={DEMO_VIDEO_SRC}
            style={{
              width: "100%",
              maxHeight: 480,
              display: "block",
              backgroundColor: "#000",
            }}
          >
            <source src={DEMO_VIDEO_SRC} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        </CardContent>
      </Card>

      {stage >= 1 && (
        <PipelineStageCard
          step={2}
          title="Whisper writes word clocks"
          summary="Local ASR. Every spoken token gets a start and an end. No Gemini yet."
          stat={`${demoWords.length} words · ${formatTimestampRange(demoWords[0].start, demoWords[demoWords.length - 1].end)}`}
          reduceMotion={reduceMotion}
          items={demoWords.map((entry) => (
            <MonoLine key={entry.start}>{formatWordLine(entry)}</MonoLine>
          ))}
        />
      )}

      {stage >= 2 && (
        <PipelineStageCard
          step={3}
          title="Phrase packing"
          summary="A local heuristic glues words into phrases: break on . ? ! or after 15 words / 10 seconds. Still no Gemini."
          stat={`${demoWords.length} words → ${phrases.length} phrases`}
          reduceMotion={reduceMotion}
          items={phrases.map((phrase) => (
            <MonoLine key={phrase.start}>{formatPhraseLine(phrase)}</MonoLine>
          ))}
        />
      )}

      {stage >= 3 && (
        <PipelineStageCard
          step={4}
          title="Gemini names the steps"
          summary="Gemini groups packed phrases into chapters and writes titles. Clocks stay on Whisper. A later refine pass may nudge starts and ends by about 3 seconds; those deltas were never saved, so this replay shows the final JSON only."
          stat={`${phrases.length} phrases → ${labeledSegments.length} titled chapters`}
          reduceMotion={reduceMotion}
          items={labeledSegments.map((segment) => (
            <MonoLine key={segment.Timestamps}>
              {segment.Timestamps}  {segment.Title}
            </MonoLine>
          ))}
        />
      )}

      {stage >= 4 && (
        <Stack spacing={1.5} id="chapters">
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>
            5. Predicted chapters
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Pipeline E output for this HTM-Align clip — the same{" "}
            {labeledSegments.length} spans scored in eval. Click a row to play
            that start–end.
          </Typography>
          <SegmentTable
            segments={labeledSegments}
            selectedIndex={selectedIndex}
            activeIndex={activeIndex}
            onSelect={handleSelect}
          />
        </Stack>
      )}
    </Stack>
  );
}
