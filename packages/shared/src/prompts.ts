import type {
  SegmentGranularity,
  SegmentationProfile,
} from "./segmentation-config";

export type { SegmentGranularity, SegmentationProfile };

export interface SegmentationPromptOptions {
  profile?: SegmentationProfile;
  granularity?: SegmentGranularity;
  transcriptHint?: string;
}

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

const INSTRUCTIONAL_BOUNDARY_HEURISTICS = `## When to start a new segment
Start a new segment when any of these occur:
- A new tool is picked up or used (jack, wrench, hub-cap tool).
- The primary object of focus changes (trunk → wheel → spare).
- The narrator signals a new step ("next", "now", "before you", "the next step").
- A safety or setup check is performed before physical work.
- The camera location or shot clearly changes for a new sub-task.`;

const INSTRUCTIONAL_TIMESTAMP_RULES = `## Timestamp rules
- Use "M:SS-M:SS" or "MM:SS-MM:SS" (e.g. "0:00-0:15", "1:05-1:22").
- First segment starts at 0:00; last segment ends at the video end.
- Perfect Contiguity: The starting second of a segment must match the exact ending second of the previous segment. Ensure there are absolutely no gaps, no overlaps, and no mid-sentence cuts.`;

const TITLE_DISCIPLINE = `## Specific Title Discipline
- Every Title must start with a short, imperative, active verb (e.g. "Locate", "Perform", "Loosen", "Secure", "Review").
- Banned generic placeholders: "Introduction", "Important Tip", "Useful Advice", "Next Steps", or any similar filler.
- Use semantic titles that preview the actual value of the segment (e.g. "Review Maintenance Tips", not "Important Tip").`;

const FIELD_GUIDANCE = `## Field guidance
- Description: one segment = one primary action; state what is seen and what the instructor does (not a list of unrelated tips).`;

const INSTRUCTIONAL_SELF_CHECK = `## Before you respond, verify
- Every Title starts with an imperative verb and uses no banned generic placeholder.
- No segment crosses a Phase 1-6 structural guardrail.
- Timestamps are perfectly contiguous: no gaps, no overlaps, no mid-sentence cuts.
- No segment is under 10 seconds unless a Phase 1-6 guardrail requires the split; rapid sub-actions are merged into one milestone where allowed.
- Output is ONLY valid JSON matching the schema (no markdown, no commentary).
If any check fails, fix it before returning JSON.`;

const HTM_BOUNDARY_HEURISTICS = `## When to start a new segment
Start a new segment when any of these occur:
- The narrator completes a full spoken sentence (. ! ?).
- A noticeable pause or topic shift in the narration (roughly 2+ seconds).
- The instructor uses a transition ("next", "now", "then", "so", "first") that begins a new alignable sentence.`;

const HTM_SPLITTING_RULES = `## HTM-Align splitting (alignable sentences)
- Each segment = ONE alignable spoken sentence (~5–15 seconds typical; match HTM-Align ground-truth granularity).
- Each line in the Transcription hint below must become exactly ONE segment when provided.
- Merge comma-separated clauses into the same segment when they belong to one spoken sentence.
- GAPS ARE ALLOWED: do not label silence, music, or non-narrated footage.
- The first segment does NOT need to start at 0:00; the last does NOT need to reach the video end.
- Segments must not overlap each other.
- Align segment boundaries to when speech begins and ends.`;

const HTM_TIMESTAMP_RULES = `## Timestamp rules
- Use "M:SS-M:SS" or "MM:SS-MM:SS" (e.g. "0:15-0:28", "1:05-1:18").
- Fit each segment to the full alignable sentence span; gaps between segments are expected.
- Do not overlap segments.`;

const HTM_TITLE_DISCIPLINE = `## Title discipline
- Paraphrase the spoken content in under 8 words (e.g. "Add garlic", "Heat olive oil").
- Use an active verb when possible. Avoid generic chapter titles like "Introduction".`;

const HTM_FIELD_GUIDANCE = `## Field guidance
- Description: one sentence summarizing the alignable spoken sentence and visible action.
- One segment = one HTM-Align alignable sentence, not a micro-phrase or procedural chapter.`;

const HTM_SELF_CHECK = `## Before you respond, verify
- One transcription line → one segment (when hint is provided).
- Most segments are ~5–15 seconds; merge clauses that belong to one spoken sentence.
- Gaps between segments are OK; segments do not overlap.
- Output is ONLY valid JSON matching the schema (no markdown, no commentary).
If any check fails, fix it before returning JSON.`;

