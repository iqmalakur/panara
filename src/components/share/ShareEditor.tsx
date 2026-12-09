"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { PracticeDate } from "@/components/history/PracticeDate";
import type { Practice } from "@/lib/db";
import { getPracticeTitle } from "@/lib/practice-title";
import { calculateScore, getTotalArrows } from "@/lib/score";
import { insideBox } from "@/lib/target-geometry";
import { useArrowModelsEnabled } from "@/lib/arrow-display-settings";
import type { ArrowStyle } from "@/lib/arrow-style";
import { useArrowStyle } from "@/lib/arrow-style-storage";
import type { ArrowEntry } from "@/types/target-session";
import { renderPosterArrows } from "./poster-arrow-layer";
import {
  createPosterPhotoLayer, DEFAULT_PHOTO_OPACITY, drawPracticePoster, getPosterBoardSize,
} from "./practice-poster";
import styles from "./ShareEditor.module.css";

type Photo = { layer: HTMLCanvasElement; name: string };
type PhotoStatus = "ready" | "loading" | "error";

async function decodePhoto(file: File): Promise<HTMLImageElement> {
  const image = new Image();
  const url = URL.createObjectURL(file);

  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function usePosterPhoto() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [opacity, setOpacity] = useState(DEFAULT_PHOTO_OPACITY);
  const [status, setStatus] = useState<PhotoStatus>("ready");
  const selection = useRef(0);

  useEffect(() => () => {
    selection.current += 1;
  }, []);

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    const currentSelection = ++selection.current;
    setStatus("loading");

    try {
      const image = await decodePhoto(file);
      if (currentSelection !== selection.current) return;

      setPhoto({ layer: createPosterPhotoLayer(image), name: file.name });
      setStatus("ready");
    } catch {
      if (currentSelection === selection.current) setStatus("error");
    }
  }

  function resetPhoto() {
    selection.current += 1;
    setPhoto(null);
    setOpacity(DEFAULT_PHOTO_OPACITY);
    setStatus("ready");
  }

  return { photo, opacity, setOpacity, status, selectPhoto, resetPhoto };
}

