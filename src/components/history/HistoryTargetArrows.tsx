"use client";

import { useEffect, useRef, type RefObject } from "react";
import { PETUNG_STYLE } from "@/lib/arrow-style";
import { useArrowStyle } from "@/lib/arrow-style-storage";
import type { TargetConfig } from "@/types/target";
import type { ArrowEntry } from "@/types/target-session";
import type { HistoryArrowScene } from "./history-arrow-scene";

interface HistoryTargetArrowsProps {
  surface: RefObject<HTMLElement | null>;
  target: TargetConfig;
  ends: ArrowEntry[][];
}

export function HistoryTargetArrows({ surface, target, ends }: HistoryTargetArrowsProps) {
  const scene = useRef<HistoryArrowScene | null>(null);
  const style = useArrowStyle() ?? PETUNG_STYLE;
  const latestStyle = useRef(style);

  useEffect(() => {
    latestStyle.current = style;
    scene.current?.setStyle(style);
  }, [style]);

  useEffect(() => {
    let disposed = false;
    const root = surface.current;
    const available = (ready: boolean) => {
      if (disposed) return;
      root?.classList.toggle("arrows-ready", ready);
      if (root) root.dataset.arrowRenderer = ready ? "ready" : "unavailable";
    };
    import("./history-arrow-scene").then(({ HistoryArrowScene }) => {
      if (disposed || !root) return;
      scene.current = new HistoryArrowScene(root, target, ends, latestStyle.current, available);
    }).catch(() => available(false));

    return () => {
      disposed = true;
      scene.current?.dispose();
      scene.current = null;
      if (root) {
        root.classList.remove("arrows-ready");
        delete root.dataset.arrowRenderer;
      }
    };
  }, [surface, target, ends]);

  return null;
}
