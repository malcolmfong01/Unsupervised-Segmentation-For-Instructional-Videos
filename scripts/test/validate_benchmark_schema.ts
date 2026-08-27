/**
 * Smoke test: validate benchmark segment JSON matches expected schema.
 * Run: npx tsx scripts/test/validate_benchmark_schema.ts
 */
import fs from "fs";
import path from "path";

const REPO_ROOT = path.resolve(__dirname, "../..");
const BENCHMARK_DIR = path.join(
  REPO_ROOT,
  "reference",
  "benchmark-results"
);

interface Segment {
  Title: string;
  Timestamps: string;
  Description: string;
  Transcription?: string;
}

function validateSegment(segment: Segment, index: number): string[] {
  const errors: string[] = [];
  if (!segment.Title) errors.push(`[${index}] missing Title`);
  if (!segment.Timestamps?.match(/^\d+:\d{2}-\d+:\d{2}$/)) {
    errors.push(`[${index}] invalid Timestamps: ${segment.Timestamps}`);
  }
  if (!segment.Description) errors.push(`[${index}] missing Description`);
  return errors;
}

function main() {
  const files = fs
    .readdirSync(BENCHMARK_DIR)
    .filter((f) => f.endsWith("_segments.json"));

  let totalErrors = 0;
  for (const file of files) {
    const data = JSON.parse(
      fs.readFileSync(path.join(BENCHMARK_DIR, file), "utf-8")
    ) as Segment[];
    const errors = data.flatMap((seg, i) => validateSegment(seg, i));
    if (errors.length) {
      console.error(`${file}:`, errors);
      totalErrors += errors.length;
    } else {
      console.log(`OK: ${file} (${data.length} segments)`);
    }
  }

  if (totalErrors > 0) {
    process.exit(1);
  }
  console.log(`All ${files.length} benchmark files valid.`);
}

main();
