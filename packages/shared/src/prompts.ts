export function segmentationPrompt(videoName: string): string {
  return `You are segmenting the instructional video "${videoName}" into logical instructional steps.

Return ONLY a JSON object (no markdown) with a "segments" array. Each segment must use exactly these keys:
- "Title" (string)
- "Timestamps" (string, format "M:SS-M:SS" or "MM:SS-MM:SS", e.g. "0:00-1:30" or "00:01-00:07")
- "Description" (string)

Example:
{
  "segments": [
    {"Title": "Introduction", "Timestamps": "0:00-0:45", "Description": "Overview of the task."},
    {"Title": "Main step", "Timestamps": "0:45-2:10", "Description": "Performing the core action."}
  ]
}`;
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
