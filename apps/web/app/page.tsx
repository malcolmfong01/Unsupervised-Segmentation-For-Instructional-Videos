"use client";

import { Box, Container } from "@mui/material";
import { DemoExhibit } from "@/components/DemoExhibit";

const CONTENT_MAX_WIDTH = 800;

export default function Home() {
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
        <DemoExhibit />
      </Container>
    </Box>
  );
}
