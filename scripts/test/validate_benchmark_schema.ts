/**
 * Smoke test: validate canned demo segment JSON matches the chapter schema.
 * Run: npx tsx scripts/test/validate_benchmark_schema.ts
 */
import fs from "fs";
import path from "path";

const REPO_ROOT = path.resolve(__dirname, "../..");
const DEMO_SEGMENTS = path.join(
  REPO_ROOT,
  "apps/web/lib/demo/segments.json"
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
  const data = JSON.parse(fs.readFileSync(DEMO_SEGMENTS, "utf-8")) as Segment[];
  const errors = data.flatMap((seg, i) => validateSegment(seg, i));
  if (errors.length) {
    console.error("apps/web/lib/demo/segments.json:", errors);
    process.exit(1);
  }
  console.log(`OK: demo segments.json (${data.length} segments)`);
}

main();
