import { expect, test, type Locator, type Page } from "@playwright/test";
import { fault, installFaults, openBelowThresholdHistory, records } from "./helpers";

async function openManagement(page: Page) {
  await page.getByRole("tab", { name: "Kelola hasil" }).click();
  return page.getByRole("tabpanel", { name: "Kelola hasil" });
}

function coachDecision(panel: Locator) {
  return panel.getByRole("region", { name: "Keputusan pelatih" });
}

async function openGrantForm(decision: Locator) {
  await decision.getByRole("button", { name: "Catat kelulusan oleh pelatih" }).click();
  return decision.getByRole("form", { name: "Catat kelulusan oleh pelatih" });
}

test("records and revokes a coach pass with a reason while keeping the original session", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 750 });
  await openBelowThresholdHistory(page);
  const initial = await records(page);
  const result = page.getByRole("region", { name: "Hasil Latihan" });
  const decision = coachDecision(await openManagement(page));
  const grant = await openGrantForm(decision);
  const reason = grant.getByRole("textbox", { name: "Alasan kelulusan" });
  const save = grant.getByRole("button", { name: "Catat kelulusan", exact: true });

  await expect(grant.getByRole("textbox")).toHaveCount(1);
  await expect(reason).toBeFocused();
  await expect(save).toBeDisabled();
  await expect(grant.getByText(/Skor 6\/12.*Batas lulus 7 poin.*Kurang 1 poin/)).toBeVisible();
  await reason.fill("Toleransi satu poin dari pelatih.");
  await save.click();

  await expect(result.getByText("Lulus oleh pelatih", { exact: true })).toBeVisible();
  await expect(result.getByText("Batas lulus 7 poin", { exact: true })).toBeVisible();
  await expect(decision.getByRole("listitem")).toContainText("Toleransi satu poin dari pelatih.");
  await page.getByRole("button", { name: "Kembali ke Riwayat" }).click();
  const row = page.getByRole("link", { name: "Lihat detail Latihan uji" });
  await expect(row).toContainText("Lulus oleh pelatih");
  await row.click();
  await page.reload();
  await expect(result.getByText("Lulus oleh pelatih", { exact: true })).toBeVisible();

  await openManagement(page);
  await decision.getByRole("button", { name: "Cabut kelulusan", exact: true }).click();
  const revoke = decision.getByRole("form", { name: "Cabut kelulusan" });
  await expect(revoke.getByText("Status sesi akan kembali mengikuti batas lulus yang berlaku.")).toBeVisible();
  await revoke.getByRole("textbox", { name: "Alasan pencabutan" }).fill("Keputusan dicatat untuk sesi yang salah.");
  await revoke.getByRole("button", { name: "Cabut kelulusan", exact: true }).click();

  await expect(result.getByText("Coba lagi", { exact: true })).toBeVisible();
  const history = decision.getByRole("listitem");
  await expect(history).toHaveCount(2);
  await expect(history.first()).toContainText("Kelulusan dicabut");
  await expect(history.last()).toContainText("Toleransi satu poin dari pelatih.");
  expect(await records(page)).toEqual(initial);
});

test("refreshes a stale correction and closes the coach pass atomically when the threshold changes", async ({
  page, context,
}) => {
  await installFaults(page);
  await openBelowThresholdHistory(page);
  const panel = await openManagement(page);
  const threshold = panel.getByRole("region", { name: "Batas lulus" });
  const edit = threshold.getByRole("button", { name: "Koreksi batas lulus" });
  const correction = threshold.getByRole("form", { name: "Koreksi batas lulus" });
  const save = correction.getByRole("button", { name: "Simpan koreksi" });
  const result = page.getByRole("region", { name: "Hasil Latihan" });
  await edit.click();

  const otherTab = await context.newPage();
  await otherTab.goto(page.url());
  const grant = await openGrantForm(coachDecision(await openManagement(otherTab)));
  await grant.getByRole("textbox", { name: "Alasan kelulusan" }).fill("Toleransi satu poin.");
  await grant.getByRole("button", { name: "Catat kelulusan", exact: true }).click();

  await expect(correction.getByRole("alert")).toContainText("Hasil sesi sudah berubah.");
  await expect(save).toBeDisabled();
  await correction.getByRole("button", { name: "Batal" }).click();
  await edit.click();
  await correction.getByRole("spinbutton").fill("6");
  await correction.getByRole("textbox", { name: "Alasan koreksi" }).fill("Batas untuk sesi ini adalah 6 poin.");
  await expect(correction.getByText(/Koreksi ini akan menonaktifkan kelulusan oleh pelatih/)).toBeVisible();

  await fault(page, "coachDecisions:add");
  await save.click();
  await expect(correction.getByRole("alert")).toContainText("Koreksi belum tersimpan.");
  await expect(result.getByText("Batas lulus 7 poin", { exact: true })).toBeVisible();
  await expect(result.getByText("Lulus oleh pelatih", { exact: true })).toBeVisible();

  await fault(page);
  await save.click();
  await expect(result.getByText("Batas lulus 6 poin", { exact: true })).toBeVisible();
  await expect(result.getByText("Lulus", { exact: true })).toBeVisible();
  const decision = coachDecision(panel);
  await expect(decision.getByRole("listitem").first()).toContainText("Batas lulus dikoreksi.");
  await expect(decision.getByRole("button")).toHaveCount(0);

  await edit.click();
  await correction.getByRole("spinbutton").fill("7");
  await correction.getByRole("textbox", { name: "Alasan koreksi" }).fill("Kembalikan batas awal.");
  await save.click();
  await expect(result.getByText("Coba lagi", { exact: true })).toBeVisible();
  await expect(decision.getByRole("button", { name: "Catat kelulusan oleh pelatih" })).toBeVisible();
});
