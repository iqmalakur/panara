import { expect, test, type Locator, type Page } from "@playwright/test";
import { emptyEnds } from "../../src/lib/target-session";
import {
  draft, fault, finish, installFaults, legacyDraft, placeArrow, records, resume, seedDraft, storedDraft,
} from "./helpers";

async function emptySession(page: Page, arrowCount = 3, endCount = 1) {
  await seedDraft(page, {
    ...draft, arrowCount, endCount, ends: emptyEnds({ arrowCount, endCount }),
  });
  await resume(page);
}

test("result and history color arrow scores by the saved ring", async ({ page }) => {
  const targetSnapshot = {
    ...draft.targetSnapshot,
    rings: [
      { id: "ring-1", score: 6, color: "#fff0c0" },
      { id: "ring-2", score: 6, color: "#27205a" },
      { id: "ring-3", score: 2, color: "#ff9350" },
    ],
  };
  const ends = [[
    { id: "1:1", status: "hit", x: 0, y: 0, ringId: "ring-1", score: 6 },
    { id: "1:2", status: "hit", x: 0.5, y: 0, ringId: "ring-2", score: 6 },
    { id: "1:3", status: "miss", x: 1.2, y: 0 },
    { id: "1:4", status: "legacy", score: 6 },
    { id: "1:5", status: "legacy", score: 2 },
  ]];
  await page.setViewportSize({ width: 390, height: 844 });
  await seedDraft(page, { ...draft, arrowCount: ends[0].length, targetSnapshot, ends });
  await resume(page);
  await finish(page);

  const details = page.getByRole("region", { name: "Rincian Rambahan" });
  const scores = details.getByRole("listitem").locator("span:last-child");
  const targetOptions = page.getByText("Pilihan skor target", { exact: true });
  const targetDescription = "Skor pada ring target adalah 6, 6, 2.";

  async function expectScoreColors() {
    await expect(scores).toHaveText(["6", "6", "Miss", "6", "2"]);
    await expect(scores.nth(0)).toHaveCSS("background-color", "rgb(255, 240, 192)");
    await expect(scores.nth(0)).toHaveCSS("color", "rgb(0, 0, 0)");
    await expect(scores.nth(1)).toHaveCSS("background-color", "rgb(39, 32, 90)");
    await expect(scores.nth(1)).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(scores.nth(2)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(scores.nth(3)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(scores.nth(4)).toHaveCSS("background-color", "rgb(255, 147, 80)");
  }

  await expectScoreColors();
  await expect(details).toHaveAccessibleDescription(targetDescription);
  await expect(targetOptions).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Ganti tema terang/gelap" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/history?id=1");

  await expectScoreColors();
  await expect(details).toHaveAccessibleDescription(targetDescription);
  await expect(targetOptions).toHaveCount(0);
});

test.describe("short phone scoring", () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

  test("outside taps dismiss the note dialog without native light dismiss", async ({ page }) => {
    await page.addInitScript(() => Reflect.deleteProperty(HTMLDialogElement.prototype, "closedBy"));
    await emptySession(page, 1);
    const addNote = page.getByRole("button", { name: "Tambah catatan rambahan" });
    const modal = page.getByRole("dialog", { name: "Catatan rambahan 1", exact: true });

    await addNote.tap();
    // Disable native dismissal too so Chromium exercises only the fallback.
    await modal.evaluate((dialog) => dialog.removeAttribute("closedby"));
    await modal.tap({ position: { x: 8, y: 30 } });
    await expect(modal).toBeVisible();
    await page.touchscreen.tap(8, 8);

    await expect(modal).toBeHidden();
    await expect(addNote).toBeFocused();
  });

  test("session actions stay reachable on a short phone with hidden tabs", async ({ page }) => {
    await emptySession(page, 1, 2);
    const summary = page.locator(".session-summary");
    const box = page.getByTestId("scoring-box");
    const next = page.getByRole("button", { name: "Lanjut", exact: true });
    const back = page.getByRole("button", { name: "Kembali", exact: true });
    const finish = page.getByRole("button", { name: "Selesai", exact: true });
    const tabs = page.getByRole("navigation", { name: "Navigasi utama" });
    const actions = page.locator(".scoring-navigation");
    const scrollPosition = () => page.evaluate(() => window.scrollY);

    async function tapVisible(control: Locator) {
      await expect(control).toBeVisible();
      const bounds = (await control.boundingBox())!;
      const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };

      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(568);
      expect(await control.evaluate((element, { x, y }) =>
        element.contains(document.elementFromPoint(x, y)), point)).toBe(true);

      await page.touchscreen.tap(point.x, point.y);
    }

    await expect(tabs).toBeHidden();
    await expect(next).toBeDisabled();
    await expect(summary).toBeInViewport({ ratio: 1 });

    const labelBounds = await summary.getByRole("term").evaluateAll((labels) =>
      labels.map((label) => {
        const { top, bottom } = label.getBoundingClientRect();
        return { top, bottom };
      }));
    const valueBottoms = await summary.getByRole("definition").evaluateAll((values) =>
      values.map((value) => value.getBoundingClientRect().bottom));

    expect(labelBounds).toHaveLength(3);
    expect(valueBottoms).toHaveLength(3);
    expect(new Set(labelBounds.map(({ top }) => top)).size).toBe(1);
    expect(new Set(labelBounds.map(({ bottom }) => bottom)).size).toBe(1);
    expect(Math.max(...valueBottoms)).toBeLessThan(labelBounds[0].top);
    await expect.poll(async () => {
      const board = (await box.boundingBox())!;
      const bar = (await actions.boundingBox())!;
      return bar.y - (board.y + board.height);
    }).toBeGreaterThanOrEqual(4);

    await tapVisible(box);
    await expect(next).toBeEnabled();
    await tapVisible(next);

    await expect(page.getByRole("heading", { name: "Rambahan 2 dari 2" })).toBeVisible();
    await expect(finish).toBeDisabled();
    await tapVisible(back);

    await expect(page.getByRole("heading", { name: "Rambahan 1 dari 2" })).toBeVisible();
    await tapVisible(next);
    await tapVisible(box);

    await expect(finish).toBeEnabled();
    expect(await scrollPosition()).toBe(0);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await tapVisible(page.getByRole("button", { name: "Reset rambahan", exact: true }));

    const reset = page.getByRole("dialog", { name: "Reset rambahan ini?" });
    await reset.getByRole("button", { name: "Batal", exact: true }).tap();
    await page.evaluate(() => window.scrollTo(0, 0));
    await tapVisible(finish);

    const save = page.getByRole("dialog", { name: "Selesaikan skoring?" });
    await save.getByRole("button", { name: "Selesai", exact: true }).tap();
    await expect(page.getByRole("heading", { name: "Hasil Latihan" })).toBeVisible();
    await expect(tabs).toBeVisible();
  });
});

