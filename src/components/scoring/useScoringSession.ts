"use client";

import { useEffect, useEffectEvent, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { AlertProps } from "@/components/Alert";
import type { TargetConfig } from "@/types/target";
import type {
  ArrowEntry, ScoringInputMethod, SetupDraft, TargetSession,
} from "@/types/target-session";
import { getEndNote, type EndNoteSections, type NoteSections } from "@/lib/notes";
import { db, type Practice } from "@/lib/db";
import {
  createTarget, prepareTargetSettings, readTargetSettings, writeTargetSettings,
} from "@/lib/target-settings";
import {
  advanceTargetSession, createTargetSession, finishEndCount, firstIncompleteEnd, getScoringMaxScore,
  isValidSetupDraft, scoreProjection,
} from "@/lib/target-session";
import { DEFAULT_SETUP, loadScoringState, saveScoringDraft, STORAGE_WARNING } from "@/lib/scoring-storage";
import {
  DEFAULT_PASS_THRESHOLD, readScoringPassThreshold, SCORING_PASS_THRESHOLD_KEY,
} from "@/lib/scoring-settings";

type Dialog = (Omit<AlertProps, "show" | "onCancel"> & {
  failureMessage?: string;
  onCancel?: () => boolean | void;
}) | null;

function removeScoringDraft() {
  try { localStorage.removeItem("endSession"); return true; }
  catch { return false; }
}

function useScoringDialog() {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const confirm = async () => {
    if (busy.current) return;
    setPending(true);
    try {
      busy.current = true;
      await dialog?.onConfirm?.();
      setDialog((active) => active === dialog ? null : active);
    } catch {
      setDialog((previous) => ({
        ...previous, type: "danger", title: previous?.title ?? "Gagal menyimpan latihan",
        message: previous?.failureMessage
          ?? "Gagal menyimpan latihan. Skor tetap tersedia di halaman ini. Silakan coba lagi.",
        confirmText: "Coba lagi",
      }));
    } finally { busy.current = false; setPending(false); }
  };
  return { dialog, setDialog, pending, confirm,
    closeDialog: () => { if (!busy.current) setDialog(null); } };
}

function useScoringSetup(setMessage: Dispatch<SetStateAction<string>>) {
  const [setup, setSetup] = useState(DEFAULT_SETUP);
  const [target, setTarget] = useState(createTarget);
  const [passThreshold, setPassThreshold] = useState(DEFAULT_PASS_THRESHOLD);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === SCORING_PASS_THRESHOLD_KEY || event.key === null) {
        setPassThreshold(readScoringPassThreshold());
      }
    }

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const editSetup = (next: SetupDraft) => {
    setSetup(next);
    try { localStorage.setItem("setup", JSON.stringify(next)); }
    catch { setMessage(STORAGE_WARNING); }
  };

  const prepareSession = (title: string, inputMethod: ScoringInputMethod) => {
    if (!isValidSetupDraft(setup)) return;
    let settings;

    try { settings = prepareTargetSettings(localStorage, target); }
    catch (error) {
      if (error instanceof DOMException) settings = { target, saved: false };
      else { setMessage("Target tersimpan tidak valid. Periksa dan simpan ulang melalui Pengaturan."); return; }
    }

    setTarget(settings.target);
    const threshold = setup.mode === "practice" ? undefined : readScoringPassThreshold();
    if (threshold) setPassThreshold(threshold);
    if (threshold?.type === "points" && threshold.value > getScoringMaxScore(setup, settings.target)) return;

    return {
      session: createTargetSession({ ...setup, title, inputMethod }, settings.target, threshold),
      settingsSaved: settings.saved,
    };
  };

  return { setup, setSetup, target, setTarget, passThreshold, setPassThreshold, editSetup, prepareSession };
}

