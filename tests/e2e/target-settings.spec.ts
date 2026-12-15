import { expect, test } from "@playwright/test";
import { draft, finish, placeArrow, records, resume, seedDraft, storedDraft } from "./helpers";

test("settings tabs preserve edits and support keyboard and browser navigation", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/setting");
  const tabs = page.getByRole("tablist", { name: "Kelompok pengaturan" });
  const scoring = tabs.getByRole("tab", { name: "Scoring" });
  const display = tabs.getByRole("tab", { name: "Tampilan" });
  const target = tabs.getByRole("tab", { name: "Target" });

  await expect(scoring).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  await scoring.focus();
  await scoring.press("ArrowRight");
  await expect(display).toBeFocused();
  await expect(scoring).toHaveAttribute("aria-selected", "true");
  await display.press("Enter");
  await expect(page.getByRole("tabpanel", { name: "Tampilan" })).toBeVisible();

  await display.press("End");
  await expect(target).toBeFocused();
  await target.press("Space");
  await expect(page).toHaveURL("/setting?tab=target");
  await expect(page.getByRole("tab", { selected: true })).toHaveText("Target");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  const score = page.getByLabel("Skor ring 1", { exact: true });
  await score.fill("25");

  await page.goBack();
  await expect(page.getByRole("tabpanel", { name: "Tampilan" })).toBeVisible();
  await page.goForward();
  await expect(score).toHaveValue("25");
  await page.reload();
  await expect(target).toHaveAttribute("aria-selected", "true");
  await expect(score).toHaveValue("6");
});