test("active scoring shows the current subtotal and tracks session totals across ends", async ({ page }) => {
  await emptySession(page, 2, 2);
  const summary = page.locator(".session-summary");
  const recorded = summary.getByTestId("recorded-arrows");
  const subtotal = summary.getByTestId("end-subtotal");
  const score = summary.getByTestId("total-score");

  await expect(summary.getByRole("term")).toHaveText(["Panah tercatat", "Subtotal", "Skor total"]);
  await expect(recorded).toHaveText("0");
  await expect(subtotal).toHaveText("0");
  await expect(score).toHaveText("0");

  await placeArrow(page);
  await placeArrow(page, 1.2, 0);

  await expect(recorded).toHaveText("2");
  await expect(subtotal).toHaveText("6");
  await expect(score).toHaveText("6");

  await page.getByRole("button", { name: "Lanjut", exact: true }).click();

  await expect(recorded).toHaveText("2");
  await expect(subtotal).toHaveText("0");
  await expect(score).toHaveText("6");

  await placeArrow(page);

  await expect(recorded).toHaveText("3");
  await expect(subtotal).toHaveText("6");
  await expect(score).toHaveText("12");

  await page.getByRole("button", { name: "Reset rambahan", exact: true }).click();
  const reset = page.getByRole("dialog", { name: "Reset rambahan ini?" });
  await reset.getByRole("button", { name: "Reset rambahan", exact: true }).click();

  await expect(recorded).toHaveText("2");
  await expect(subtotal).toHaveText("0");
  await expect(score).toHaveText("6");

  await page.getByRole("button", { name: "Kembali", exact: true }).click();

  await expect(subtotal).toHaveText("6");
  await expect(score).toHaveText("6");
});

