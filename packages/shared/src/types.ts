export interface Segment {
  Title: string;
  Timestamps: string;
  Description: string;
  Transcription?: string;
}

export interface Summary {
  Title: string;
  Duration: string;
  MainPoints: string[];
  Summary: string;
  Keywords: string[];
}

export interface WordEntry {
  word: string;
  start: number;
  end: number;
}

export interface HtmSegmentLabel {
  Title: string;
  Description: string;
}