test("target editor validates positive scores and persists color and geometry", async ({ page }) => {
  await page.goto("/setting?tab=target");
  const score = page.getByLabel("Skor ring 1", { exact: true });
  await score.fill("0");
  await expect(page.getByRole("button", { name: "Pakai untuk latihan", exact: true })).toBeDisabled();
  await score.fill("25");
  const color = page.getByLabel("Warna ring 1", { exact: true });
  await color.fill("#d8b578");
  await page.getByRole("button", { name: "Tambah ring" }).click();
  await page.getByRole("button", { name: "Pakai untuk latihan", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("berhasil disimpan");
  await page.reload();

  await expect(score).toHaveValue("25");
  await page.screenshot({ path: "test-results/scoring-settings.png", fullPage: true });
  await expect(color).toHaveValue("#d8b578");
  await expect(page.locator(".target-ring")).toHaveCount(7);
  await score.fill("8");
  await page.getByRole("button", { name: "Batalkan perubahan" }).click();
  await expect(score).toHaveValue("25");
});

test("invalid saved target settings remain intact and save errors are visible", async ({ page }) => {
  await page.goto("/setting?tab=target");
  await page.evaluate(() => localStorage.setItem("targetSettings", "damaged"));
  await page.reload();
  await expect(page.getByRole("status")).toContainText("tidak dapat dibaca");
  expect(await page.evaluate(() => localStorage.getItem("targetSettings"))).toBe("damaged");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Synthetic failure", "SecurityError"); };
  });
  await page.getByRole("button", { name: "Pakai untuk latihan", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Gagal menyimpan target");
});

test("custom presets can be saved, copied, and updated independently of the active target", async ({ page }) => {
  await page.goto("/setting?tab=target");
  const score = page.getByLabel("Skor ring 1", { exact: true });
  const name = page.getByLabel("Nama preset", { exact: true });
  const presets = page.getByRole("combobox", { name: "Preset tersimpan", exact: true });
  const saveNew = page.getByRole("button", { name: "Simpan sebagai preset baru" });
  const update = page.getByRole("button", { name: "Perbarui preset" });
  const useForPractice = page.getByRole("button", { name: "Pakai untuk latihan", exact: true });

  await score.fill("12");
  await expect(saveNew).toBeDisabled();
  await useForPractice.click();
  await expect(page.getByRole("status")).toContainText("latihan baru");
  await expect(presets).toHaveCount(0);

  await score.fill("25");
  await name.fill("Target indoor");
  await saveNew.click();
  await expect(page.getByRole("status")).toContainText("Preset baru berhasil disimpan");

  await score.fill("40");
  await name.fill("Target outdoor");
  await saveNew.click();
  await expect(page.getByRole("status")).toContainText("Preset baru berhasil disimpan");
  await page.reload();

  await expect(presets.locator("option")).toHaveCount(3);
  await expect(score).toHaveValue("12");

  await presets.selectOption({ label: "Target indoor" });
  await expect(score).toHaveValue("25");
  await score.fill("30");
  await name.fill("Indoor 30");
  await update.click();
  await expect(page.getByRole("status")).toContainText("Preset berhasil diperbarui");
  await page.reload();

  await expect(presets.locator("option")).toHaveCount(3);
  await expect(score).toHaveValue("12");
  await presets.selectOption({ label: "Target outdoor" });
  await expect(score).toHaveValue("40");
  await presets.selectOption({ label: "Indoor 30" });
  await expect(score).toHaveValue("30");

  await score.fill("35");
  await useForPractice.click();
  await page.getByRole("banner").getByRole("link", { name: "Panara", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Indoor 30", exact: true })).toBeVisible();
  await expect(page.getByText(/Maks\. 35 per panah/)).toBeVisible();

  await page.goto("/setting?tab=target");
  await presets.selectOption({ label: "Indoor 30" });
  await expect(score).toHaveValue("30");
});

test("setup applies a saved target preset directly and remembers it", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  const change = page.getByRole("button", { name: "Ubah target" });
  const picker = page.getByRole("dialog", { name: "Pilih target" });
  const activeTarget = page.getByRole("region", { name: "Target aktif" });

  await change.press("Enter");
  await expect(picker.getByRole("button", { name: "Tutup" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(change).toBeFocused();

  await change.click();
  await picker.getByRole("link", { name: "Tambah preset" }).click();
  await expect(page.getByRole("tab", { name: "Target", selected: true })).toBeVisible();
  const name = page.getByLabel("Nama preset", { exact: true });
  const score = page.getByLabel("Skor ring 1", { exact: true });
  const save = page.getByRole("button", { name: "Simpan sebagai preset baru" });
  await name.fill("Target outdoor");
  await score.fill("40");
  await save.click();
  await name.fill("Target indoor");
  await score.fill("25");
  await page.getByLabel("Warna ring 1", { exact: true }).fill("#187f77");
  await save.click();
  await page.goBack();

  await change.click();
  const indoor = picker.getByRole("button", { name: /Target indoor/ });
  const preview = picker.getByRole("listitem").filter({ hasText: "Target indoor" })
    .getByTestId("target-board");
  await expect(picker.getByRole("button", { name: /Target outdoor/ })).toBeVisible();
  await expect(preview).toBeVisible();
  await expect(preview.locator('[data-ring-id="ring-1"]')).toHaveCSS("background-color", "rgb(24, 127, 119)");
  await indoor.press("Enter");
  await expect(picker).toBeHidden();
  await expect(change).toBeFocused();
  await expect(activeTarget).toContainText("Maks. 25 per panah");
  await expect(activeTarget.getByText("500", { exact: true })).toBeVisible();
  expect(await storedDraft(page)).toBeNull();

  await page.reload();
  await expect(activeTarget.getByRole("heading", { name: "Target indoor" })).toBeVisible();
  await change.click();
  await expect(indoor).toHaveAttribute("aria-current", "true");
  await picker.getByRole("button", { name: "Tutup" }).click();
  await page.getByRole("button", { name: "Mulai latihan" }).click();
  expect((await storedDraft(page)).targetSnapshot.rings[0].score).toBe(25);
});

test("setup keeps the active target when saving a preset choice fails", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "targetSettings") throw new DOMException("Synthetic failure", "QuotaExceededError");
      setItem.call(this, key, value);
    };
  });

  await page.getByRole("button", { name: "Ubah target" }).click();
  const picker = page.getByRole("dialog", { name: "Pilih target" });
  await picker.getByRole("button", { name: /Ring 1–10/ }).click();

  await expect(picker.getByRole("alert")).toContainText("Gagal menyimpan pilihan target");
  await picker.getByRole("button", { name: "Tutup" }).click();
  await expect(page.getByRole("region", { name: "Target aktif" })).toContainText("Maks. 6 per panah");
});

test.describe("removing a saved target preset on a phone", () => {
  test.use({ hasTouch: true, isMobile: true });

  for (const [width, height, theme] of [[320, 568, "light"], [390, 844, "dark"]] as const) {
    test(`preserves the active target at ${width} × ${height} in ${theme} mode`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/setting?tab=target");

      const presets = page.getByRole("combobox", { name: "Preset tersimpan" });
      const name = page.getByLabel("Nama preset", { exact: true });
      const score = page.getByLabel("Skor ring 1", { exact: true });
      const save = page.getByRole("button", { name: "Simpan sebagai preset baru" });
      const remove = page.getByRole("button", { name: "Hapus preset", exact: true });
      const dialog = page.getByRole("dialog", { name: "Hapus preset target?" });

      await name.fill("Target indoor");
      await score.fill("25");
      await save.tap();
      await page.getByRole("button", { name: "Pakai untuk latihan", exact: true }).tap();
      await name.fill("Target outdoor");
      await save.tap();

      await presets.selectOption({ label: "Target indoor" });
      await score.fill("30");
      await remove.tap();
      await expect(dialog).toContainText("Target indoor");
      await dialog.getByRole("button", { name: "Batal", exact: true }).tap();
      await expect(dialog).toBeHidden();
      await expect(remove).toBeFocused();
      await expect(score).toHaveValue("30");

      await remove.tap();
      await dialog.getByRole("button", { name: "Ya, hapus", exact: true }).tap();

      await expect(dialog).toBeHidden();
      await expect(page.getByRole("heading", { name: "Pilihan target" })).toBeFocused();
      await expect(presets).toHaveValue("");
      await expect(score).toHaveValue("30");
      await expect(presets.locator("option")).toHaveText(["Pilih preset", "Target outdoor"]);
      await expect(page.getByRole("status")).toHaveText("Preset berhasil dihapus.");

      await page.goto("/");
      const active = page.getByRole("region", { name: "Target aktif" });
      await expect(active.getByRole("heading", { name: "Target indoor" })).toBeVisible();
      await expect(active).toContainText("Maks. 25 per panah");
      await page.getByRole("button", { name: "Ubah target" }).tap();

      const picker = page.getByRole("dialog", { name: "Pilih target" });
      await expect(picker.getByRole("button", { name: /Target indoor/ })).toHaveCount(0);
      await expect(picker.getByRole("button", { name: /Target outdoor/ })).toBeVisible();
      await expect(picker.getByRole("button", { name: /Ring 1–10/ })).toBeVisible();
    });
  }
});