test("notes stay with their end through draft restore, results, and history", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await emptySession(page, 1, 2);
  const addNote = page.getByRole("button", { name: "Tambah catatan rambahan" });
  const openNote = page.getByRole("button", { name: "Buka catatan rambahan" });
  const modal = page.getByRole("dialog", { name: /Catatan rambahan \d+/ });
  const release = modal.getByRole("button", { name: "Release", exact: true });
  const aim = modal.getByRole("button", { name: "Aim", exact: true });
  const additional = modal.getByRole("button", { name: "Catatan tambahan", exact: true });
  const releaseNote = modal.getByRole("textbox", { name: "Release" });
  const aimNote = modal.getByRole("textbox", { name: "Aim" });
  const additionalNote = modal.getByRole("textbox", { name: "Catatan tambahan" });
  const close = modal.getByRole("button", { name: "Tutup" });
  const firstNote = "Bahu rileks\nTarikan stabil";
  const secondNote = "Angin dari kiri";
  const aimText = "Bidikan lebih mantap";
  const next = page.getByRole("button", { name: "Lanjut", exact: true });

  await expect(addNote).toBeInViewport();
  await expect(addNote.getByTestId("end-note-plus")).toBeVisible();
  await expect(modal).toBeHidden();
  await addNote.press("Enter");
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("textbox")).toHaveCount(0);
  await release.press("Enter");
  await expect(releaseNote).toBeFocused();
  await releaseNote.fill("Bahu rileks");
  await releaseNote.press("Enter");
  await releaseNote.pressSequentially("Tarikan stabil");
  await expect(releaseNote).toHaveValue(firstNote);
  await expect(release).toHaveAccessibleDescription("Terisi");
  await aim.click();
  await expect(modal.getByRole("textbox")).toHaveCount(1);
  await aimNote.fill(aimText);
  await release.click();
  await expect(releaseNote).toHaveValue(firstNote);
  await releaseNote.press("Escape");
  await expect(modal).toBeHidden();
  await expect(openNote).toBeFocused();
  await expect(openNote.getByTestId("end-note-plus")).toHaveCount(0);
  await expect(next).toBeDisabled();
  await placeArrow(page);
  await next.click();
  await addNote.click();
  await additional.click();
  await expect(additionalNote).toHaveValue("");
  await additionalNote.fill(secondNote);
  await page.goBack();
  await expect(modal).toBeHidden();
  await expect(page.getByRole("heading", { name: "Rambahan 2 dari 2", exact: true })).toBeVisible();
  await placeArrow(page);

  await page.getByRole("button", { name: "Kembali", exact: true }).click();
  await page.reload();
  await resume(page);
  await openNote.click();
  await release.click();
  await expect(releaseNote).toHaveValue(firstNote);
  await aim.click();
  await expect(aimNote).toHaveValue(aimText);
  await page.mouse.click(8, 8);
  await expect(modal).toBeHidden();
  await expect(openNote).toBeFocused();
  await next.click();
  await openNote.click();
  await additional.click();
  await expect(additionalNote).toHaveValue(secondNote);
  await additionalNote.clear();
  await close.click();
  await expect(addNote.getByTestId("end-note-plus")).toBeVisible();
  await addNote.click();
  await additional.click();
  await additionalNote.fill(secondNote);
  await close.click();
  await finish(page);

  const ends = page.getByRole("region", { name: "Rincian Rambahan" }).getByRole("article");
  await expect(ends.nth(0)).toContainText(firstNote);
  await expect(ends.nth(0).getByRole("term")).toHaveText(["Aim", "Release"]);
  await expect(ends.nth(1)).toContainText(secondNote);

  const firstEndNote = ends.nth(0).getByRole("button", { name: "Edit catatan rambahan 1" });
  const saveEndNote = modal.getByRole("button", { name: "Simpan", exact: true });
  await firstEndNote.click();
  await release.click();
  await expect(releaseNote).toHaveValue(firstNote);
  await releaseNote.fill("Tarikan lebih stabil");
  await page.goBack();
  await expect(modal).toBeVisible();
  await expect(releaseNote).toHaveValue("Tarikan lebih stabil");
  await saveEndNote.click();
  await expect(modal).toBeHidden();
  await expect(ends.nth(0).getByRole("definition")).toHaveText([aimText, "Tarikan lebih stabil"]);
  await expect(ends.nth(1)).toContainText(secondNote);

  await page.goto("/history?id=1");
  await expect(ends.nth(0)).toContainText("Tarikan lebih stabil");
  await expect(ends.nth(1)).toContainText(secondNote);
  expect((await records(page)).practices[0].endNoteSections).toEqual({
    0: { release: "Tarikan lebih stabil", aim: aimText },
    1: { additional: secondNote },
  });

  await firstEndNote.click();
  await release.click();
  await expect(releaseNote).toHaveValue("Tarikan lebih stabil");
  await releaseNote.clear();
  await modal.getByRole("button", { name: "Stance", exact: true }).click();
  await modal.getByRole("textbox", { name: "Stance" }).fill("Perbaiki posisi kaki");
  await saveEndNote.click();
  await expect(modal).toBeHidden();
  await page.reload();
  await expect(ends.nth(0).getByRole("term")).toHaveText(["Stance", "Aim"]);
  await expect(ends.nth(0)).toContainText("Perbaiki posisi kaki");
  await expect(ends.nth(1)).toContainText(secondNote);
});

