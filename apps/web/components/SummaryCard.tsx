import type { Summary } from "@unsupervised-segmentation/shared";
import {
  Box,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";

interface SummaryCardProps {
  summary: Summary;
}

export function SummaryCard({ summary }: SummaryCardProps) {
  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h6" color="primary">
          {summary.Title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Duration: {summary.Duration}
        </Typography>
      </Box>

      <Divider />

      <Box>
        <Typography variant="subtitle2" gutterBottom>
          Keywords
        </Typography>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 1.5,
            rowGap: 1.5,
          }}
        >
          {summary.Keywords.map((keyword) => (
            <Chip key={keyword} label={keyword} size="small" />
          ))}
        </Box>
      </Box>

      <Box>
        <Typography variant="subtitle2" gutterBottom>
          Main Points
        </Typography>
        <List dense disablePadding>
          {summary.MainPoints.map((point, i) => (
            <ListItem key={i} disableGutters sx={{ py: 0.25 }}>
              <ListItemText
                primary={`${i + 1}. ${point}`}
                slotProps={{ primary: { variant: "body2" } }}
              />
            </ListItem>
          ))}
        </List>
      </Box>

      <Divider />

      <Typography variant="body1" sx={{ lineHeight: 1.7 }}>
        {summary.Summary}
      </Typography>
    </Stack>
  );
}
