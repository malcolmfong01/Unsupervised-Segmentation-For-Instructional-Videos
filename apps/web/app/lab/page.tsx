"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import { UploadForm } from "@/components/UploadForm";
import { VideoProcessor } from "@/components/VideoProcessor";
import { SystemStatus } from "@/components/SystemStatus";

const CONTENT_MAX_WIDTH = 800;

export default function LabPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoMime, setVideoMime] = useState("video/mp4");

  function clearVideo() {
    setVideoUrl(null);
    setVideoId(null);
  }

  function handleUploadStart() {
    clearVideo();
  }

  function handleUploadComplete({
    videoId: id,
    videoUrl: url,
    mimeType,
  }: {
    videoId: string;
    videoUrl: string;
    mimeType?: string;
  }) {
    setVideoId(id);
    setVideoUrl(url);
    setVideoMime(mimeType ?? "video/mp4");
  }

  return (
    <Box
      component="main"
      sx={{
        width: "100%",
        py: { xs: 3, sm: 5 },
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      <Container
        maxWidth={false}
        sx={{
          width: "100%",
          maxWidth: CONTENT_MAX_WIDTH,
          mx: "auto",
          px: { xs: 2, sm: 3 },
        }}
      >
        <Stack spacing={3} sx={{ alignItems: "stretch" }}>
          <Box sx={{ textAlign: "center" }}>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              Live generate
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Upload a video. This path uses the instructional Gemini chapterer
              plus a summary — not pipeline E from the homepage demo.{" "}
              <Link href="/">Back to recorded demo</Link>
            </Typography>
          </Box>

          <Alert severity="warning">
            Live Gemini costs tokens. Missing <code>GEMINI_API_KEY</code> or
            Whisper will fail immediately rather than hang.
          </Alert>

          <SystemStatus hasVideo={!!videoUrl} />

          {!videoUrl && (
            <UploadForm
              variant="dropzone"
              onUploadStart={handleUploadStart}
              onUploadComplete={handleUploadComplete}
            />
          )}

          {videoUrl && (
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
                  src={videoUrl}
                  style={{
                    width: "100%",
                    maxHeight: 480,
                    display: "block",
                    backgroundColor: "#000",
                  }}
                >
                  <source src={videoUrl} type={videoMime} />
                  Your browser does not support the video tag.
                </video>
              </CardContent>
            </Card>
          )}

          {videoUrl && (
            <UploadForm variant="compact" onUploadAnother={clearVideo} />
          )}

          {videoId && (
            <VideoProcessor
              key={videoId}
              videoId={videoId}
              videoRef={videoRef}
            />
          )}
        </Stack>
      </Container>
    </Box>
  );
}
