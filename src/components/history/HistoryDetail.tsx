"use client";

import { getPracticeTitle } from "@/lib/practice-title";
import { getActiveCoachDecision } from "@/lib/history-result";
import { ArrowIcon } from "@/components/icons/ArrowIcon";
import { StoredPractice } from "@/components/StoredPractice";
import { PracticeEnds, PracticeInfo, PracticeResult } from "@/components/PracticeDetails";
import { HistorySessionTabs } from "./HistorySessionTabs";
import { PracticeDate } from "./PracticeDate";

function HistoryBackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl px-3 text-sm font-semibold
        text-primary-dark hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-4
        focus-visible:outline-primary dark:text-primary cursor-pointer"
    >
      <ArrowIcon direction="left" className="size-4 shrink-0" />
      Kembali ke Riwayat
    </button>
  );
}

export const HistoryDetail = ({ id, onBack }: { id: string; onBack: () => void }) => {
  return (
    <StoredPractice id={id} back={<HistoryBackButton onBack={onBack} />}>
      {(practice, saveNote) => (
        <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-8 sm:py-10">
          <header>
            <div className="-mx-3 mb-2">
              <HistoryBackButton onBack={onBack} />
            </div>
            <h1 className="wrap-anywhere text-3xl font-bold tracking-tight sm:text-4xl">
              {getPracticeTitle(practice)}
            </h1>
            <p className="mt-2 text-sm text-ink-muted">
              <PracticeDate date={practice.createdAt} />
            </p>
          </header>

          <PracticeResult
            practice={practice} heading="h2"
            passThreshold={practice.thresholdCorrections.at(-1)?.next}
            thresholdCorrected={practice.thresholdCorrections.length > 0}
            passedByCoach={Boolean(getActiveCoachDecision(practice))}
          />
          <PracticeInfo practice={practice} />
          <HistorySessionTabs practice={practice} onSaveNote={saveNote} />
          <PracticeEnds practice={practice} onSaveNote={saveNote} />
        </main>
      )}
    </StoredPractice>
  );
};
