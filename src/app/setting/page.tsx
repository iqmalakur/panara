import type { Metadata } from "next";
import { DisplaySettings } from "@/components/settings/DisplaySettings";
import { ScoringSettings } from "@/components/settings/ScoringSettings";
import { TargetSettings } from "@/components/settings/TargetSettings";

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

      <div className="grid gap-6 sm:gap-8">
        <ScoringSettings />
        <DisplaySettings />
        <TargetSettings />
      </div>
    </main>
  );
}
