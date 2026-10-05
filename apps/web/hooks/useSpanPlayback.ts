"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export function useSpanPlayback(
  videoRef: RefObject<HTMLVideoElement | null>
) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [spanPlaying, setSpanPlaying] = useState(false);
  const endRef = useRef<number | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return undefined;

    const onTime = () => {
      setCurrentTime(el.currentTime);
      const end = endRef.current;
      if (end != null && el.currentTime >= end) {
        el.pause();
        el.currentTime = end;
        endRef.current = null;
        setSpanPlaying(false);
      }
    };

    const onPause = () => {
      if (endRef.current == null) {
        setSpanPlaying(false);
      }
    };

    el.addEventListener("timeupdate", onTime);
    el.addEventListener("pause", onPause);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("pause", onPause);
    };
  }, [videoRef]);

  const playSpan = useCallback(
    (index: number, start: number, end: number) => {
      const el = videoRef.current;
      if (!el) return;
      setSelectedIndex(index);
      endRef.current = end;
      setSpanPlaying(true);
      el.currentTime = start;
      void el.play();
    },
    [videoRef]
  );

  return { playSpan, selectedIndex, currentTime, spanPlaying };
}