function prepareFinish(
  session: TargetSession,
  commit: (session: TargetSession) => boolean,
  setDialog: (dialog: Dialog) => void,
) {
  const endCount = finishEndCount(session);
  const incomplete = firstIncompleteEnd(session.ends, endCount);

  if (incomplete) {
    commit({ ...session, currentEnd: incomplete });
    setDialog({
      type: "warning", title: "Rambahan belum lengkap",
      message: `Catat semua panah yang tersisa di rambahan ${incomplete} sebelum menyelesaikan sesi.`,
      confirmText: "OK",
    });
    return;
  }

  if (endCount === session.endCount) return session;

  const endNoteSections = session.endNoteSections && { ...session.endNoteSections };
  if (endNoteSections) delete endNoteSections[endCount];

  return {
    ...session, endCount, ends: session.ends.slice(0, endCount),
    endNotes: session.endNotes?.slice(0, endCount),
    endNoteSections,
    currentEnd: Math.min(session.currentEnd, endCount),
  };
}

type LoadedScoringState = Awaited<ReturnType<typeof loadScoringState>>;

function useScoringRestore(onLoad: (loaded: LoadedScoringState) => void) {
  const applyLoaded = useEffectEvent(onLoad);

  useEffect(() => {
    let cancelled = false;
    loadScoringState().then((loaded) => {
      if (!cancelled) applyLoaded(loaded);
    });
    return () => { cancelled = true; };
  }, []);
}

function finishConfirmation(session: TargetSession, finish: () => Promise<void>): Dialog {
  const mode = session.mode === "practice" ? "latihan" : "skoring";
  return {
    title: `Selesaikan ${mode}?`, type: "success",
    message: "Hasil akhir akan dihitung dan disimpan berdasarkan semua panah yang sudah dicatat.",
    confirmText: "Selesai", cancelText: "Batal", onConfirm: finish,
  };
}

