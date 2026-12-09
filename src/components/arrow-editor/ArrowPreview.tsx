"use client";

import { useEffect, useRef, useState } from "react";
import type { ArrowStyle } from "@/lib/arrow-style";
import styles from "@/app/arrow-editor/editor.module.css";
import type { ArrowView, createArrowViewer } from "./arrow-viewer";

const views = [
  { id: "full", label: "Panah utuh" },
  { id: "tail", label: "Ekor" },
  { id: "point", label: "Ujung" },
] as const;

export function ArrowPreview({ style }: { style: ArrowStyle }) {
  const container = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof createArrowViewer> | null>(null);
  const latestStyle = useRef(style);
  const [view, setView] = useState<ArrowView>("full");
  const [status, setStatus] = useState("Memuat model panah…");

  useEffect(() => {
    latestStyle.current = style;
    viewer.current?.setStyle(style);
  }, [style]);

  useEffect(() => {
    let disposed = false;
    const failed = () => {
      if (!disposed) setStatus("Pratinjau 3D tidak tersedia. Kamu tetap bisa mengedit dan menyimpan gaya.");
    };
    const ready = () => {
      if (!disposed) setStatus("");
    };

    import("./arrow-viewer").then(({ createArrowViewer }) => {
      if (disposed || !container.current) return;

      viewer.current = createArrowViewer(container.current, latestStyle.current, failed, ready);
      ready();
    }).catch(failed);

    return () => {
      disposed = true;
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);

  return (
    <section className={styles.viewer} aria-label="Pratinjau panah">
      <div className={styles.previewStage}>
        <div className={styles.canvas} ref={container} />
        {status && <p className={styles.previewStatus} role="status">{status}</p>}
      </div>

      <div className={styles.viewerControls}>
        <div className={styles.viewOptions} role="group" aria-label="Bagian panah">
          {views.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              disabled={Boolean(status)}
              onClick={() => {
                viewer.current?.show(id);
                setView(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.rotation} role="group" aria-label="Putar model">
          <button
            type="button"
            aria-label="Putar panah ke kiri"
            disabled={Boolean(status)}
            onClick={() => viewer.current?.rotate(-1)}
          >Kiri</button>
          <button
            type="button"
            aria-label="Putar panah ke kanan"
            disabled={Boolean(status)}
            onClick={() => viewer.current?.rotate(1)}
          >Kanan</button>
        </div>
      </div>
    </section>
  );
}
