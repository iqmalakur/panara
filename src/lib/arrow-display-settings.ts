"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "showArrowModels";
const CHANGE_EVENT = "panara:arrow-models-change";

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

function read(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function getServerSnapshot() {
  return undefined;
}

export function useArrowModelsEnabled() {
  return useSyncExternalStore<boolean | undefined>(subscribe, read, getServerSnapshot);
}

export function setArrowModelsEnabled(enabled: boolean) {
  localStorage.setItem(STORAGE_KEY, String(enabled));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