test("preset deletion can be retried and a stale editor cannot restore it", async ({ page, context }) => {
  await page.goto("/setting?tab=target");
  await page.getByLabel("Nama preset", { exact: true }).fill("Target tes");
  await page.getByRole("button", { name: "Simpan sebagai preset baru" }).click();

  const otherTab = await context.newPage();
  await otherTab.goto("/setting?tab=target");
  const otherPresets = otherTab.getByRole("combobox", { name: "Preset tersimpan" });
  await otherPresets.selectOption({ label: "Target tes" });

  await page.evaluate(() => {
    const removeItem = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (key) {
      if (key.startsWith("targetPreset:")) {
        Storage.prototype.removeItem = removeItem;
        throw new DOMException("Synthetic failure", "SecurityError");
      }
      removeItem.call(this, key);
    };
  });

  await page.getByRole("button", { name: "Hapus preset", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Hapus preset target?" });
  await dialog.getByRole("button", { name: "Ya, hapus", exact: true }).click();

  await expect(dialog).toContainText("Preset belum berhasil dihapus");
  expect(await page.evaluate(() => Object.keys(localStorage)
    .filter((key) => key.startsWith("targetPreset:")))).toHaveLength(1);

  await dialog.getByRole("button", { name: "Coba lagi", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("combobox", { name: "Preset tersimpan" })).toHaveCount(0);

  await otherTab.getByRole("button", { name: "Perbarui preset", exact: true }).click();

  await expect(otherTab.getByRole("status")).toContainText("Preset sudah dihapus");
  await expect(otherPresets).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Preset tersimpan" })).toHaveCount(0);
});

test("a scoring session keeps its pass threshold through resume and history", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/setting");
  const settings = page.getByRole("region", { name: "Scoring", exact: true });
  const threshold = settings.getByRole("spinbutton", { name: "Batas lulus (%)", exact: true });
  const save = settings.getByRole("button", { name: "Simpan", exact: true });

  await expect(page.getByRole("heading", { name: "Pengaturan", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pengaturan target", level: 2 })).toHaveCount(0);
  await expect(threshold).toHaveValue("50");

  await page.evaluate(() => localStorage.setItem("scoringPassThreshold", "65"));
  await page.reload();
  await expect(threshold).toHaveValue("65");

  await threshold.fill("101");
  await expect(save).toBeDisabled();
  await threshold.fill("75");
  await save.click();
  await expect(settings.getByRole("status")).toContainText("Batas lulus berhasil disimpan");
  await page.reload();

  await expect(threshold).toHaveValue("75");

  await page.evaluate(() => localStorage.setItem("setup", JSON.stringify({
    schemaVersion: 2, title: "Uji batas lulus", distance: 8, endCount: 1, arrowCount: 2,
  })));
  await page.getByRole("banner").getByRole("link", { name: "Panara", exact: true }).click();
  const title = page.getByLabel("Nama sesi (opsional)");
  await expect(title).toHaveValue("");
  await title.fill("Uji batas lulus");
  await page.getByRole("button", { name: "Mulai latihan" }).click();

  expect((await storedDraft(page)).passThreshold).toEqual({ type: "percentage", value: 75 });

  const otherTab = await context.newPage();
  await otherTab.goto("/setting");
  const otherSettings = otherTab.getByRole("region", { name: "Scoring", exact: true });
  await otherSettings.getByRole("spinbutton", { name: "Batas lulus (%)", exact: true }).fill("40");
  await otherSettings.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(otherSettings.getByRole("status")).toContainText("berhasil disimpan");
  await otherTab.close();

  await page.reload();
  await resume(page);
  await placeArrow(page);
  await placeArrow(page, 1.2, 0);
  await finish(page);

  const result = page.getByRole("region", { name: "Hasil Latihan" });
  await expect(result).toContainText("50.0%");
  await expect(result).toContainText("Batas lulus 75%");
  await expect(result).toContainText("Coba lagi");

  await page.getByRole("button", { name: "Ulangi lagi", exact: true }).click();
  await expect(title).toHaveValue("");

  await page.goto("/history");
  const historyItem = page.getByRole("link", { name: "Lihat detail Uji batas lulus" });
  await expect(historyItem).toContainText("Coba lagi");
  await historyItem.click();
  await expect(page.getByText("Batas lulus 75%")).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Mulai latihan" }).click();
  expect((await storedDraft(page)).passThreshold).toEqual({ type: "percentage", value: 40 });
});

test("fixed points gate Scoring setup and stay with the session", async ({ page, context }) => {
  await page.goto("/setting");
  const settings = page.getByRole("region", { name: "Scoring", exact: true });
  const type = settings.getByRole("combobox", { name: "Jenis batas lulus" });
  const points = settings.getByRole("spinbutton", { name: "Batas lulus (poin)" });
  const save = settings.getByRole("button", { name: "Simpan", exact: true });

  await type.selectOption("points");
  await points.fill("-1");
  await expect(save).toBeDisabled();
  await points.fill("120");
  await expect(save).toBeEnabled();
  await points.fill("12");
  await save.click();
  await expect(settings.getByRole("status")).toContainText("berhasil disimpan");
  await page.reload();

  await expect(type).toHaveValue("points");
  await expect(points).toHaveValue("12");
  await page.evaluate(() => localStorage.setItem("setup", JSON.stringify({
    schemaVersion: 2, title: "", distance: 8, endCount: 1, arrowCount: 1,
  })));
  await page.goto("/");
  const start = page.getByRole("button", { name: "Mulai latihan" });

  await expect(page.getByText("Batas lulus 12 poin", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Skor maksimal di bawah batas lulus");
  await expect(start).toBeDisabled();
  expect(await storedDraft(page)).toBeNull();

  await page.getByRole("radio", { name: "Latihan", exact: true }).check();
  await expect(page.getByText("Batas lulus 12 poin", { exact: true })).toHaveCount(0);
  await expect(start).toBeEnabled();
  await page.getByRole("radio", { name: "Scoring", exact: true }).check();
  await expect(start).toBeDisabled();
  await page.getByRole("button", { name: "Tambah panah", exact: true }).click();
  await expect(start).toBeEnabled();
  await page.getByLabel("Nama sesi (opsional)").fill("Uji poin tetap");
  await start.click();

  expect((await storedDraft(page)).passThreshold).toEqual({ type: "points", value: 12 });
  const settingsTab = await context.newPage();
  await settingsTab.goto("/setting");
  const otherSettings = settingsTab.getByRole("region", { name: "Scoring", exact: true });
  await otherSettings.getByRole("combobox", { name: "Jenis batas lulus" }).selectOption("percentage");
  await otherSettings.getByRole("spinbutton", { name: "Batas lulus (%)" }).fill("100");
  await otherSettings.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(otherSettings.getByRole("status")).toContainText("berhasil disimpan");
  await settingsTab.close();

  await page.reload();
  await resume(page);
  await placeArrow(page);
  await placeArrow(page);
  await finish(page);

  const result = page.getByRole("region", { name: "Hasil Latihan" });
  await expect(result).toContainText("Batas lulus 12 poin");
  await expect(result.getByText("Lulus", { exact: true })).toBeVisible();
  expect((await records(page)).practices[0].passThreshold).toEqual({ type: "points", value: 12 });

  await page.goto("/history");
  await page.getByRole("link", { name: "Lihat detail Uji poin tetap" }).click();
  await expect(page.getByText("Batas lulus 12 poin", { exact: true })).toBeVisible();
});

test("disabling arrow models uses dots across scoring, results, history, and share", async ({ page, context }) => {
  await page.addInitScript(() => {
    const state = window as typeof window & { webGLAttempts: number };
    state.webGLAttempts = 0;
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, ...args) {
      if (type === "webgl2" || type === "webgl") state.webGLAttempts += 1;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof getContext;
  });
  const webGLAttempts = () => page.evaluate(() => (window as typeof window & { webGLAttempts: number }).webGLAttempts);
  await seedDraft(page, { ...draft, ends: [[draft.ends[0][0], { id: "1:2", status: "empty" }]] });
  await resume(page);

  const board = page.getByTestId("scoring-box");
  const surface = page.locator(".scoring-surface");
  const ends = page.getByRole("region", { name: "Rincian Rambahan" });
  await expect(surface).toHaveAttribute("data-arrow-renderer", "ready");

  const settingsTab = await context.newPage();
  await settingsTab.goto("/setting?tab=tampilan");
  const toggle = settingsTab.getByRole("switch", { name: "Model panah 3D" });
  await expect(toggle).toBeChecked();
  await settingsTab.getByText("Model panah 3D", { exact: true }).click();

  await expect(surface).toHaveAttribute("data-arrow-display", "dots");
  await expect(surface.locator("canvas")).toHaveCount(0);

  await page.reload();
  await resume(page);
  await expect(surface).toHaveAttribute("data-arrow-display", "dots");
  await expect(surface.locator(".dock-arrow-dot")).toBeVisible();

  await placeArrow(page, 1.2, 0);

  await expect(board.locator('[data-arrow-status="hit"]')).toHaveCount(1);
  await expect(board.locator('[data-arrow-status="miss"]')).toHaveCount(1);
  expect(await webGLAttempts()).toBe(0);

  await finish(page);

  await expect(ends).toHaveAttribute("data-arrow-display", "dots");
  await expect(ends.locator("[data-arrow-id]")).toHaveCount(2);
  expect(await webGLAttempts()).toBe(0);
  const saved = await records(page);
  expect(saved.practices).toHaveLength(1);
  expect(saved.practices[0]).not.toHaveProperty("showArrowModels");

  await page.goto("/history?id=1");

  await expect(ends).toHaveAttribute("data-arrow-display", "dots");
  await expect(ends.locator("[data-arrow-id]")).toHaveCount(2);
  expect(await webGLAttempts()).toBe(0);

  await page.getByRole("link", { name: "Bagikan Hasil" }).click();

  const posterDots = page.getByRole("checkbox", { name: "Gunakan titik" });
  await expect(posterDots).toBeChecked();
  await expect(posterDots).toBeEnabled();
  expect(await webGLAttempts()).toBe(0);

  await posterDots.uncheck();

  await expect.poll(webGLAttempts).toBeGreaterThan(0);
  await expect(toggle).not.toBeChecked();

  await page.reload();

  await expect(posterDots).toBeChecked();
  expect(await webGLAttempts()).toBe(0);

  await settingsTab.reload();
  await expect(toggle).not.toBeChecked();
  await toggle.press("Space");

  await expect(posterDots).toBeEnabled();
  await expect(posterDots).not.toBeChecked();
  await expect.poll(webGLAttempts).toBeGreaterThan(0);

  await posterDots.check();
  await expect(toggle).toBeChecked();

  await page.goto("/history?id=1");
  await expect(ends).toHaveAttribute("data-arrow-renderer", "ready");

  await toggle.press("Space");

  await expect(ends).toHaveAttribute("data-arrow-display", "dots");
  await expect(ends.locator("canvas")).toHaveCount(0);
  await expect(ends.locator("[data-arrow-id]")).toHaveCount(2);

  await toggle.press("Space");

  await expect(ends).toHaveAttribute("data-arrow-renderer", "ready");
  expect(await records(page)).toEqual(saved);
});