test("practice notes can be added and edited from results and history", async ({ page }) => {
  await installFaults(page);
  await page.setViewportSize({ width: 320, height: 568 });
  const legacyEndText = "Catatan rambahan dari draf lama";
  await seedDraft(page, { ...draft, endNotes: [legacyEndText] });
  await resume(page);

  const activeNote = page.getByRole("dialog", { name: "Catatan rambahan 1", exact: true });
  await page.getByRole("button", { name: "Buka catatan rambahan" }).click();
  await activeNote.getByRole("button", { name: "Catatan tambahan", exact: true }).click();
  await expect(activeNote.getByRole("textbox", { name: "Catatan tambahan" })).toHaveValue(legacyEndText);
  await activeNote.getByRole("button", { name: "Tutup", exact: true }).click();
  await finish(page);

  const dialog = page.getByRole("dialog", { name: "Catatan latihan", exact: true });
  const self = dialog.getByRole("button", { name: "Catatan sendiri", exact: true });
  const coach = dialog.getByRole("button", { name: "Catatan pelatih", exact: true });
  const selfNote = dialog.getByRole("textbox", { name: "Catatan sendiri" });
  const coachNote = dialog.getByRole("textbox", { name: "Catatan pelatih" });
  const save = dialog.getByRole("button", { name: "Simpan", exact: true });
  const actions = page.getByRole("group", { name: "Tindakan hasil latihan" });
  const initialText = "Latihan fokus pada konsistensi";
  const coachText = "Jaga ritme setiap rambahan";
  await expect(actions.getByRole("button", { name: "Ulangi lagi", exact: true })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: legacyEndText })).toBeVisible();
  const before = await records(page);

  await actions.getByRole("button", { name: "Tambah catatan latihan" }).click();
  await self.click();
  await selfNote.fill(initialText);
  await coach.click();
  await coachNote.fill(coachText);
  await fault(page, "practices:put");
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("Catatan gagal disimpan");
  await expect(coachNote).toHaveValue(coachText);
  await self.click();
  await expect(selfNote).toHaveValue(initialText);
  expect(await records(page)).toEqual(before);

  await fault(page);
  await save.click();
  await expect(dialog).toBeHidden();
  await expect(actions.getByRole("term")).toHaveText(["Catatan sendiri", "Catatan pelatih"]);
  await expect(actions.getByRole("definition")).toHaveText([initialText, coachText]);
  const editFromResult = actions.getByRole("button", { name: "Edit catatan latihan" });
  await expect(editFromResult).toHaveText("Edit catatan");
  await editFromResult.click();
  await self.click();
  await expect(selfNote).toHaveValue(initialText);
  await selfNote.fill("Perhatikan konsistensi tarikan");
  await save.click();
  await expect(dialog).toBeHidden();
  await expect(actions.getByRole("definition")).toHaveText(["Perhatikan konsistensi tarikan", coachText]);

  await page.goto("/history?id=1");
  const editFromHistory = page.getByRole("button", { name: "Edit catatan latihan" });
  await editFromHistory.click();
  await coach.click();
  await coachNote.clear();
  await dialog.getByRole("button", { name: "Batal", exact: true }).click();
  await expect(page.getByRole("definition").filter({ hasText: coachText })).toBeVisible();

  await editFromHistory.click();
  await self.click();
  await expect(selfNote).toHaveValue("Perhatikan konsistensi tarikan");
  const finalSelf = "Tinjau konsistensi di sesi berikutnya";
  const finalCoach = "Pertahankan ritme hingga akhir";
  await selfNote.fill(finalSelf);

  const otherTab = await page.context().newPage();
  try {
    await otherTab.goto("/history?id=1");
    await otherTab.getByRole("button", { name: "Edit catatan latihan" }).click();
    const otherDialog = otherTab.getByRole("dialog", { name: "Catatan latihan", exact: true });
    await otherDialog.getByRole("button", { name: "Catatan pelatih", exact: true }).click();
    await otherDialog.getByRole("textbox", { name: "Catatan pelatih" }).fill(finalCoach);
    await otherDialog.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(otherDialog).toBeHidden();
  } finally {
    await otherTab.close();
  }

  await save.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("definition").filter({ hasText: finalCoach })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("definition").filter({ hasText: finalSelf })).toBeVisible();
  expect(await records(page)).toEqual({
    ...before,
    practices: [{
      ...before.practices[0],
      practiceNoteSections: { self: finalSelf, coach: finalCoach },
    }],
  });
});

