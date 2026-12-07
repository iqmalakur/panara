import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsTabs } from "@/components/settings/SettingsTabs";

export const metadata: Metadata = {
  title: "Pengaturan | Panara",
  robots: { index: false, follow: true },
};

export default function SettingPage() {
  return (
    <main className="settings-page">
      <header className="scoring-page-heading">
        <h1>Pengaturan</h1>
      </header>

      <Suspense>
        <SettingsTabs />
      </Suspense>
    </main>
  );
}
