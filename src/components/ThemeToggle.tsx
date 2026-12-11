"use client";

import { useEffect } from "react";
import { MoonIcon } from "@/components/icons/MoonIcon";
import { SunIcon } from "@/components/icons/SunIcon";

export const ThemeToggle = () => {
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("theme");
    } catch {
      // Theme changes still work when browser storage is unavailable.
    }
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    const dark = stored ? stored === "dark" : prefersDark;
    document.documentElement.setAttribute(
      "data-theme",
      dark ? "dark" : "light",
    );
  }, []);

  const toggle = () => {
    const html = document.documentElement;
    const isDark = html.getAttribute("data-theme") === "dark";
    html.setAttribute("data-theme", isDark ? "light" : "dark");
    try {
      localStorage.setItem("theme", isDark ? "light" : "dark");
    } catch {
      // Keep the selected theme for this page even if it cannot be persisted.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Ganti tema terang/gelap"
      className="relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl
        border border-line bg-surface text-ink transition-colors hover:bg-surface-muted
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <SunIcon className="size-5 dark:hidden" />
      <MoonIcon className="hidden size-5 dark:block" />
    </button>
  );
};
