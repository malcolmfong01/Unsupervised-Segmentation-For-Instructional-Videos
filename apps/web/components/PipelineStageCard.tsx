"use client";

import { useId, useState, type ReactNode } from "react";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Box, Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { RevealList } from "./HeadTailList";

interface PipelineStageCardProps {
  step: number;
  title: string;
  summary: string;
  stat: string;
  items: ReactNode[];
  reduceMotion?: boolean;
  headCount?: number;
  tailCount?: number;
}

export function PipelineStageCard({
  step,
  title,
  summary,
  stat,
  items,
  reduceMotion = false,
  headCount = 3,
  tailCount = 1,
}: PipelineStageCardProps) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const canExpand = items.length > headCount + tailCount;
  const longExpanded = open && items.length > 40;

  return (
    <Card>
      <CardContent>
        <Stack spacing={1.5}>
          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: "flex-start" }}
          >
            <Box
              aria-hidden
              sx={{
                flexShrink: 0,
                width: 32,
                height: 32,
                borderRadius: "50%",
                bgcolor: "primary.main",
                color: "primary.contrastText",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              {step}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography
                component="h3"
                variant="subtitle1"
                sx={{ fontWeight: 700, textWrap: "balance" }}
              >
                {title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {summary}
              </Typography>
              <Typography
                variant="caption"
                sx={{ display: "block", mt: 0.75, fontWeight: 600 }}
              >
                {stat}
              </Typography>
            </Box>
          </Stack>

          <Box
            id={listId}
            sx={{
              pl: { xs: 0, sm: 5.5 },
              fontFamily: "var(--font-geist-mono), monospace",
              fontSize: 13,
              lineHeight: 1.6,
              color: "text.primary",
              overflowWrap: "anywhere",
              maxHeight: longExpanded ? 320 : undefined,
              overflow: longExpanded ? "auto" : undefined,
            }}
          >
            <RevealList
              items={items}
              expanded={open}
              headCount={headCount}
              tailCount={tailCount}
            />
          </Box>

          {canExpand && (
            <Button
              variant="text"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls={listId}
              startIcon={
                <ExpandMoreIcon
                  aria-hidden
                  sx={{
                    transform: open ? "rotate(180deg)" : "none",
                    transition: reduceMotion ? "none" : "transform 200ms",
                  }}
                />
              }
              sx={{
                alignSelf: "flex-start",
                minHeight: 44,
                ml: { xs: 0, sm: 4 },
              }}
            >
              {open ? "Show less" : "Show more"}
            </Button>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
