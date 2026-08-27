/** Single source of truth for which segmentation prompt the app and eval use. */
export type SegmentationProfile = "instructional" | "htm-align";

export type SegmentGranularity = "fine" | "balanced";

export const SEGMENTATION_PROFILE_ENV = "SEGMENTATION_PROFILE";

const PROFILE_ALIASES: Record<string, SegmentationProfile> = {
  instructional: "instructional",
  app: "instructional",
  demo: "instructional",
  balanced: "instructional",
  "htm-align": "htm-align",
  htm_align: "htm-align",
  htm: "htm-align",
  benchmark: "htm-align",
  eval: "htm-align",
};

/** @deprecated Use SEGMENTATION_PROFILE. Only applies when profile is instructional. */
export const SEGMENT_GRANULARITY_ENV = "SEGMENT_GRANULARITY";

export function parseSegmentationProfile(
  value: string | undefined | null,
  fallback: SegmentationProfile = "instructional"
): SegmentationProfile {
  const normalized = value?.trim().toLowerCase().replace(/_/g, "-");
  if (!normalized) {
    return fallback;
  }
  return PROFILE_ALIASES[normalized] ?? fallback;
}

export function parseSegmentGranularity(
  value: string | undefined | null,
  fallback: SegmentGranularity = "balanced"
): SegmentGranularity {
  const normalized = value?.trim().toLowerCase();
  return normalized === "fine" ? "fine" : fallback;
}

export interface SegmentationSettings {
  profile: SegmentationProfile;
  granularity: SegmentGranularity;
}

export function resolveSegmentationSettings(env: {
  segmentationProfile?: string | null;
  segmentGranularity?: string | null;
}): SegmentationSettings {
  const profile = parseSegmentationProfile(env.segmentationProfile);
  const granularity = parseSegmentGranularity(env.segmentGranularity);
  return { profile, granularity };
}
