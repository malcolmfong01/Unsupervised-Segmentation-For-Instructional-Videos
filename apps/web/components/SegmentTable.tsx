import type { Segment } from "@unsupervised-segmentation/shared";

interface SegmentTableProps {
  segments: Segment[];
}

export function SegmentTable({ segments }: SegmentTableProps) {
  return (
    <table className="modern-table">
      <thead>
        <tr>
          <th>Title</th>
          <th>Timestamps</th>
          <th>Description</th>
          <th>Transcription</th>
        </tr>
      </thead>
      <tbody>
        {segments.map((segment, index) => (
          <tr key={`${segment.Timestamps}-${index}`}>
            <td>{segment.Title}</td>
            <td>{segment.Timestamps}</td>
            <td>{segment.Description}</td>
            <td>{segment.Transcription ?? ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