function instructionalGranularityBlock(granularity: SegmentGranularity): string {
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

const INSTRUCTIONAL_FEW_SHOT = `## Example (instructional splits for a tire-change clip)
{
  "segments": [
    {"Title": "Introduce flat tire problem", "Timestamps": "0:00-0:12", "Description": "Presenter explains inconvenience of a flat and that self-service saves time."},
    {"Title": "Locate spare and tools", "Timestamps": "0:12-0:28", "Description": "Opens trunk and shows spare wheel, jack, and lug wrench under the floor."},
    {"Title": "Loosen lug nuts on ground", "Timestamps": "0:28-0:40", "Description": "Loosens wheel nuts slightly while tire is still on the ground."},
    {"Title": "Jack car at jacking point", "Timestamps": "0:40-0:52", "Description": "Positions jack at frame point and raises car until flat tire clears the road."}
  ]
}`;

const HTM_FEW_SHOT = `## Example (HTM-Align style — gaps OK, alignable sentences)
{
  "segments": [
    {"Title": "Heat achiote oil", "Timestamps": "0:15-0:24", "Description": "Instructor heats achiote oil in the pan."},
    {"Title": "Add and stir garlic", "Timestamps": "0:28-0:38", "Description": "Adds garlic and stirs as it cooks in the oil."},
    {"Title": "Add chopped onion", "Timestamps": "0:38-0:48", "Description": "Adds a whole onion chopped into pieces."},
    {"Title": "Add cumin", "Timestamps": "0:48-1:00", "Description": "Adds about two teaspoons of cumin."}
  ]
}`;

function transcriptBlock(transcriptHint: string | undefined): string {
  if (!transcriptHint?.trim()) {
    return "";
  }
  return `## Transcription hint (one line = one segment; use these times)
${transcriptHint.trim()}`;
}

function instructionalPromptSections(granularity: SegmentGranularity): string[] {
  return [
    instructionalGranularityBlock(granularity),
    STRUCTURAL_GUARDRAILS,
    MICRO_SEGMENTATION_PREVENTION,
    INSTRUCTIONAL_BOUNDARY_HEURISTICS,
    INSTRUCTIONAL_TIMESTAMP_RULES,
    TITLE_DISCIPLINE,
    FIELD_GUIDANCE,
    INSTRUCTIONAL_FEW_SHOT,
    INSTRUCTIONAL_SELF_CHECK,
  ];
}

function htmAlignPromptSections(transcriptHint?: string): string[] {
  return [
    `## Profile: htm-align
- Optimize for HTM-Align benchmark scoring (alignable spoken sentences).
- Match alignable-sentence granularity (~5–15 seconds), not micro-phrases or full-video chapters.`,
    HTM_SPLITTING_RULES,
    HTM_BOUNDARY_HEURISTICS,
    transcriptBlock(transcriptHint),
    HTM_TIMESTAMP_RULES,
    HTM_TITLE_DISCIPLINE,
    HTM_FIELD_GUIDANCE,
    HTM_FEW_SHOT,
    HTM_SELF_CHECK,
  ].filter(Boolean);
}

function resolveOptions(
  options?: SegmentationPromptOptions | SegmentGranularity
): Required<Pick<SegmentationPromptOptions, "profile" | "granularity">> &
  Pick<SegmentationPromptOptions, "transcriptHint"> {
  if (typeof options === "string") {
    return {
      profile: "instructional",
      granularity: options,
    };
  }
  return {
    profile: options?.profile ?? "instructional",
    granularity: options?.granularity ?? "balanced",
    transcriptHint: options?.transcriptHint,
  };
}

export function segmentationPrompt(
  videoName: string,
  options?: SegmentationPromptOptions | SegmentGranularity
): string {
  const { profile, granularity, transcriptHint } = resolveOptions(options);
  const sections =
    profile === "htm-align"
      ? htmAlignPromptSections(transcriptHint)
      : instructionalPromptSections(granularity);

  const taskIntro =
    profile === "htm-align"
      ? `Segment the video "${videoName}" into alignable spoken sentences for step-localization evaluation.`
      : `Segment the instructional video "${videoName}" into follow-along steps a learner can navigate.`;

  return `You are an expert at decomposing instructional and how-to videos.

## Task
${taskIntro}
Return ONLY a JSON object (no markdown, no commentary) with a "segments" array.

${sections.join("\n\n")}`;
}

export function htmAlignLabelingPrompt(
  videoName: string,
  anchoredSegments: Array<{
    Timestamps: string;
    Transcription?: string;
    Description: string;
  }>
): string {
  const segmentLines = anchoredSegments
    .map((segment, index) => {
      const spoken =
        segment.Transcription?.trim() || segment.Description.trim();
      return `${index + 1}. ${segment.Timestamps} — "${spoken}"`;
    })
    .join("\n");

  return `You are labeling pre-segmented alignable sentences for HTM-Align step-localization evaluation.

## Task
Watch the video "${videoName}" and write a Title and Description for each segment below.
Timestamps are FIXED from Whisper speech alignment — do NOT change, add, remove, or reorder segments.
Each segment is one alignable spoken sentence (~5–15 seconds typical).

## Segments (${anchoredSegments.length} total)
${segmentLines}

## Title rules
- Paraphrase the spoken sentence in under 8 words (e.g. "Add garlic", "Heat olive oil").
- Use an active verb when possible. Avoid generic titles like "Introduction".

## Description rules
- One sentence summarizing the alignable spoken sentence and visible action in that time range.

## Output
Return ONLY valid JSON with a "segments" array of exactly ${anchoredSegments.length} objects.
Each object must have "Title" and "Description" only (no Timestamps field).`;
}

export function htmAlignPhraseGroupingPrompt(
  videoName: string,
  phrases: Array<{ index: number; timestamps: string; text: string }>
): string {
  const phraseLines = phrases
    .map(
      (phrase) =>
        `${phrase.index}. [${phrase.timestamps}] "${phrase.text.trim()}"`
    )
    .join("\n");

  return `You are grouping Whisper speech phrases into HTM-Align alignable sentences for "${videoName}".

## Task
Watch the transcript and partition the numbered phrases below into alignable spoken sentences.
Each group should match one HTM-Align ground-truth step: a single procedural utterance (~5–15 seconds typical).

## Rules
- Every phrase index from 0 to ${phrases.length - 1} must appear in exactly one group.
- Groups must list contiguous ascending indices (e.g. [2,3,4], not [2,4]).
- Merge consecutive phrases that belong to one spoken sentence or single instructional step.
- Start a new group on clear topic/action changes, long pauses, or new step transitions.
- Do NOT group phrases separated by non-narrated gaps or unrelated actions.

## Phrases (${phrases.length} total)
${phraseLines}

## Output
Return ONLY valid JSON: { "groups": [[0,1],[2],...] }`;
}

export function htmAlignVisionOnlyPrompt(videoName: string): string {
  return `You are segmenting the instructional video "${videoName}" into procedural steps using ONLY visual information.

## Task
Watch the video carefully and identify distinct instructional steps based on what you SEE happening — actions, tool changes, object changes, scene transitions. You have NO transcript or audio information.

## Rules
- Each segment should be one meaningful instructional step (~5–30 seconds typical).
- Identify step boundaries from visible action changes: new tool picked up, new object of focus, new body motion, scene cut.
- Use "M:SS-M:SS" format for timestamps (e.g. "0:12-0:45").
- Segments may have gaps between them (not every moment needs to be a step).
- No overlap between segments.
- Title: short imperative phrase describing the visible action (under 8 words).
- Description: one sentence describing what is visually happening.

## Output
Return ONLY valid JSON: { "segments": [{"Title": "...", "Timestamps": "M:SS-M:SS", "Description": "..."}, ...] }`;
}

export function htmAlignVisionTextPrompt(
  videoName: string,
  transcriptText: string
): string {
  return `You are segmenting the instructional video "${videoName}" into procedural steps using video and transcript text (but NO timing information).

## Task
Watch the video and use the transcript below to identify distinct instructional steps. You must determine WHEN each step occurs by matching the spoken content to what you see in the video.

## Transcript (words only — no timestamps available)
${transcriptText}

## Rules
- Each segment should be one meaningful instructional step (~5–30 seconds typical).
- Determine timestamps by watching when visible actions match the spoken content.
- Use "M:SS-M:SS" format for timestamps (e.g. "0:12-0:45").
- Segments may have gaps between them.
- No overlap between segments.
- Title: short imperative phrase describing the step (under 8 words).
- Description: one sentence summarizing spoken content + visible action.

## Output
Return ONLY valid JSON: { "segments": [{"Title": "...", "Timestamps": "M:SS-M:SS", "Description": "..."}, ...] }`;
}

export function htmAlignBoundaryRefinementPrompt(
  videoName: string,
  segments: Array<{ Title: string; Timestamps: string; Description?: string }>
): string {
  const segmentLines = segments
    .map((seg, i) => `${i + 1}. [${seg.Timestamps}] "${seg.Title}"`)
    .join("\n");

  return `You are refining segment boundary timestamps for the instructional video "${videoName}".

## Task
Watch the video and compare each segment's current timestamps to where the physical action ACTUALLY begins and ends visually. Adjust start and end times to better align with visible action transitions.

## Current Segments (${segments.length} total)
${segmentLines}

## Rules
- Adjust each segment's start/end by up to ±3 seconds to match where the action visually begins/ends.
- Do NOT add, remove, or reorder segments. Return exactly ${segments.length} segments.
- Keep the same Titles — only change Timestamps.
- Use "M:SS-M:SS" format.
- A segment should START when the action becomes visible (hand reaches for tool, body moves to position).
- A segment should END when the action visually completes (tool is put down, object is in final position).

## Output
Return ONLY valid JSON: { "segments": [{"Title": "...", "Timestamps": "M:SS-M:SS"}, ...] }
Return exactly ${segments.length} objects in the same order.`;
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
