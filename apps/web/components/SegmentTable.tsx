import type { Segment } from "@unsupervised-segmentation/shared";
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";

interface SegmentTableProps {
  segments: Segment[];
}

export function SegmentTable({ segments }: SegmentTableProps) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table stickyHeader size="small">
        <TableHead>
          <TableRow>
            <TableCell
              sx={{ fontWeight: 700, minWidth: 160, bgcolor: "primary.main", color: "primary.contrastText" }}
            >
              Title
            </TableCell>
            <TableCell
              sx={{ fontWeight: 700, minWidth: 110, bgcolor: "primary.main", color: "primary.contrastText" }}
            >
              Timestamps
            </TableCell>
            <TableCell
              sx={{ fontWeight: 700, minWidth: 200, bgcolor: "primary.main", color: "primary.contrastText" }}
            >
              Description
            </TableCell>
            <TableCell
              sx={{ fontWeight: 700, minWidth: 200, bgcolor: "primary.main", color: "primary.contrastText" }}
            >
              Transcription
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {segments.map((segment, index) => (
            <TableRow key={`${segment.Timestamps}-${index}`} hover>
              <TableCell sx={{ fontWeight: 500 }}>{segment.Title}</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>
                {segment.Timestamps}
              </TableCell>
              <TableCell>{segment.Description}</TableCell>
              <TableCell sx={{ color: "text.secondary" }}>
                {segment.Transcription ?? ""}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
