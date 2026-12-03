import { expect, test } from "@playwright/test";

test("target editor validates positive scores and persists color and geometry", async ({ page }) => {
  await page.goto("/setting");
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
  await page.goto("/setting");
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
  await page.goto("/setting");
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
  await page.getByRole("link", { name: "Kembali ke latihan" }).click();

  await expect(page.getByRole("heading", { name: "Indoor 30", exact: true })).toBeVisible();
  await expect(page.getByText(/Maks\. 35 per panah/)).toBeVisible();

  await page.goto("/setting");
  await presets.selectOption({ label: "Indoor 30" });
  await expect(score).toHaveValue("30");
});
