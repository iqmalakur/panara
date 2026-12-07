"use client";

import { useEffect, useState, type ReactNode } from "react";
import { db, type Practice } from "@/lib/db";
import type { NoteSections } from "@/lib/notes";
import { LoadingScreen } from "./LoadingScreen";
import { StatusCard } from "./StatusCard";

interface StoredPracticeProps {
  id: string;
  back: ReactNode;
  children: (
    practice: Practice,
    saveNote: (edits: NoteSections, endIndex?: number) => Promise<void>,
  ) => ReactNode;
}

export function StoredPractice({ id, back, children }: StoredPracticeProps) {
  const practiceId = Number(id);
  const isValidId = /^\d+$/.test(id) && Number.isSafeInteger(practiceId) && practiceId > 0;
  const [practice, setPractice] = useState<Practice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isValidId) return;
    let cancelled = false;

    const loadPractice = async () => {
      try {
        const data = await db.getPractice(practiceId);
        if (!cancelled) setPractice(data ?? null);
      } catch (error) {
        console.error("Gagal memuat detail riwayat latihan:", error);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadPractice();
    return () => {
      cancelled = true;
    };
  }, [isValidId, practiceId]);

  const failure = !isValidId
    ? { title: "ID Riwayat Tidak Valid", description: "ID riwayat harus berupa bilangan bulat positif yang valid." }
    : error
      ? {
        title: "Gagal Memuat Riwayat",
        description: "Penyimpanan browser tidak dapat dibaca. Silakan coba buka kembali riwayat latihan.",
      }
      : !loading && !practice
        ? {
          title: "Riwayat Tidak Ditemukan",
          description: "Riwayat ini tidak tersedia di browser ini atau sudah dihapus.",
        }
        : null;

  if (failure) {
    return (
      <StatusCard title={failure.title} description={failure.description}>
        {back}
      </StatusCard>
    );
  }

  if (loading || !practice) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-8 sm:py-10">
        {back}
        <div role="status" aria-live="polite">
          <LoadingScreen />
        </div>
      </main>
    );
  }

  const saveNote = async (edits: NoteSections, endIndex?: number) => {
    const updated = await db.updatePracticeNote(practiceId, edits, endIndex);
    setPractice((current) => current?.id === practiceId ? updated : current);
  };

  return children(practice, saveNote);
}
