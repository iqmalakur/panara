import { expect, test, type Page } from "@playwright/test";
import { draft, fault, finish, installFaults, records, resume, seedDraft } from "./helpers";

async function openScoringHistory(page: Page) {
  await seedDraft(page, { ...draft, passThreshold: { type: "points", value: 7 } });
  await resume(page);
  await finish(page);
  await expect(page.getByRole("region", { name: "Hasil Latihan" })).toBeVisible();
  await page.goto("/history");
  await page.getByRole("link", { name: "Lihat detail Latihan uji" }).click();
}

async function openEditor(page: Page) {
  await page.getByRole("tab", { name: "Kelola hasil" }).click();
  const panel = page.getByRole("tabpanel", { name: "Kelola hasil" });
  await panel.getByRole("button", { name: "Koreksi batas lulus" }).click();
  return panel.getByRole("form", { name: "Koreksi batas lulus" });
}

test("corrects the pass threshold and keeps the original record and every correction", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await installFaults(page);
  await openScoringHistory(page);
  const initialRecords = await records(page);
  const result = page.getByRole("region", { name: "Hasil Latihan" });
  const notes = page.getByRole("tab", { name: "Catatan" });
  const manage = page.getByRole("tab", { name: "Kelola hasil" });
  const managePanel = page.getByRole("tabpanel", { name: "Kelola hasil" });

  await expect(result.getByText("Batas lulus 7 poin", { exact: true })).toBeVisible();
  await expect(result.getByText("Coba lagi", { exact: true })).toBeVisible();
  await expect(result.getByText("Dikoreksi")).toHaveCount(0);
  await expect(notes).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Catatan" })).toBeVisible();
  await expect(managePanel).toHaveCount(0);

  await notes.focus();
  await notes.press("ArrowRight");
  await expect(manage).toBeFocused();
  await expect(manage).toHaveAttribute("aria-selected", "true");
  await expect(managePanel).toBeVisible();

  const form = await openEditor(page);
  const type = form.getByRole("combobox", { name: "Jenis batas lulus" });
  const threshold = form.getByRole("spinbutton", { name: "Batas lulus (poin)" });
  const reason = form.getByRole("textbox", { name: "Alasan koreksi" });
  const save = form.getByRole("button", { name: "Simpan koreksi" });

  await expect(type).toBeFocused();
  await threshold.fill("13");
  await reason.fill("Batas sesi ini seharusnya 50%.");
  await expect(threshold).toHaveAttribute("aria-invalid", "true");
  await expect(save).toBeDisabled();
  await type.selectOption("percentage");
  await form.getByRole("spinbutton", { name: "Batas lulus (%)" }).fill("50");

  await expect(form.getByText("Batas lulus 7 poin menjadi 50%", { exact: true })).toBeVisible();
  await expect(form.getByText("Coba lagi menjadi Lulus · Skor 6 / 12", { exact: true })).toBeVisible();

  await fault(page, "thresholdCorrections:add");
  await save.click();
  await expect(form.getByRole("alert")).toContainText("Koreksi belum tersimpan");
  await expect(result.getByText("Batas lulus 7 poin", { exact: true })).toBeVisible();

  await fault(page);
  await save.click();
  await expect(managePanel.getByRole("status")).toHaveText("Koreksi tersimpan.");
  await expect(result.getByText("Lulus", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Kembali ke Riwayat" }).click();
  const row = page.getByRole("link", { name: "Lihat detail Latihan uji" });
  await expect(row).toContainText("Lulus");
  await row.click();
  await page.reload();
  await expect(result.getByText("Batas lulus 50%", { exact: true })).toBeVisible();
  await expect(result.getByText("Dikoreksi")).toBeVisible();
  await expect(result.getByRole("button", { name: /Dikoreksi|Koreksi batas lulus/ })).toHaveCount(0);

  await expect(notes).toHaveAttribute("aria-selected", "true");
  await manage.click();
  const editAgain = managePanel.getByRole("button", { name: "Koreksi batas lulus" });
  await expect(managePanel.getByText("Batas awal 7 poin", { exact: true })).toBeVisible();

  await editAgain.click();
  await type.selectOption("points");
  await threshold.fill("7");
  await reason.fill("Kembalikan ke batas awal.");
  await expect(form.getByText("Lulus menjadi Coba lagi · Skor 6 / 12", { exact: true })).toBeVisible();
  await save.click();
  await expect(result.getByText("Coba lagi", { exact: true })).toBeVisible();

  await expect(editAgain).toBeFocused();
  const corrections = managePanel.getByRole("listitem");
  await expect(corrections).toHaveCount(2);
  await expect(corrections.first()).toContainText("Kembalikan ke batas awal.");
  await expect(corrections.last()).toContainText("Batas sesi ini seharusnya 50%.");
  await notes.click();
  await expect(editAgain).toHaveCount(0);
  await expect(corrections).toHaveCount(0);
  expect(await records(page)).toEqual(initialRecords);
});

test("prevents a second tab from saving a correction based on an outdated threshold", async ({ page, context }) => {
  await openScoringHistory(page);
  const second = await context.newPage();
  await second.goto(page.url());

  const firstForm = await openEditor(page);
  const secondForm = await openEditor(second);
  await secondForm.getByRole("spinbutton").fill("5");
  await secondForm.getByRole("textbox", { name: "Alasan koreksi" }).fill("Batas dari tab kedua.");
  await firstForm.getByRole("spinbutton").fill("6");
  await firstForm.getByRole("textbox", { name: "Alasan koreksi" }).fill("Batas yang dipakai sesi ini.");
  await firstForm.getByRole("button", { name: "Simpan koreksi" }).click();

  await expect(secondForm.getByRole("alert")).toContainText("Batas lulus sudah berubah.");
  await expect(secondForm.getByRole("button", { name: "Simpan koreksi" })).toBeDisabled();
  await secondForm.getByRole("button", { name: "Batal" }).click();
  await second.getByRole("button", { name: "Koreksi batas lulus" }).click();
  await expect(secondForm.getByRole("spinbutton")).toHaveValue("6");
});
