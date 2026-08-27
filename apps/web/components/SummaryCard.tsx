import type { Summary } from "@unsupervised-segmentation/shared";

interface SummaryCardProps {
  summary: Summary;
}

export function SummaryCard({ summary }: SummaryCardProps) {
  return (
    <div className="summary-container">
      <h2 className="summary-title">{summary.Title}</h2>
      <p className="summary-duration">Duration: {summary.Duration}</p>

      <h3 className="summary-subtitle">Keywords</h3>
      <ul className="summary-keywords">
        {summary.Keywords.map((keyword) => (
          <li key={keyword}>{keyword}</li>
        ))}
      </ul>

      <h3 className="summary-subtitle">Main Points</h3>
      <ol className="summary-main-points">
        {summary.MainPoints.map((point, i) => (
          <li key={i}>{point}</li>
        ))}
      </ol>

      <p className="summary-text">{summary.Summary}</p>
    </div>
  );
}
