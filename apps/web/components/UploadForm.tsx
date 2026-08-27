"use client";

import { useRef, useState } from "react";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { dropZone } from "@/lib/mui/theme";

const DROP_ZONE_HEIGHT = 240;

interface UploadResult {
  videoId: string;
  videoUrl: string;
  mimeType?: string;
}

interface UploadFormProps {
  variant: "dropzone" | "compact";
  onUploadAnother?: () => void;
  onUploadStart?: () => void;
  onUploadComplete?: (result: UploadResult) => void;
}

export function UploadForm({
  variant,
  onUploadAnother,
  onUploadStart,
  onUploadComplete,
}: UploadFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function uploadFile(file: File) {
    if (!onUploadComplete) return;

    setError(null);
    onUploadStart?.();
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
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleFile(file: File | null | undefined) {
    if (!file || uploading) return;
    void uploadFile(file);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    handleFile(e.target.files?.[0]);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) setDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  if (variant === "compact") {
    return (
      <Card>
        <CardActionArea onClick={onUploadAnother}>
          <CardContent
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Typography
              variant="body1"
              color="primary"
              sx={{ fontWeight: 600 }}
            >
              Upload another video
            </Typography>
          </CardContent>
        </CardActionArea>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Box
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          sx={{
            bgcolor: dragOver ? "#E3F2FD" : dropZone.bg,
            border: `2px dashed ${dropZone.border}`,
            borderRadius: 2,
            height: DROP_ZONE_HEIGHT,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            px: 3,
            textAlign: "center",
            boxSizing: "border-box",
            transition: "background-color 0.15s ease",
            opacity: uploading ? 0.7 : 1,
            pointerEvents: uploading ? "none" : "auto",
          }}
        >
          {uploading ? (
            <Stack
              spacing={1.5}
              sx={{ alignItems: "center", justifyContent: "center" }}
            >
              <CircularProgress size={32} />
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                Uploading & transcribing…
              </Typography>
              <Typography variant="caption" color="text.secondary">
                This may take a few minutes on CPU.
              </Typography>
            </Stack>
          ) : (
            <Stack
              spacing={1.25}
              sx={{ alignItems: "center", justifyContent: "center" }}
            >
              <Typography variant="body1" sx={{ fontWeight: 500 }}>
                Drag & drop a video here
              </Typography>
              <Typography variant="body2" color="text.secondary">
                or
              </Typography>
              <Button
                component="label"
                size="small"
                startIcon={<UploadFileIcon fontSize="small" />}
                sx={{ px: 2.5, py: 0.75 }}
              >
                Upload from computer
                <input
                  ref={fileInputRef}
                  type="file"
                  name="file"
                  accept="video/*"
                  hidden
                  onChange={handleFileChange}
                />
              </Button>
              <Typography variant="caption" color="text.secondary">
                MP4, WEBM, OGG, MPG — max 100 MB
              </Typography>
            </Stack>
          )}
        </Box>

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
