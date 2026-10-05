import type { Segment, WordEntry } from "@unsupervised-segmentation/shared";
import segmentsJson from "./segments.json";
import wordsJson from "./words.json";

export const DEMO_VIDEO_SRC = "/demo/paniaram.mp4";
export const DEMO_VIDEO_ID = "-0XlcSx1lNs";
export const DEMO_TITLE = "Masala Egg Paniaram";

export const demoSegments = segmentsJson as Segment[];
export const demoWords = wordsJson as WordEntry[];
