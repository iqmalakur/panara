import type { Metadata } from "next";
import Link from "next/link";
import { ArrowEditor } from "@/components/arrow-editor/ArrowEditor";
import styles from "./editor.module.css";

export const metadata: Metadata = {
  title: "Editor Panah — Panara",
  robots: { index: false, follow: true },
};

export default function ArrowEditorPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.back} href="/setting?tab=tampilan">Kembali ke Pengaturan</Link>
        <h1>Editor Panah</h1>
        <p>Gaya yang kamu simpan dipakai di latihan, riwayat, dan poster hasil.</p>
      </header>

      <ArrowEditor />
    </main>
  );
}
