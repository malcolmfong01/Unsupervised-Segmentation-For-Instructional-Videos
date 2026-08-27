"use client";

import { useEffect, useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";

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

function StatusRow({
  label,
  model,
  ok,
  okText,
  badText,
}: {
  label: string;
  model: string;
  ok: boolean;
  okText: string;
  badText: string;
}) {
  return (
    <Stack
      direction="row"
      spacing={1.5}
      sx={{ alignItems: "flex-start" }}
    >
      {ok ? (
        <CheckCircleIcon color="success" fontSize="small" />
      ) : (
        <ErrorIcon color="error" fontSize="small" />
      )}
      <Box sx={{ flex: 1 }}>
        <Typography
          variant="body2"
          sx={{ fontWeight: 600, lineHeight: 1.3 }}
        >
          {label}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            lineHeight: 1.2,
            mt: 0.125,
            display: "block",
            color: (theme) => alpha(theme.palette.text.secondary, 0.8),
          }}
        >
          {model}
        </Typography>
      </Box>
      <Chip
        size="small"
        label={ok ? okText : badText}
        color={ok ? "success" : "error"}
        variant="outlined"
      />
    </Stack>
  );
}

export const VIDEO_READY_MESSAGE =
  "Video ready — generate segments and summary below.";

interface SystemStatusProps {
  hasVideo?: boolean;
}

export function SystemStatus({ hasVideo = false }: SystemStatusProps) {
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
    return (
      <Card>
        <CardContent>
          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: "center" }}
          >
            <HourglassEmptyIcon color="action" fontSize="small" />
            <Typography variant="body2">Checking services…</Typography>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  if (!status) {
    return (
      <Alert severity="error">
        Could not reach the app API. Is <code>npm run dev</code>{" "}
        running?
      </Alert>
    );
  }

  return (
    <Card
      sx={{
        borderLeft: 4,
        borderColor: status.ready ? "success.main" : "warning.main",
      }}
    >
      <CardContent>
        <Stack spacing={2.25}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: "center" }}
          >
            {status.ready ? (
              <CheckCircleIcon color="success" />
            ) : (
              <ErrorIcon color="warning" />
            )}
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              System Status
            </Typography>
            <Chip
              size="small"
              label={status.ready ? "Ready" : "Setup required"}
              color={status.ready ? "success" : "warning"}
            />
          </Stack>

          <StatusRow
            label="Transcription Model"
            model={status.transcription.model}
            ok={status.transcription.ok}
            okText="Running"
            badText={status.transcription.error ?? "Offline"}
          />
          <StatusRow
            label="Language Model"
            model={status.gemini.model}
            ok={status.gemini.ok}
            okText="API key set"
            badText="API key missing"
          />

          {!status.gemini.ok && (
            <Alert severity="warning">
              Segments and summary need a free key. Edit{" "}
              <code>apps/web/.env.local</code>, set{" "}
              <code>GEMINI_API_KEY</code>, then restart{" "}
              <code>npm run dev</code>. Get one at{" "}
              <Link
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
              >
                Google AI Studio
              </Link>
              .
            </Alert>
          )}

          {!status.transcription.ok && (
            <Alert severity="warning">
              Start the transcription service:{" "}
              <code>npm run dev:transcription</code>
            </Alert>
          )}

          {status.ready && !hasVideo && (
            <Alert severity="success">
              All set — upload a video below.
            </Alert>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
