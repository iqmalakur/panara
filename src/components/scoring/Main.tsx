"use client";

import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/Alert";
import { LoadingScreen } from "@/components/LoadingScreen";
import { NoteEditor } from "@/components/NoteEditor";
import { getEndNote, getPracticeNote } from "@/lib/notes";
import { PracticeEnds, PracticeNote, PracticeResult } from "@/components/PracticeDetails";
import { useScoringNavigationGuard } from "@/components/layout/ScoringNavigation";
import { completeEnd, entryScore, finishEndCount, firstIncompleteEnd } from "@/lib/target-session";
import { Setup } from "./Setup";
import { End } from "./End";
import arrowPlaceholder from "./petung-arrow-placeholder.png";
import { useScoringBack } from "./useScoringBack";
import { useScoringSession } from "./useScoringSession";

type Scoring = ReturnType<typeof useScoringSession>;

function confirmPracticeCancellation(scoring: Scoring, afterCancel?: () => void) {
  const mode = scoring.session?.mode === "practice" ? "Latihan" : "Skoring";
  scoring.setDialog({
    title: "Batalkan latihan?", type: "danger",
    message: afterCancel
      ? `${mode} sedang berjalan. Jika latihan dibatalkan, semua skor dan catatan sesi ini akan dihapus.`
      : "Semua skor dan catatan pada sesi latihan ini akan dihapus.",
    confirmText: "Ya, batalkan", cancelText: "Batal",
    failureMessage: "Gagal menghapus draf. Skor tetap tersedia di halaman ini. Silakan coba lagi.",
    onConfirm: () => {
      if (!scoring.discard()) throw new Error("Could not discard the scoring draft.");
      scoring.restart();
      afterCancel?.();
    },
  });
}

