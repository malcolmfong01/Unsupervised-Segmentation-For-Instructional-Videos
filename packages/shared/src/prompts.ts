export type SegmentGranularity = "fine" | "balanced";

const STRUCTURAL_GUARDRAILS = `## Strict Structural Guardrails (Non-Negotiable)
These lifecycle boundaries must remain completely separate segments. Never merge across a phase boundary:
- Phase 1 — Context vs. Action: Introduction or overview must NEVER merge with locating tools, spare wheel, manual, or equipment.
- Phase 2 — Safety/Setup vs. Execution: Handbrake, firm-surface checks, and jacking-point identification must NEVER merge with physical wheel work.
- Phase 3 — The Leverage Split: Loosening lug nuts while the car is on the ground must NEVER merge with jacking the car up.
- Phase 4 — The Elevation Split: Jacking the car up must NEVER merge with removing the nuts and pulling the tire off.
- Phase 5 — Mounting vs. Securing: Installing the spare must NEVER merge with lowering the car or final cross-pattern tightening.
- Phase 6 — Execution vs. Outro: Core cleanup or hubcap reattachment must NEVER merge with general post-procedure tips or future maintenance advice.

Wrong: one segment titled "Introduction and Tool Location".
Right: separate segments for intro vs. locating spare/jack/wrench.`;

const MICRO_SEGMENTATION_PREVENTION = `## Micro-Segmentation Prevention
- NEVER create a segment shorter than 10 seconds unless a hard lifecycle split forces it.
- If consecutive actions each take less than 15 seconds (e.g. tightening nuts, lowering the car, and removing the jack), synthesize them into a single coherent instructional milestone with a unified description — provided they do not violate the Strict Structural Guardrails.`;

const BOUNDARY_HEURISTICS = `## When to start a new segment
Start a new segment when any of these occur:
- A new tool is picked up or used (jack, wrench, hub-cap tool).
- The primary object of focus changes (trunk → wheel → spare).
- The narrator signals a new step ("next", "now", "before you", "the next step").
- A safety or setup check is performed before physical work.
- The camera location or shot clearly changes for a new sub-task.`;

const TIMESTAMP_RULES = `## Timestamp rules
- Use "M:SS-M:SS" or "MM:SS-MM:SS" (e.g. "0:00-0:15", "1:05-1:22").
- First segment starts at 0:00; last segment ends at the video end.
- Perfect Contiguity: The starting second of a segment must match the exact ending second of the previous segment. Ensure there are absolutely no gaps, no overlaps, and no mid-sentence cuts.`;

const TITLE_DISCIPLINE = `## Specific Title Discipline
- Every Title must start with a short, imperative, active verb (e.g. "Locate", "Perform", "Loosen", "Secure", "Review").
- Banned generic placeholders: "Introduction", "Important Tip", "Useful Advice", "Next Steps", or any similar filler.
- Use semantic titles that preview the actual value of the segment (e.g. "Review Maintenance Tips", not "Important Tip").`;

const FIELD_GUIDANCE = `## Field guidance
- Title: short imperative phrase (e.g. "Loosen lug nuts on ground", "Locate spare and jack").
- Description: one segment = one primary action; state what is seen and what the instructor does (not a list of unrelated tips).`;

const SELF_CHECK = `## Before you respond, verify
- Every Title starts with an imperative verb and uses no banned generic placeholder.
- No segment crosses a Phase 1-6 structural guardrail.
- Timestamps are perfectly contiguous: no gaps, no overlaps, no mid-sentence cuts.
- No segment is under 10 seconds unless a Phase 1-6 guardrail requires the split; rapid sub-actions are merged into one milestone where allowed.
- Output is ONLY valid JSON matching the schema (no markdown, no commentary).
If any check fails, fix it before returning JSON.`;

function granularityBlock(granularity: SegmentGranularity): string {
  if (granularity === "fine") {
    return `## Granularity: fine
- One physical action per segment (single verb-led step a learner would pause for).
- The Name-ability Test: If you cannot title a segment using an action-oriented verb or a highly descriptive noun phrase under 5 words, the segment is too broad or poorly defined. Split it.
- Aim for segments to naturally fall between 15 seconds and 45 seconds.
- Split locating tools into separate segments if the video shows trunk access vs. identifying jack/wrench separately.`;
  }
  return `## Granularity: balanced
- Each segment = one primary procedural action (not a whole chapter).
- The Name-ability Test: If you cannot title a segment using an action-oriented verb or a highly descriptive noun phrase under 5 words, the segment is too broad or poorly defined. Split it.
- Aim for segments to naturally fall between 15 seconds and 45 seconds.
- Phases are OK only when they share one action; never merge items from the Strict Structural Guardrails above.`;
}

const FEW_SHOT_EXAMPLE = `## Example (correct splits for a tire-change clip — illustrative timestamps)
{
  "segments": [
    {"Title": "Introduce flat tire problem", "Timestamps": "0:00-0:12", "Description": "Presenter explains inconvenience of a flat and that self-service saves time."},
    {"Title": "Locate spare and tools", "Timestamps": "0:12-0:28", "Description": "Opens trunk and shows spare wheel, jack, and lug wrench under the floor."},
    {"Title": "Loosen lug nuts on ground", "Timestamps": "0:28-0:40", "Description": "Loosens wheel nuts slightly while tire is still on the ground."},
    {"Title": "Jack car at jacking point", "Timestamps": "0:40-0:52", "Description": "Positions jack at frame point and raises car until flat tire clears the road."}
  ]
}`;

export function segmentationPrompt(
  videoName: string,
  granularity: SegmentGranularity = "balanced"
): string {
  return `You are an expert at decomposing instructional and how-to videos into follow-along steps a learner can navigate.

## Task
Segment the instructional video "${videoName}".
Return ONLY a JSON object (no markdown, no commentary) with a "segments" array.

Each segment must use exactly these keys:
- "Title" (string)
- "Timestamps" (string)
- "Description" (string)

${STRUCTURAL_GUARDRAILS}

${granularityBlock(granularity)}

${MICRO_SEGMENTATION_PREVENTION}

${BOUNDARY_HEURISTICS}

${TIMESTAMP_RULES}

${TITLE_DISCIPLINE}

${FIELD_GUIDANCE}

${FEW_SHOT_EXAMPLE}

${SELF_CHECK}`;
}

export function summaryPrompt(videoName: string): string {
  return `Create a comprehensive summary of the video "${videoName}".

Return ONLY a JSON object (no markdown) with exactly these keys:
- "Title" (string)
- "Duration" (string, e.g. "3:20")
- "MainPoints" (array of strings)
- "Summary" (string paragraph)
- "Keywords" (array of strings)`;
}