export function useScoringSession() {
  const [initial, setInitial] = useState<LoadedScoringState | null>(null);
  const [session, setSession] = useState<TargetSession | null>(null);
  const [result, setResult] = useState<Practice | null>(null);
  const [message, setMessage] = useState("");
  const {
    setup, setSetup, target, setTarget, passThreshold, setPassThreshold, editSetup, prepareSession,
  } = useScoringSetup(setMessage);
  const { setDialog, ...dialogs } = useScoringDialog();
  const [cleanupFailed, setCleanupFailed] = useState(false);
  const latest = useRef<TargetSession | null>(null);
  const completed = useRef(false);
  const clearDraft = () => setCleanupFailed(!removeScoringDraft());

  const discard = () => {
    const removed = removeScoringDraft();
    setMessage(removed ? "" : STORAGE_WARNING);
    if (removed) {
      setInitial((previous) => previous ? { ...previous, blocked: false, session: null } : previous);
    }
    return removed;
  };
  const commit = (next: TargetSession) => {
    if (completed.current) return false;
    latest.current = next;
    setSession(next);
    try { saveScoringDraft(next); setMessage(""); return true; }
    catch { setMessage(STORAGE_WARNING); return false; }
  };
  const resume = (restored: TargetSession, converted: boolean) => {
    const saved = commit(restored);
    setSetup((previous) => ({
      ...previous,
      distance: restored.distance,
      ...(restored.mode === "practice" ? {} : {
        endCount: restored.endCount, arrowCount: restored.arrowCount,
      }),
    }));
    setInitial((previous) => previous ? { ...previous, blocked: false } : previous);
    if (converted) setMessage((saved ? "" : STORAGE_WARNING + " ") + "Draft lama dipulihkan tanpa posisi buatan. "
      + "Periksa slot nol yang sekarang belum diisi, termasuk rambahan sebelumnya.");
  };

  const promptResume = (restored: TargetSession, converted: boolean) => {
    const mode = restored.mode === "practice" ? "latihan" : "skoring";
    setDialog({
      type: "info", title: `Lanjutkan ${mode}?`, dismissible: false,
      message: `Sesi ${mode} akan dilanjutkan dari rambahan terakhir. Membuat ulang sesi akan menghapus draf ini.`,
      confirmText: "Lanjutkan", cancelText: "Buat ulang sesi",
      onConfirm: () => resume(restored, converted),
      onCancel: () => {
        if (discard()) return true;

        setMessage("");
        setDialog((active) => active && {
          ...active,
          message: "Draf gagal dihapus. Coba buat ulang sesi lagi atau lanjutkan sesi tersimpan.",
        });
        return false;
      },
    });
  };

  useScoringRestore((loaded) => {
    setInitial(loaded);
    setSetup(loaded.setup);
    setTarget(loaded.target);
    setPassThreshold(readScoringPassThreshold());
    setMessage(loaded.message);
    if (loaded.completed) clearDraft();
    if (loaded.session) promptResume(loaded.session, loaded.converted);
  });

  const changeTarget = (next: TargetConfig) => {
    writeTargetSettings(localStorage, next);
    setTarget(next);
    if (initial?.settingsError) {
      setInitial({ ...initial, settingsError: false });
      if (!initial.blocked) setMessage((current) => current === initial.message ? "" : current);
    }
  };

  const start = (title: string, inputMethod: ScoringInputMethod) => {
    if (initial?.blocked || initial?.settingsError) return;
    const prepared = prepareSession(title, inputMethod);
    if (!prepared) return;

    completed.current = false;
    setResult(null);
    setCleanupFailed(false);
    commit(prepared.session);
    if ((setup.inputMethod ?? "board") !== inputMethod) editSetup({ ...setup, inputMethod });
    if (!prepared.settingsSaved) setMessage((previous) => previous
      + " Pengaturan target tidak tersedia. Sesi ini memakai konfigurasi terakhir yang ditampilkan.");
  };
  const updateEnd = (entries: ArrowEntry[]) => {
    const current = latest.current;
    if (!current) return;
    commit({ ...current, ends: current.ends.map((end, index) =>
      index === current.currentEnd - 1 ? entries : end) });
  };
  const updateEndNote = (edits: EndNoteSections) => {
    const current = latest.current;
    if (!current) return;

    const endIndex = current.currentEnd - 1;
    const endNoteSections = {
      ...current.endNoteSections,
      [endIndex]: { ...getEndNote(current, endIndex), ...edits },
    };
    commit({ ...current, endNoteSections });
  };
  const getFinishSession = () => latest.current && !completed.current
    ? prepareFinish(latest.current, commit, setDialog)
    : undefined;

  const finish = async () => {
    const current = getFinishSession();
    if (!current) return;
    const practice = await db.addPractice({
      ...scoreProjection(current), schemaVersion: 2, targetSnapshot: current.targetSnapshot,
      ends: current.ends, endNotes: current.endNotes, endNoteSections: current.endNoteSections,
      title: current.title, distance: current.distance,
      sessionId: current.sessionId, createdAt: new Date(),
    });
    completed.current = true;
    clearDraft();
    setMessage("");
    setResult(practice);
  };
  const saveResultNote = async (edits: NoteSections, endIndex?: number) => {
    if (result?.id === undefined) throw new Error("Practice no longer exists");
    const id = result.id;
    const updated = await db.updatePracticeNote(id, edits, endIndex);
    setResult((current) => current?.id === id ? updated : current);
  };
  return {
    ...dialogs, setDialog, initial, setup, target, passThreshold, session, result, message, cleanupFailed,
    editSetup, changeTarget, start, updateEnd, updateEndNote, saveResultNote, clearDraft, discard,
    requestFinish: () => {
      const current = getFinishSession();
      if (current) setDialog(finishConfirmation(current, finish));
    },
    nextEnd: () => {
      const next = latest.current && advanceTargetSession(latest.current);
      if (next) commit(next);
    },
    previousEnd: () => {
      const current = latest.current;
      if (current && current.currentEnd > 1) commit({ ...current, currentEnd: current.currentEnd - 1 });
    },
    retrySave: () => { if (latest.current) commit(latest.current); },
    restart: () => {
      latest.current = null;
      setSession(null);
      setResult(null);
      setPassThreshold(readScoringPassThreshold());
      try { setTarget(readTargetSettings(localStorage)); }
      catch { setMessage("Target tidak dapat dibaca. Periksa dan simpan ulang melalui Pengaturan."); }
    },
  };
}
