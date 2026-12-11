"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowIcon } from "@/components/icons/ArrowIcon";
import { StoredPractice } from "@/components/StoredPractice";
import { ShareEditor } from "./ShareEditor";

export function SharePractice() {
  const id = useSearchParams().get("id") ?? "";
  const back = (
    <Link
      href="/history"
      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold
        text-primary hover:bg-primary-soft focus-visible:outline-2"
    >
      <ArrowIcon direction="left" className="size-4 shrink-0" />
      Kembali ke Riwayat
    </Link>
  );

  return (
    <StoredPractice key={id} id={id} back={back}>
      {(practice) => (
        <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-8 sm:py-8">
          <Link
            href={`/history?id=${practice.id}`}
            className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm
              font-semibold text-primary hover:bg-primary-soft focus-visible:outline-2"
          >
            <ArrowIcon direction="left" className="size-4 shrink-0" />
            Kembali ke hasil latihan
          </Link>
          <ShareEditor practice={practice} />
        </main>
      )}
    </StoredPractice>
  );
}
