import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";
import { SharePractice } from "@/components/share/SharePractice";

export const metadata: Metadata = {
  title: "Bagikan Hasil Latihan | Panara",
  robots: { index: false, follow: true },
};

export default function SharePage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <SharePractice />
    </Suspense>
  );
}
