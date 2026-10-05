"use client";

import { Box, Stack } from "@mui/material";
import type { ReactNode } from "react";

interface RevealListProps {
  items: ReactNode[];
  expanded: boolean;
  headCount?: number;
  tailCount?: number;
}

export function RevealList({
  items,
  expanded,
  headCount = 3,
  tailCount = 1,
}: RevealListProps) {
  const needsTruncate = items.length > headCount + tailCount;

  if (expanded || !needsTruncate) {
    return (
      <Stack spacing={0.25} component="div">
        {items.map((item, index) => (
          <Box key={index}>{item}</Box>
        ))}
      </Stack>
    );
  }

  return (
    <Stack spacing={0.25} component="div">
      {items.slice(0, headCount).map((item, index) => (
        <Box key={index}>{item}</Box>
      ))}
      <Box
        component="div"
        aria-hidden
        sx={{ color: "text.secondary", py: 0.25 }}
      >
        ...
      </Box>
      {items.slice(items.length - tailCount).map((item, index) => (
        <Box key={items.length - tailCount + index}>{item}</Box>
      ))}
    </Stack>
  );
}

export function MonoLine({ children }: { children: ReactNode }) {
  return (
    <Box component="div" sx={{ whiteSpace: "pre-wrap" }}>
      {children}
    </Box>
  );
}