function SessionScreen({
  scoring,
  aiming,
  setAiming,
  onBack,
}: {
  scoring: Scoring;
  aiming: boolean;
  setAiming: (busy: boolean) => void;
  onBack: () => void;
}) {
  const { session, updateEnd, setDialog } = scoring;
  if (!session) return null;

  const isPractice = session.mode === "practice";
  const entries = session.ends[session.currentEnd - 1];
  const incomplete = firstIncompleteEnd(session.ends);
  const canAdvance = !incomplete || incomplete > session.currentEnd;
  const canFinish = !incomplete || incomplete > finishEndCount(session);
  const finalScoringEnd = !isPractice && session.currentEnd === session.endCount;
  const recorded = session.ends.flat().filter((entry) => entry.status !== "empty");
  const subtotal = entries.reduce((sum, entry) => sum + entryScore(entry), 0);
  const totalScore = recorded.reduce((sum, entry) => sum + entryScore(entry), 0);

  return (
    <form
      className="scoring-session"
      onSubmit={(event) => {
        event.preventDefault();
        if ((isPractice || finalScoringEnd) && !aiming && !scoring.pending
          && !scoring.dialog && !event.currentTarget.querySelector("dialog[open]")) {
          scoring.requestFinish();
        }
      }}
    >
      <header className="session-heading">
        <div className="flex items-center justify-between gap-3">
          <div className="grid min-w-0 gap-[5px]">
            <p className="session-context">Latihan · {session.distance} m</p>
            <h1>Rambahan {session.currentEnd}{!isPractice && ` dari ${session.endCount}`}</h1>
          </div>
          <NoteEditor
            endNumber={session.currentEnd}
            note={getEndNote(session, session.currentEnd - 1)}
            disabled={aiming || scoring.pending || Boolean(scoring.dialog)}
            onChange={scoring.updateEndNote}
          >
            <StorageMessages scoring={scoring} />
          </NoteEditor>
        </div>
        {!isPractice && (
          <progress
            aria-label="Rambahan lengkap"
            value={session.ends.filter(completeEnd).length}
            max={session.endCount}
          />
        )}
      </header>
      <fieldset disabled={scoring.pending}>
        <dl className="session-summary">
          <div>
            <dt>Panah tercatat</dt>
            <dd data-testid="recorded-arrows">{recorded.length.toLocaleString("id-ID")}</dd>
          </div>
          <div>
            <dt>Subtotal</dt>
            <dd data-testid="end-subtotal">{subtotal.toLocaleString("id-ID")}</dd>
          </div>
          <div>
            <dt>Skor total</dt>
            <dd data-testid="total-score">{totalScore.toLocaleString("id-ID")}</dd>
          </div>
        </dl>
        <End
          key={session.currentEnd}
          entries={entries} target={session.targetSnapshot} allowSlotChanges={isPractice}
          recordedEntries={recorded} inputMethod={session.inputMethod ?? "board"}
          disabled={scoring.pending || Boolean(scoring.dialog)}
          onChange={updateEnd} onBusyChange={setAiming}
          onReset={(afterReset) => setDialog({
            title: "Reset rambahan ini?", type: "warning",
            message: "Semua panah dan Miss di rambahan ini akan dikembalikan ke bawah. Rambahan lain tetap tersimpan.",
            confirmText: "Reset rambahan", cancelText: "Batal",
            onConfirm: () => {
              updateEnd(entries.map(({ id }) => ({ id, status: "empty" })));
              afterReset();
            },
          })}
        />
        {incomplete > 0 && incomplete < session.currentEnd && (
          <p className="scoring-help">
            Lengkapi rambahan sebelumnya untuk menyimpan latihan.
          </p>
        )}
        <div className={`scoring-navigation${isPractice ? " practice-navigation" : ""}`}>
          <div className="scoring-actions">
            <button type="button" disabled={aiming} onClick={onBack}>
              {session.currentEnd > 1 ? "Kembali" : "Batalkan latihan"}
            </button>
            <button
              type={finalScoringEnd ? "submit" : "button"} className="scoring-primary"
              disabled={aiming || (finalScoringEnd ? !canFinish : !canAdvance)}
              onClick={(event) => {
                if (finalScoringEnd) return;
                // The same button can become a submit button as the end changes.
                event.preventDefault();
                scoring.nextEnd();
              }}
            >{isPractice ? "Lanjutkan" : finalScoringEnd ? "Selesai" : "Lanjut"}</button>
          </div>
          {isPractice && (
            <button type="submit" disabled={aiming || !canFinish}>Selesai Latihan</button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

function StorageMessages({ scoring }: { scoring: Scoring }) {
  return (
    <>
      {scoring.message && (
        <div role="alert" className="scoring-notice">
          {scoring.message}
          {scoring.initial?.restoreFailed && (
            <button type="button" onClick={() => window.location.reload()}>Periksa ulang draft</button>
          )}
          {scoring.initial?.blocked && !scoring.initial.session && (
            <div className="scoring-actions">
              <button type="button" onClick={scoring.discard}>Buat sesi baru dan buang draft</button>
            </div>
          )}
          {scoring.session && !scoring.result && (
            <button type="button" onClick={scoring.retrySave}>Coba simpan draft lagi</button>
          )}
        </div>
      )}
      {scoring.cleanupFailed && (
        <div role="alert" className="scoring-notice">
          Sesi sudah selesai, tetapi draft belum dapat dihapus.
          <button type="button" onClick={scoring.clearDraft}>Coba hapus draft lagi</button>
        </div>
      )}
    </>
  );
}

export function Main() {
  // The offline page cache includes assets preloaded in the document.
  preload(arrowPlaceholder.src, { as: "image" });

  const scoring = useScoringSession();
  const { session, result, dialog, initial } = scoring;
  const router = useRouter();
  const main = useRef<HTMLElement>(null);
  const [aiming, setAiming] = useState(false);
  const hasResult = Boolean(result);

  const goBack = () => {
    if (scoring.pending || aiming) return true;
    const noteDialog = main.current?.querySelector<HTMLDialogElement>("dialog[open]");
    if (noteDialog) {
      if (noteDialog.getAttribute("closedby") !== "none") noteDialog.close();
      return true;
    }
    if (dialog) {
      if (dialog.dismissible !== false) scoring.closeDialog();
      return true;
    }

    if (result) {
      scoring.restart();
      return false;
    }

    if (!session) return false;
    if (session.currentEnd > 1) {
      scoring.previousEnd();
    } else {
      confirmPracticeCancellation(scoring);
    }
    return true;
  };

  const releaseScoringEntry = useScoringBack(
    Boolean(initial),
    session?.sessionId,
    initial?.blocked ? initial.session?.sessionId : undefined,
    goBack,
  );

  useScoringNavigationGuard(Boolean(session && !result), (href) => {
    if (scoring.pending || dialog) return;

    confirmPracticeCancellation(scoring, () => {
      if (href === "/") return;

      if (releaseScoringEntry()) router.replace(href);
      else router.push(href);
    });
  });

  useEffect(() => {
    if (hasResult && !dialog) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [hasResult, dialog]);

  if (!scoring.initial) return <LoadingScreen />;

  return (
    <>
      <main
        ref={main} tabIndex={result ? -1 : undefined}
        className={result
          ? "mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 pb-14 focus:outline-none sm:p-8 lg:gap-8"
          : "scoring-main"}
      >
        <StorageMessages scoring={scoring} />
        {!scoring.session && (
          <section className="scoring-setup-panel">
            <header className="scoring-page-heading">
              <h1>Siapkan latihan</h1>
            </header>
            <Setup
              setup={scoring.setup} target={scoring.target}
              passThreshold={scoring.passThreshold}
              disabled={scoring.initial.blocked || scoring.initial.settingsError}
              onEdit={scoring.editSetup} onStart={scoring.start}
            />
          </section>
        )}
        {session && !result && (
          <SessionScreen scoring={scoring} aiming={aiming} setAiming={setAiming} onBack={goBack} />
        )}
        {result && (
          <>
            <PracticeResult practice={result} heading="h1" />
            <PracticeNote
              note={getPracticeNote(result)}
              onSave={result.id === undefined ? undefined : scoring.saveResultNote}
            >
              <button
                type="button" onClick={scoring.restart}
                className="min-h-11 cursor-pointer rounded-xl border border-line bg-surface px-4 py-2
                  text-sm font-semibold hover:bg-surface-muted focus-visible:outline-2
                  focus-visible:outline-offset-4 focus-visible:outline-primary"
              >
                Ulangi lagi
              </button>
            </PracticeNote>
            <PracticeEnds
              practice={result}
              onSaveNote={result.id === undefined ? undefined : scoring.saveResultNote}
            />
          </>
        )}
      </main>
      <Alert
        {...scoring.dialog} title={scoring.dialog?.title ?? ""}
        show={Boolean(scoring.dialog)} pending={scoring.pending}
        onConfirm={scoring.confirm} onDismiss={scoring.closeDialog}
        onCancel={() => {
          if (scoring.pending) return;
          if (scoring.dialog?.onCancel?.() === false) return;
          scoring.closeDialog();
        }}
      />
    </>
  );
}