test("hold shows exact aim feedback; box exit stays canceled; spatial misses survive reload", async ({ page }) => {
  await emptySession(page);
  const box = page.getByTestId("scoring-box");
  await box.scrollIntoViewIfNeeded();
  const bounds = (await box.boundingBox())!;
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };

  for (const outside of [
    { x: bounds.x - 5, y: center.y },
    { x: bounds.x + bounds.width + 5, y: center.y },
    { x: center.x, y: bounds.y - 5 },
    { x: center.x, y: bounds.y + bounds.height + 5 },
  ]) {
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.waitForTimeout(220);
    await expect(page.getByTestId("aim-reticle")).toBeVisible();
    await expect(page.getByTestId("aim-magnifier")).toBeVisible();
    await page.mouse.move(outside.x, outside.y);
    await expect(box).toHaveAttribute("data-aim-state", "canceled");
    await expect(page.getByText(/Bidikan dibatalkan — lepaskan/)).toBeVisible();
    await expect(page.getByTestId("aim-magnifier")).toHaveCount(0);
    await page.mouse.move(center.x, center.y);
    await expect(box).toHaveAttribute("data-aim-state", "canceled");
    await page.mouse.up();
    await expect(box).toHaveAttribute("data-aim-state", "ready");
    expect((await storedDraft(page)).ends[0][0].status).toBe("empty");
  }

  await placeArrow(page, 1.2, 1.05);
  const stored = await storedDraft(page);
  expect(stored.ends[0][0].status).toBe("miss");
  expect(stored.ends[0][0].x).toBeCloseTo(1.2, 4);
  expect(stored.ends[0][0].y).toBeCloseTo(1.05, 4);
  expect(stored.targetSnapshot.rings.every((ring: { score: number }) => ring.score >= 1)).toBe(true);
  await page.reload();
  await resume(page);
  expect((await storedDraft(page)).ends).toEqual(stored.ends);
});

