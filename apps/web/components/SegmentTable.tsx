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
  selectedIndex?: number | null;
  activeIndex?: number | null;
  onSelect?: (index: number) => void;
}

export function SegmentTable({
  segments,
  selectedIndex = null,
  activeIndex = null,
  onSelect,
}: SegmentTableProps) {
  const clickable = Boolean(onSelect);

  return (
    <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 420 }}>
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
          {segments.map((segment, index) => {
            const selected = index === selectedIndex;
            const active = index === activeIndex;
            return (
              <TableRow
                key={`${segment.Timestamps}-${index}`}
                hover={clickable}
                selected={selected}
                onClick={clickable ? () => onSelect?.(index) : undefined}
                onKeyDown={
                  clickable
                    ? (event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onSelect?.(index);
                        }
                      }
                    : undefined
                }
                tabIndex={clickable ? 0 : undefined}
                role={clickable ? "button" : undefined}
                aria-pressed={clickable ? selected : undefined}
                sx={{
                  minHeight: 44,
                  cursor: clickable ? "pointer" : "default",
                  bgcolor: active && !selected ? "action.hover" : undefined,
                  "& td": { py: 1.25 },
                }}
              >
                <TableCell sx={{ fontWeight: 500 }}>{segment.Title}</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {segment.Timestamps}
                </TableCell>
                <TableCell>{segment.Description}</TableCell>
                <TableCell sx={{ color: "text.secondary" }}>
                  {segment.Transcription ?? ""}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
