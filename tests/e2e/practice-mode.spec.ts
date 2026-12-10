import { expect, test, type Page } from "@playwright/test";
import type { Practice } from "../../src/lib/db";
import { createTarget } from "../../src/lib/target-settings";
import { draft, records, seedDraft, storedDraft } from "./helpers";

const hit = { id: "1:1", status: "hit" as const, x: 0, y: 0, ringId: "ring-1", score: 10 };
const miss = { id: "1:2", status: "miss" as const, x: 1.2, y: 0 };
const practiceDraft = { ...draft, mode: "practice", arrowCount: undefined };
const savedPractice: Practice = {
  id: 1,
  mode: "practice",
  schemaVersion: 2,
  sessionId: draft.sessionId,
  title: "Latihan bebas",
  distance: 18,
  createdAt: new Date(),
  endCount: 2,
  targetSnapshot: createTarget([10, 5]),
  targetScores: [10, 5],
  ends: [[hit, miss], [
    { ...hit, id: "2:1" }, { ...miss, id: "2:2" }, { ...hit, id: "2:3" },
  ]],
  userScores: [[10, 0], [10, 0, 10]],
};

async function storePractice(page: Page, practice: Practice) {
  await page.evaluate((record) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("ArcherScoreDB");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction("practices", "readwrite");
      transaction.objectStore("practices").put(record);
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onabort = () => { database.close(); reject(transaction.error); };
    };
  }), practice);
}