test("board taps place overlapping arrows while selection is confined to Panahmu", async ({ page }) => {
  await emptySession(page);
  const box = page.getByTestId("scoring-box");
  const bounds = (await box.boundingBox())!;
  const center = { x: bounds.width / 2, y: bounds.height / 2 };

  await box.click({ position: center });

  expect((await storedDraft(page)).ends[0].map((entry: { status: string }) => entry.status))
    .toEqual(["hit", "empty", "empty"]);
  await expect(page.getByTestId("total-score")).toHaveText("6");
  await box.click({ position: center });

  expect((await storedDraft(page)).ends[0].map((entry: { status: string }) => entry.status))
    .toEqual(["hit", "hit", "empty"]);
  const dock = page.getByRole("region", { name: "Panahmu", exact: true });
  await expect(dock.getByText("Panah terpilih 3/3 · 1 tersedia")).toBeVisible();
  await expect(dock.getByRole("button", { name: "Panah 3, Belum dipasang", exact: true }))
    .toHaveAttribute("aria-pressed", "true");

  await dock.getByRole("button", { name: "Panah 1, Skor 6", exact: true }).click();
  await expect(dock.getByText("Panah terpilih 1/3 · 1 tersedia")).toBeVisible();
  const selected = await storedDraft(page);
  await box.click({ position: center });
  await expect(dock.getByRole("button", { name: "Panah 1, Skor 6", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  expect((await storedDraft(page)).ends).toEqual(selected.ends);

  await dock.getByRole("button", { name: "Panah 3, Belum dipasang", exact: true }).click();
  await box.click({ position: { x: bounds.width * (1.2 / 1.3 + 1) / 2, y: bounds.height / 2 } });

  const saved = await storedDraft(page);
  expect(saved.ends[0][2]).toMatchObject({ status: "miss" });
  expect(saved.ends[0][2].x).toBeCloseTo(1.2, 3);
  await expect(page.getByTestId("total-score")).toHaveText("12");
});

test("grouped arrows support selection, removal, reset cancellation, and end isolation", async ({ page }) => {
  await emptySession(page, 3, 2);
  await placeArrow(page);
  await placeArrow(page);
  const dock = page.getByRole("region", { name: "Panahmu", exact: true });
  const remove = dock.getByRole("button", { name: "Cabut", exact: true });
  const first = dock.getByRole("button", { name: "Panah 1, Skor 6", exact: true });
  await expect(dock.getByRole("button", { name: /Pilih panah (sebelumnya|berikutnya)/ })).toHaveCount(0);
  await expect(page.getByText("Keyboard: tombol arah", { exact: false })).toHaveCount(0);
  await expect(remove).toBeDisabled();
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await remove.click();
  await expect(page.getByTestId("scoring-box")).toBeFocused();
  let saved = await storedDraft(page);
  expect(saved.ends[0][0].status).toBe("empty");
  expect(saved.ends[0][1].status).toBe("hit");
  await page.getByRole("button", { name: "Panah 2, Skor 6", exact: true }).click();

  await page.getByRole("button", { name: "Reset rambahan", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Batal", exact: true }).click();
  expect((await storedDraft(page)).ends).toEqual(saved.ends);
  await page.getByRole("button", { name: "Reset rambahan", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset rambahan", exact: true }).click();
  saved = await storedDraft(page);
  expect(saved.ends[0].every((entry: { status: string }) => entry.status === "empty")).toBe(true);
  expect(saved.ends[1]).toEqual(emptyEnds({ endCount: 2, arrowCount: 3 })[1]);
  await expect(page.getByTestId("total-score")).toHaveText("0");
  await expect(page.getByText("3 tersedia")).toBeVisible();
  await expect(page.getByTestId("scoring-box")).toBeFocused();
  await expect(page.getByRole("button", { name: "Panah 1, Belum dipasang", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Lanjut", exact: true })).toBeDisabled();
});

test("magnifier changes sides without shifting the impact point", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await emptySession(page, 2);
  const box = page.getByTestId("scoring-box");
  await box.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 90));
  const bounds = (await box.boundingBox())!;
  const x = bounds.x + bounds.width / 2;

  for (const [index, y] of [bounds.y + 20, bounds.y + bounds.height - 20].entries()) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(220);
    const reticle = (await page.getByTestId("aim-reticle").boundingBox())!;
    const lens = (await page.getByTestId("aim-magnifier").boundingBox())!;
    expect(reticle.x + reticle.width / 2).toBeCloseTo(x, 1);
    expect(reticle.y + reticle.height / 2).toBeCloseTo(y, 1);
    expect(lens.x).toBeGreaterThanOrEqual(8);
    expect(lens.x + lens.width).toBeLessThanOrEqual(382);
    expect(lens.y).toBeGreaterThanOrEqual(8);
    expect(lens.y + lens.height).toBeLessThanOrEqual(836);
    if (index === 0) expect(lens.y).toBeGreaterThan(y);
    else expect(lens.y + lens.height).toBeLessThan(y);
    await page.screenshot({ path: `test-results/scoring-aim-${index}.png` });
    await expect(box).toHaveAttribute("data-aim-state", "aiming");
    await page.mouse.move(bounds.x - 5, y);
    await expect(box).toHaveAttribute("data-aim-state", "canceled");
    await page.screenshot({ path: "test-results/scoring-cancel.png" });
    await page.mouse.up();
  }
});

test("settings changes preserve the active snapshot and recorded miss positions in history", async ({ page }) => {
  await emptySession(page, 2);
  await placeArrow(page, 1.2, 0.5);
  await placeArrow(page);
  const session = await storedDraft(page);
  await page.goto("/setting?tab=target");
  await page.getByRole("button", { name: "Ring 1–10", exact: true }).click();
  await page.getByRole("button", { name: "Pakai untuk latihan", exact: true }).click();
  await page.goto("/");
  await resume(page);
  expect((await storedDraft(page)).targetSnapshot).toEqual(session.targetSnapshot);

  await finish(page);
  await expect(page.getByRole("heading", { name: "Hasil Latihan", level: 1 })).toBeVisible();
  await expect(page.getByText("Pilihan skor target", { exact: true })).toHaveCount(0);
  const actions = page.getByRole("group", { name: "Tindakan hasil latihan" });
  const restart = actions.getByRole("button", { name: "Ulangi lagi", exact: true });
  const neighbors = await actions.evaluate((group) => [
    group.previousElementSibling?.getAttribute("aria-labelledby"),
    group.nextElementSibling?.getAttribute("aria-labelledby"),
  ]);
  expect(neighbors).toEqual(["result-heading", "ends-heading"]);
  const missNote = page.getByText(/Miss ditampilkan pada posisi/);
  await expect(missNote).toHaveCount(0);
  const practice = (await records(page)).practices[0];
  expect(practice.ends).toEqual(session.ends);
  expect(practice.userScores).toEqual([[0, 6]]);
  await restart.click();
  await expect(page.getByRole("heading", { name: "Siapkan latihan" })).toBeVisible();
  await page.goto(`/history?id=${practice.id}`);
  await expect(page.locator('[data-arrow-id="1:1"]')).toBeVisible();
  await expect(page.getByText("Pilihan skor target", { exact: true })).toBeVisible();
  await expect(missNote).toHaveCount(0);
});

test("keyboard entry and reduced motion complete a session without numeric inputs", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await emptySession(page, 2);
  const box = page.getByTestId("scoring-box");
  await box.focus();
  await page.keyboard.press("Enter");
  await box.focus();
  for (let step = 0; step < 31; step++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");

  const session = await storedDraft(page);
  expect(session.ends[0].map((entry: { status: string }) => entry.status)).toEqual(["hit", "miss"]);
  await expect(page.getByRole("radio")).toHaveCount(0);
  await finish(page);
  await expect(page.getByRole("heading", { name: "Hasil Latihan", exact: true })).toBeVisible();
});

test("unavailable WebGL uses a neutral marker while keeping target input usable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, ...args) {
      return type === "webgl2" ? null : Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await emptySession(page, 1);
  const slot = page.getByRole("button", { name: "Panah 1, Belum dipasang", exact: true });
  const placeholder = slot.locator(".dock-arrow-dot");

  await expect(placeholder).toBeVisible();
  await expect(placeholder).toHaveAttribute("aria-hidden", "true");

  await placeArrow(page);

  await expect(placeholder).toHaveCount(0);
  await expect(page.getByTestId("total-score")).toHaveText("6");
  await expect(page.getByRole("button", { name: "Panah 1, Skor 6", exact: true })).toBeVisible();
  await expect(page.getByTestId("scoring-box").locator("[data-arrow-id]")).toHaveCount(1);
});

test("saving an arrow style in another tab does not interrupt a held aim", async ({ context, page }) => {
  await emptySession(page, 1);
  const box = page.getByTestId("scoring-box");
  const surface = page.locator(".scoring-surface");
  await expect(surface).toHaveAttribute("data-arrow-renderer", "ready");

  const editor = await context.newPage();
  await editor.goto("/arrow-editor");
  await editor.getByRole("combobox", { name: "Batang", exact: true }).selectOption("carbon");
  const saveStyle = editor.getByRole("button", { name: "Simpan", exact: true });
  const initial = await storedDraft(page);

  await page.bringToFront();
  await box.scrollIntoViewIfNeeded();
  const bounds = (await box.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await expect(box).toHaveAttribute("data-aim-state", "aiming");

  // Keep the scoring tab in focus while the editor commits its draft.
  await saveStyle.evaluate((button: HTMLButtonElement) => button.click());
  await expect(editor.getByText("Gaya panah tersimpan.")).toBeVisible();
  await expect(box).toHaveAttribute("data-aim-state", "aiming");
  expect(await storedDraft(page)).toEqual(initial);

  await page.mouse.up();

  await expect(page.getByTestId("total-score")).toHaveText("6");
  await expect(surface.locator("canvas.target-arrow-canvas")).toHaveCount(1);
});

test("draft write failure keeps the old draft and supports explicit retry", async ({ page }) => {
  await emptySession(page, 1);
  const before = await storedDraft(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    (window as typeof window & { failDraft?: boolean }).failDraft = true;
    Storage.prototype.setItem = function (key, value) {
      if (key === "endSession" && (window as typeof window & { failDraft?: boolean }).failDraft) {
        throw new DOMException("Synthetic write failure", "QuotaExceededError");
      }
      original.call(this, key, value);
    };
  });
  await placeArrow(page);

  await expect(page.getByTestId("total-score")).toHaveText("6");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Gagal menyimpan draft");
  expect(await storedDraft(page)).toEqual(before);
  await page.evaluate(() => { (window as typeof window & { failDraft?: boolean }).failDraft = false; });
  await page.getByRole("button", { name: "Coba simpan draft lagi" }).click();
  expect((await storedDraft(page)).ends[0][0].status).toBe("hit");
});

test("responsive scoring keeps all twelve slots reachable", async ({ page }) => {
  await emptySession(page, 12);
  await expect(page.locator('[data-arrow-renderer="ready"]')).toBeVisible();
  for (const width of [320, 360, 390, 430, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const last = page.getByRole("button", { name: "Panah 12, Belum dipasang", exact: true });
    await last.scrollIntoViewIfNeeded();
    await last.click();
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("scoring-box").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/scoring-${width}.png`, fullPage: true });
  }
});

test("legacy conversion write failure preserves the original draft and reports both warnings", async ({ page }) => {
  await seedDraft(page, legacyDraft);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "endSession") throw new DOMException("Synthetic failure", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await resume(page);

  const warning = page.getByRole("main").getByRole("alert");
  await expect(warning).toContainText("Gagal menyimpan draft");
  await expect(warning).toContainText("Periksa slot nol");
  expect(await storedDraft(page)).toEqual(legacyDraft);
});

test("new sessions read newer settings from another tab without overwriting them", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mulai latihan" })).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/setting?tab=target");
  await expect(other.getByRole("button", { name: "Pakai untuk latihan", exact: true })).toBeEnabled();
  await other.getByLabel("Skor ring 1", { exact: true }).fill("25");
  await other.getByRole("button", { name: "Pakai untuk latihan", exact: true }).click();
  await expect(other.getByRole("status")).toContainText("berhasil disimpan");
  await other.close();

  await page.getByRole("button", { name: "Mulai latihan" }).click();

  expect((await storedDraft(page)).targetSnapshot.rings[0].score).toBe(25);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("targetSettings")!).rings[0].score)).toBe(25);
});

test("damaged spatial history reports an error without discarding the record", async ({ page }) => {
  await seedDraft(page);
  await resume(page);
  await finish(page);
  await expect(page.getByRole("heading", { name: "Hasil Latihan", exact: true })).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("ArcherScoreDB");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction("practices", "readwrite");
      const store = transaction.objectStore("practices");
      store.get(1).onsuccess = (event) => {
        const record = (event.target as IDBRequest).result;
        record.ends[0][0].score = 99;
        store.put(record);
      };
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onerror = () => { database.close(); reject(transaction.error); };
    };
  }));

  await page.goto("/history?id=1");

  await expect(page.getByRole("heading", { name: "Gagal Memuat Riwayat" })).toBeVisible();
  expect((await records(page)).practices[0].ends?.[0][0]).toMatchObject({ score: 99 });
});
