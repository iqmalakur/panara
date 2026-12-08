"use client";

import { useEffect, useState, type ReactNode } from "react";
import { liveQuery } from "dexie";
import { db, type PracticeHistory } from "@/lib/db";
import type { NoteSections } from "@/lib/notes";
import { LoadingScreen } from "./LoadingScreen";
import { StatusCard } from "./StatusCard";

interface StoredPracticeProps {
  id: string;
  back: ReactNode;
  children: (
    practice: PracticeHistory,
    saveNote: (edits: NoteSections, endIndex?: number) => Promise<void>,
  ) => ReactNode;
}

export function StoredPractice({ id, back, children }: StoredPracticeProps) {
  const practiceId = Number(id);
  const isValidId = /^\d+$/.test(id) && Number.isSafeInteger(practiceId) && practiceId > 0;
  const [practice, setPractice] = useState<PracticeHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isValidId) return;
    const subscription = liveQuery(() => db.getPractice(practiceId)).subscribe({
      next(data) {
        setPractice(data ?? null);
        setLoading(false);
      },
      error(error) {
        console.error("Gagal memuat detail riwayat latihan:", error);
        setError(true);
        setLoading(false);
      },
    });

    return () => subscription.unsubscribe();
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
    await db.updatePracticeNote(practiceId, edits, endIndex);
  };

  return children(practice, saveNote);
}