function useArrowLayer(practice: Practice, entries: ArrowEntry[], style: ArrowStyle | undefined, enabled: boolean) {
  const [layer, setLayer] = useState<{
    practice: Practice; style: ArrowStyle; canvas: HTMLCanvasElement | null;
  }>();
  const arrowLayer = layer?.practice === practice && layer.style === style ? layer.canvas : undefined;

  useEffect(() => {
    const target = practice.targetSnapshot;
    if (!enabled || arrowLayer !== undefined || !target || !style || entries.length === 0) return;

    const frame = requestAnimationFrame(() => {
      try {
        const { width, height } = getPosterBoardSize(target);
        const canvas = renderPosterArrows(target, entries, width, height, style);
        setLayer({ practice, style, canvas });
      } catch {
        setLayer({ practice, style, canvas: null });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [practice, entries, enabled, style, arrowLayer]);

  return arrowLayer;
}

function usePosterCanvas(
  practice: Practice,
  title: string,
  photo: HTMLCanvasElement | undefined,
  opacity: number,
  arrowLayer?: HTMLCanvasElement | null,
) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const poster = canvas.current;
    if (!poster) return;

    const draw = () => drawPracticePoster(poster, practice, photo, title, arrowLayer, opacity);
    draw();

    const fontFamily = getComputedStyle(poster).getPropertyValue("--font-inter").trim();
    const font = `800 82px ${fontFamily}`;
    if (!fontFamily || document.fonts.check(font)) return;

    let active = true;
    document.fonts.load(font).then(() => {
      if (active) draw();
    }, () => {});

    return () => { active = false; };
  }, [practice, title, photo, arrowLayer, opacity]);

  return canvas;
}

function getMarkers(practice: Practice) {
  const target = practice.targetSnapshot;
  const positioned = target ? practice.ends?.flat().filter((arrow) => (
    (arrow.status === "hit" || arrow.status === "miss") && insideBox(target, arrow)
  )) ?? [] : [];
  const hits = positioned.filter((arrow) => arrow.status === "hit").length;

  return { entries: positioned, hits, misses: positioned.length - hits };
}

function PosterDescription({ id, practice, markers }: {
  id: string;
  practice: Practice;
  markers: ReturnType<typeof getMarkers>;
}) {
  const { totalScore, maxScore } = calculateScore(practice);
  const totalArrows = getTotalArrows(practice);
  const target = practice.targetSnapshot;
  const { hits, misses } = markers;
  const positioned = hits + misses;

  return (
    <p id={id} className="sr-only">
      <PracticeDate date={practice.createdAt} />. Skor {totalScore} dari {maxScore}.
      {practice.distance === undefined ? " Jarak tidak tercatat." : ` Jarak ${practice.distance} m.`}
      {` ${practice.endCount} rambahan, ${totalArrows} panah.`}
      {target ? ` Target ${target.name}.` : " Ilustrasi target."}
      {positioned > 0
        ? ` ${positioned} dari ${totalArrows} posisi tercatat, ${hits} mengenai sasaran dan ${misses} meleset.`
        : " Posisi panah tidak tersedia."}
    </p>
  );
}

function BackgroundControls({
  photo, opacity, setOpacity, status, selectPhoto, resetPhoto,
}: ReturnType<typeof usePosterPhoto>) {
  const hintId = useId();

  return (
    <div className={styles.background}>
      <h2>Latar belakang</h2>
      <p id={hintId} className={styles.hint}>
        Foto pilihanmu hanya digunakan di halaman ini.
      </p>

      <label className={styles.upload}>
        Unggah foto
        <input
          type="file"
          accept="image/*"
          aria-describedby={hintId}
          onChange={selectPhoto}
        />
      </label>
      <p className={styles.photoName} role="status">
        {status === "loading" ? "Memuat foto…" : photo?.name ?? "Latar bawaan"}
      </p>
      {status === "error" && (
        <p className={styles.error} role="alert">
          Foto tidak dapat dibuka. Coba pilih foto lain.
        </p>
      )}

      {photo && (
        <label className={styles.opacityField}>
          <span>Kejelasan foto</span>
          <span aria-hidden="true">{opacity}%</span>
          <input
            type="range"
            min="0"
            max="100"
            value={opacity}
            aria-valuetext={`${opacity}%`}
            onChange={(event) => setOpacity(event.target.valueAsNumber)}
          />
        </label>
      )}

      <button
        type="button"
        className={styles.reset}
        onClick={resetPhoto}
        disabled={!photo && status === "ready"}
      >
        Gunakan latar bawaan
      </button>
    </div>
  );
}

export function ShareEditor({ practice }: { practice: Practice }) {
  const descriptionId = useId();
  const markerStatusId = useId();
  const originalTitle = getPracticeTitle(practice);
  const [title, setTitle] = useState(originalTitle);
  const [posterDots, setPosterDots] = useState<boolean>();
  const arrowModelsEnabled = useArrowModelsEnabled();
  const arrowStyle = useArrowStyle();
  const preferenceLoaded = arrowModelsEnabled !== undefined;
  const useDots = posterDots ?? (arrowModelsEnabled === false);
  const [saving, setSaving] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const background = usePosterPhoto();
  const markers = useMemo(() => getMarkers(practice), [practice]);
  const hasPositions = markers.entries.length > 0;
  const arrowLayer = useArrowLayer(practice, markers.entries, arrowStyle, preferenceLoaded && !useDots);
  const arrowLoading = hasPositions && !useDots && arrowLayer === undefined;
  const effectiveTitle = title.trim() || originalTitle;
  const canvas = usePosterCanvas(
    practice, effectiveTitle, background.photo?.layer, background.opacity, useDots ? null : arrowLayer,
  );

  const markerStatus = !hasPositions ? "Posisi panah tidak tersedia."
    : arrowLoading ? "Memuat model panah…"
      : !useDots && arrowLayer === null ? "Model panah tidak dapat dimuat. Titik digunakan sebagai penanda."
        : "";

  async function downloadPoster() {
    const poster = canvas.current;
    if (!poster) return;

    setSaving(true);
    setDownloadError(false);

    try {
      const png = await new Promise<Blob | null>((resolve) => poster.toBlob(resolve, "image/png"));
      if (!png) throw new Error("Canvas did not produce a PNG");

      const link = document.createElement("a");
      link.href = URL.createObjectURL(png);
      link.download = "panara-hasil-latihan.png";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      setDownloadError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.editor}>
      <h1 className={styles.heading}>Bagikan Hasil</h1>

      <div className={styles.layout}>
        <figure className={styles.preview}>
          <figcaption className={styles.caption}>
            <span>Pratinjau poster</span>
            <span className={styles.format}>9:16</span>
          </figcaption>
          <div className={styles.stage}>
            <canvas
              ref={canvas}
              width={1080}
              height={1920}
              role="img"
              aria-label={`Poster ${effectiveTitle}`}
              aria-describedby={descriptionId}
            />
            <PosterDescription id={descriptionId} practice={practice} markers={markers} />
          </div>
        </figure>

        <section className={styles.controls} aria-label="Pengaturan poster">
          <div className={styles.options}>
            <label className={styles.titleField}>
              Judul poster
              <input
                type="text"
                value={title}
                placeholder={originalTitle}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>

            <label className={styles.markerField}>
              <input
                type="checkbox"
                checked={useDots}
                disabled={!hasPositions || !preferenceLoaded}
                aria-describedby={markerStatusId}
                onChange={(event) => setPosterDots(event.target.checked)}
              />
              Gunakan titik
            </label>
            <p id={markerStatusId} className={styles.markerStatus} role="status">
              {markerStatus}
            </p>
          </div>

          <BackgroundControls {...background} />

          <div className={styles.export}>
            <p className={styles.format}>PNG · 1080 × 1920 piksel</p>
            <button
              type="button"
              className={styles.download}
              onClick={downloadPoster}
              disabled={saving || background.status === "loading" || arrowLoading}
              aria-busy={saving}
            >
              {saving ? "Menyiapkan PNG…" : "Unduh PNG"}
            </button>
            {downloadError && (
              <p className={styles.error} role="alert">
                PNG gagal dibuat. Coba unduh lagi.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