test("legacy history preserves and clears notes without changing the saved scores", async ({ page }) => {
  await page.goto("/history");
  await expect(page.getByRole("heading", { name: "Belum Ada Riwayat" })).toBeVisible();
  const legacyPracticeText = "Fokus pada latihan";
  const legacyEndText = "Evaluasi postur\nKaki depan stabil";
  const legacy: Practice = {
    id: 1, createdAt: new Date(), arrowCount: 2, endCount: 1,
    targetScores: [3, 6], userScores: [[6, 3]],
    note: legacyPracticeText,
    endNotes: [legacyEndText],
  };
  await storePractice(page, legacy);
  await page.goto("/history?id=1");

  await expect(page.getByRole("term").filter({ hasText: "Pilihan skor target" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: /^3, 6$/ })).toBeVisible();

  const end = page.getByRole("article").filter({ hasText: "Rambahan 1" });
  await expect(end.getByRole("term")).toHaveText("Catatan tambahan");
  await expect(end.getByRole("definition")).toHaveText(legacyEndText);
  await expect(page.getByRole("term").filter({ hasText: "Catatan sendiri" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: legacyPracticeText })).toBeVisible();

  await end.getByRole("button", { name: "Edit catatan rambahan 1" }).click();
  const dialog = page.getByRole("dialog", { name: "Catatan rambahan 1" });
  await dialog.getByRole("button", { name: "Release", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Release" }).fill("Lepasan rileks");
  await dialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.reload();

  await expect(end.getByRole("term")).toHaveText(["Release", "Catatan tambahan"]);
  const practiceDialog = page.getByRole("dialog", { name: "Catatan latihan", exact: true });
  await page.getByRole("button", { name: "Edit catatan latihan" }).click();
  await practiceDialog.getByRole("button", { name: "Catatan sendiri", exact: true }).click();
  const self = practiceDialog.getByRole("textbox", { name: "Catatan sendiri" });
  await expect(self).toHaveValue(legacyPracticeText);
  await self.clear();
  await practiceDialog.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(practiceDialog).toBeHidden();
  await page.reload();

  await expect(end.getByRole("definition")).toHaveText(["Lepasan rileks", legacyEndText]);
  await expect(page.getByRole("definition").filter({ hasText: legacyPracticeText })).toHaveCount(0);
  expect((await records(page)).practices).toEqual([{
    ...legacy,
    practiceNoteSections: {},
    endNoteSections: { 0: { release: "Lepasan rileks", additional: legacyEndText } },
  }]);
});

test("history and share use the actual arrow counts from a completed practice", async ({ page }) => {
  await page.goto("/history");
  await expect(page.getByRole("heading", { name: "Belum Ada Riwayat" })).toBeVisible();
  await storePractice(page, savedPractice);

  await page.reload();
  const row = page.getByRole("link", { name: "Lihat detail Latihan bebas" });
  await expect(row).toContainText("2 rambahan · 5 panah");
  await expect(row).toContainText("30 / 50");
  await expect(row).not.toContainText(/Lulus|Coba lagi/i);
  await row.click();

  const result = page.getByRole("region", { name: "Hasil Latihan" });
  await expect(result).toContainText("60.0%");
  await expect(result).not.toContainText(/Lulus|Coba lagi/i);
  const ends = page.getByRole("region", { name: "Rincian Rambahan" });
  await expect(ends.getByRole("article").nth(0)).toContainText("10 / 20");
  await expect(ends.getByRole("article").nth(1)).toContainText("20 / 30");

  await result.getByRole("link", { name: "Bagikan Hasil" }).click();
  const poster = page.getByRole("img", { name: "Poster Latihan bebas" });
  await expect(poster).toHaveAccessibleDescription(/Skor 30 dari 50.*2 rambahan, 5 panah/);

  await storePractice(page, { ...savedPractice, userScores: [[5, 0], [10, 0, 10]] });
  await page.goto("/history?id=1");
  await expect(page.getByRole("heading", { name: "Gagal Memuat Riwayat" })).toBeVisible();
});

function deleteArrow(page: Page, position: number) {
  return page.getByRole("button", { name: `Hapus panah ${position}`, exact: true });
}

function finishPractice(page: Page) {
  return page.getByRole("button", { name: "Selesai Latihan", exact: true });
}

async function resumePractice(page: Page) {
  const resume = page.getByRole("dialog", { name: "Lanjutkan latihan?" });
  await resume.getByRole("button", { name: "Lanjutkan", exact: true }).click();
}

test.describe("short touchscreen", () => {
  test.use({ viewport: { width: 390, height: 640 }, hasTouch: true, isMobile: true });

  test("practice starts with five arrows and supports adding and deleting a shot", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("scoringPassThreshold", JSON.stringify({ type: "points", value: 121 }));
    });
    await page.goto("/");
    const sessionName = page.getByLabel("Nama sesi (opsional)");
    const start = page.getByRole("button", { name: "Mulai latihan" });
    await expect(page.getByRole("radio", { name: "Scoring" })).toBeChecked();
    await expect(page.getByRole("group", { name: "Panah per rambahan" })).toBeVisible();
    await expect(sessionName).toHaveAttribute("placeholder", /^Scoring 8 m · /);
    await expect(start).toBeDisabled();
    await page.getByRole("radio", { name: "Latihan" }).check();

    await expect(page.getByLabel("Jarak (meter)")).toBeVisible();
    await expect(sessionName).toBeVisible();
    await expect(sessionName).toHaveAttribute("placeholder", /^Latihan 8 m · /);
    await expect(page.getByRole("group", { name: "Panah per rambahan" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Skor maksimal" })).toHaveCount(0);
    await start.click();
    const activeDraft = await storedDraft(page);
    expect(activeDraft.mode).toBe("practice");
    expect(activeDraft).not.toHaveProperty("passThreshold");

    const slots = page.locator("[data-slot-id]");
    const board = page.getByTestId("scoring-box");
    const recorded = page.getByTestId("recorded-arrows");
    const subtotal = page.getByTestId("end-subtotal");
    const score = page.getByTestId("total-score");

    await expect(slots).toHaveCount(5);
    await expect(recorded).toHaveText("0");
    await expect(finishPractice(page)).toBeDisabled();

    await page.getByRole("button", { name: "Tambah panah", exact: true }).press("Enter");

    await expect(slots).toHaveCount(6);
    await expect(recorded).toHaveText("0");

    await board.press("Enter");

    const marker = board.locator("[data-arrow-id]");
    await expect(marker).toHaveCount(1);
    await expect(recorded).toHaveText("1");
    await expect(subtotal).not.toHaveText("0");
    await expect(score).not.toHaveText("0");

    await deleteArrow(page, 6).tap();

    await expect(slots).toHaveCount(5);
    await expect(marker).toHaveCount(0);
    await expect(recorded).toHaveText("0");
    await expect(subtotal).toHaveText("0");
    await expect(score).toHaveText("0");

    for (let position = 5; position > 1; position--) await deleteArrow(page, position).tap();

    await expect(deleteArrow(page, 1)).toBeDisabled();
  });
});

test("practice keeps each end count and omits a trailing end after clearing its shots", async ({ page }) => {
  await seedDraft(page, practiceDraft);
  await resumePractice(page);

  const next = page.getByRole("button", { name: "Lanjutkan", exact: true });
  const back = page.getByRole("button", { name: "Kembali", exact: true });
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "endSession") {
        Storage.prototype.setItem = write;
        throw new DOMException("Synthetic write failure", "QuotaExceededError");
      }
      write.call(this, key, value);
    };
  });

  await next.click();
  await expect(page.getByRole("heading", { name: "Rambahan 2", exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Gagal menyimpan draft");
  expect((await storedDraft(page)).ends).toHaveLength(1);
  await page.getByRole("button", { name: "Coba simpan draft lagi" }).click();
  expect((await storedDraft(page)).ends.map((end: unknown[]) => end.length)).toEqual([2, 2]);

  await back.click();
  await deleteArrow(page, 2).click();
  await next.click();
  expect((await storedDraft(page)).ends.map((end: unknown[]) => end.length)).toEqual([1, 2]);
  await page.reload();
  await resumePractice(page);
  await expect(page.getByRole("heading", { name: "Rambahan 2", exact: true })).toBeVisible();

  const dialog = page.getByRole("dialog", { name: "Catatan rambahan 2", exact: true });
  const close = dialog.getByRole("button", { name: "Tutup", exact: true });
  const release = dialog.getByRole("button", { name: "Release", exact: true });
  const releaseNote = dialog.getByRole("textbox", { name: "Release" });
  await page.getByRole("button", { name: "Tambah catatan rambahan" }).click();
  await release.click();
  await releaseNote.fill("Periksa pelepasan");
  await close.click();
  await expect(finishPractice(page)).toBeDisabled();
  await page.getByRole("button", { name: "Buka catatan rambahan" }).click();
  await release.click();
  await releaseNote.fill("  ");
  await close.click();
  await expect(finishPractice(page)).toBeEnabled();

  await page.getByTestId("scoring-box").press("Enter");
  await expect(next).toBeDisabled();
  await expect(finishPractice(page)).toBeDisabled();
  await page.getByRole("button", { name: /^Panah 1, Skor/ }).click();
  await page.getByRole("button", { name: "Cabut", exact: true }).click();
  await expect(finishPractice(page)).toBeEnabled();

  await finishPractice(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Selesai", exact: true }).click();
  const result = page.getByRole("region", { name: "Hasil Latihan" });
  await expect(result).toBeVisible();
  await expect(result).not.toContainText(/Lulus|Coba lagi/i);
  const { practices } = await records(page);
  expect(practices).toMatchObject([{ mode: "practice", endCount: 1, userScores: [[6]] }]);
  expect(practices[0].endNoteSections).toEqual({});
  expect(await storedDraft(page)).toBeNull();
});

test("a forced finish with an incomplete earlier end warns and opens that end", async ({ page }) => {
  const empty = { id: "1:1", status: "empty" };
  const ends = [[empty, draft.ends[0][1]], [{ ...draft.ends[0][0], id: "2:1" }]];
  await seedDraft(page, { ...practiceDraft, endCount: 2, currentEnd: 2, ends });
  await resumePractice(page);

  const next = page.getByRole("button", { name: "Lanjutkan", exact: true });
  await expect(next).toBeDisabled();
  await expect(finishPractice(page)).toBeDisabled();

  await page.locator("form.scoring-session").dispatchEvent("submit");
  const alert = page.getByRole("dialog", { name: "Rambahan belum lengkap" });
  await expect(alert).toContainText("rambahan 1");
  expect((await storedDraft(page)).currentEnd).toBe(1);
  expect(await records(page)).toEqual({ practices: [], receipts: [] });
  await alert.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("heading", { name: "Rambahan 1", exact: true })).toBeVisible();

  await deleteArrow(page, 1).click();
  await expect(next).toBeEnabled();
  await expect(finishPractice(page)).toBeEnabled();
});

test("scoring requires earlier ends before allowing advancement and finish", async ({ page }) => {
  const first = [{ id: "1:1", status: "empty" }, draft.ends[0][1]];
  const second = draft.ends[0].map((entry, index) => ({ ...entry, id: `2:${index + 1}` }));
  const third = draft.ends[0].map((entry, index) => ({ ...entry, id: `3:${index + 1}` }));
  await seedDraft(page, { ...draft, title: "", endCount: 3, currentEnd: 2, ends: [first, second, third] });
  await page.getByRole("dialog", { name: "Lanjutkan skoring?" }).getByRole("button", { name: "Lanjutkan" }).click();

  const next = page.getByRole("button", { name: "Lanjut", exact: true });
  await expect(next).toBeDisabled();
  await page.getByRole("button", { name: "Kembali", exact: true }).click();
  await expect(next).toBeDisabled();
  await page.getByTestId("scoring-box").press("Enter");

  await next.click();
  await next.click();
  await expect(page.getByRole("heading", { name: "Rambahan 3 dari 3" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("main").getByRole("button", { name: "Selesai", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Selesai", exact: true }).click();
  await expect(page.getByRole("region", { name: "Hasil Latihan" })).toContainText("Batas lulus 50%");

  await page.goto("/history");
  const historyEntry = page.getByRole("link", { name: /^Lihat detail Scoring 18 m · / });
  await expect(historyEntry).toBeVisible();
  await historyEntry.click();
  await expect(page.getByRole("heading", { level: 1, name: /^Scoring 18 m · / })).toBeVisible();
});
