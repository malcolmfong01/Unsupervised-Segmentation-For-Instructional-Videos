/**
 * Smoke test: HTM phrase grouping and alignable-sentence merging.
 */
import {
  applyGeminiPhraseGroups,
  buildWhisperAnchoredSegments,
  coalesceShortAlignableSentences,
  expandPhraseEndsToAlignableSpans,
  groupWordsIntoPhrases,
  mergeToAlignableSentences,
} from "../../packages/shared/src/transcription.ts";
import { validatePhraseGroups } from "../../packages/shared/src/schemas.ts";

const words = [
  { start: 0.0, end: 0.4, word: "Heat" },
  { start: 0.4, end: 0.8, word: "oil." },
  { start: 4.0, end: 4.3, word: "Add" },
  { start: 4.3, end: 4.6, word: "garlic" },
  { start: 4.6, end: 5.0, word: "now." },
];

const phrases = groupWordsIntoPhrases(words, { profile: "htm-align" });
if (phrases.length !== 2) {
  console.error("Expected 2 phrases, got", phrases.length);
  process.exit(1);
}
if (phrases[0].text !== "Heat oil.") {
  console.error("Unexpected first phrase:", phrases[0].text);
  process.exit(1);
}
if (phrases[1].start !== 4.0) {
  console.error("Expected second phrase to start at 4.0, got", phrases[1].start);
  process.exit(1);
}

const gapWords = [
  { start: 10.0, end: 10.4, word: "First" },
  { start: 10.4, end: 10.8, word: "phrase." },
  { start: 14.0, end: 14.4, word: "Second" },
  { start: 14.4, end: 14.8, word: "phrase." },
];
const gapPhrases = groupWordsIntoPhrases(gapWords, { profile: "htm-align" });
if (gapPhrases.length !== 2 || gapPhrases[1].start !== 14.0) {
  console.error("Unexpected gap phrase split:", gapPhrases);
  process.exit(1);
}

const clauseWords = [
  { start: 0.0, end: 0.4, word: "Add" },
  { start: 0.4, end: 0.8, word: "garlic," },
  { start: 0.9, end: 1.2, word: "onion," },
  { start: 1.3, end: 1.7, word: "and" },
  { start: 1.7, end: 2.1, word: "cumin." },
  { start: 5.0, end: 5.4, word: "Stir" },
  { start: 5.4, end: 5.8, word: "well." },
];
const clausePhrases = groupWordsIntoPhrases(clauseWords, { profile: "htm-align" });
if (clausePhrases.length !== 2) {
  console.error("Expected comma clause to stay in one alignable sentence, got", clausePhrases);
  process.exit(1);
}
if (!clausePhrases[0].text.includes("cumin.")) {
  console.error("Unexpected merged clause phrase:", clausePhrases[0].text);
  process.exit(1);
}

const microPhraseInputs = [
  { start: 0.0, end: 0.3, text: "Now add" },
  { start: 0.35, end: 0.7, text: "the garlic" },
  { start: 0.75, end: 1.1, text: "and stir." },
  { start: 1.5, end: 1.9, text: "Next step." },
];
const mergedSentences = mergeToAlignableSentences(microPhraseInputs);
if (mergedSentences.length !== 2) {
  console.error("Expected sentence merge to produce 2 segments, got", mergedSentences);
  process.exit(1);
}
if (!mergedSentences[0].text.includes("and stir.")) {
  console.error("Expected first alignable sentence merge:", mergedSentences[0].text);
  process.exit(1);
}

const longPhraseInputs = [
  { start: 0.0, end: 4.0, text: "First part" },
  { start: 4.1, end: 8.0, text: "second part" },
  { start: 8.1, end: 12.0, text: "third part" },
  { start: 12.1, end: 16.0, text: "fourth part" },
  { start: 16.1, end: 20.0, text: "done." },
];
const cappedMerge = mergeToAlignableSentences(longPhraseInputs);
if (cappedMerge.length < 2) {
  console.error("Expected duration cap to prevent one giant segment, got", cappedMerge);
  process.exit(1);
}

const shortSentenceInputs = [
  { start: 0.0, end: 2.0, text: "Heat oil." },
  { start: 2.2, end: 4.0, text: "Add garlic." },
  { start: 10.0, end: 12.0, text: "Stir well." },
];
const coalesced = coalesceShortAlignableSentences(shortSentenceInputs);
if (coalesced.length !== 2) {
  console.error("Expected short sentences to coalesce, got", coalesced);
  process.exit(1);
}

const spanInputs = [
  { start: 0.0, end: 2.0, text: "Now add" },
  { start: 2.0, end: 4.0, text: "the garlic" },
  { start: 4.0, end: 6.0, text: "and stir" },
  { start: 10.0, end: 12.0, text: "Next step." },
];
const expanded = expandPhraseEndsToAlignableSpans(spanInputs);
if (expanded.length !== 4) {
  console.error("Expected span expansion to keep phrase count, got", expanded);
  process.exit(1);
}
if (expanded[0].end !== 6.0 || expanded[1].end !== 6.0 || expanded[2].end !== 6.0) {
  console.error("Expected first group to share alignable end:", expanded);
  process.exit(1);
}

const geminiGrouped = applyGeminiPhraseGroups(
  [
    { start: 0, end: 3, text: "Add garlic" },
    { start: 3, end: 6, text: "and stir." },
    { start: 10, end: 12, text: "Next step." },
  ],
  validatePhraseGroups(3, [
    [0, 1],
    [2],
  ])
);
if (geminiGrouped.length < 3) {
  console.error("Expected Gemini groups to retain starts and widen ends:", geminiGrouped);
  process.exit(1);
}

const anchored = buildWhisperAnchoredSegments(phrases);
if (anchored.length !== 2 || anchored[0].Transcription !== "Heat oil.") {
  console.error("Unexpected anchored segments:", anchored);
  process.exit(1);
}

console.log("Transcription phrase smoke test passed.");
