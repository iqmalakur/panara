"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseArrowStyle, type ArrowStyle } from "./arrow-style";

const STORAGE_KEY = "panara:arrow-style";
const CHANGE_EVENT = "panara:arrow-style-change";

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY || event.key === null) onChange();
  }

  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readSnapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerSnapshot() {
  return undefined;
}

export function useArrowStyle() {
  const raw = useSyncExternalStore<string | null | undefined>(subscribe, readSnapshot, getServerSnapshot);

  return useMemo(() => raw === undefined ? undefined : parseArrowStyle(raw), [raw]);
}

export function writeArrowStyle(style: ArrowStyle, storage: Pick<Storage, "setItem">) {
  storage.setItem(STORAGE_KEY, JSON.stringify(style));
}

export function saveArrowStyle(style: ArrowStyle) {
  writeArrowStyle(style, localStorage);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
