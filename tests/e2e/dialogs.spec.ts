import { expect, test } from "@playwright/test";
import { draft, fault, finish, holdWrites, installFaults, resume, seedDraft, storedDraft } from "./helpers";

test("resume requires a choice and does not show a saved-session banner", async ({ page }) => {
  await seedDraft(page);
  const dialog = page.getByRole("dialog", { name: "Lanjutkan skoring?" });
  const notice = page.locator('main [role="alert"]');
  await expect(dialog).toHaveAccessibleDescription(
    "Sesi skoring akan dilanjutkan dari rambahan terakhir. Membuat ulang sesi akan menghapus draf ini.",
  );
  await expect(notice).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Lanjutkan", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.mouse.click(8, 8);
  await expect(dialog).toBeVisible();

  // Escape must also stay blocked where the browser ignores closedby.
  await dialog.evaluate((element) => element.removeAttribute("closedby"));
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  expect(await storedDraft(page)).toEqual(draft);

  await resume(page);
  await page.reload();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(dialog).toBeVisible();
  await resume(page);
});

test("starting over requires successfully deleting the stored draft", async ({ page }) => {
  await installFaults(page);
  await seedDraft(page);
  const dialog = page.getByRole("dialog", { name: "Lanjutkan skoring?" });
  const startOver = dialog.getByRole("button", { name: "Buat ulang sesi" });

  await fault(page, "cleanup");
  await startOver.click();
  await expect(dialog).toContainText("Draf gagal dihapus");
  expect(await storedDraft(page)).toEqual(draft);

  await fault(page);
  await startOver.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mulai latihan" })).toBeEnabled();
  expect(await storedDraft(page)).toBeNull();
});

test("confirmation contains keyboard focus and restores its trigger", async ({ page }) => {
  await seedDraft(page);
  await resume(page);
  const trigger = page.getByRole("main").getByRole("button", { name: "Selesai", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Selesaikan skoring?" });
  const cancel = dialog.getByRole("button", { name: "Batal", exact: true });
  const confirm = dialog.getByRole("button", { name: "Selesai", exact: true });

  await expect(cancel).toBeFocused();
  await trigger.evaluate((button) => button.focus());
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(await storedDraft(page)).not.toBeNull();
});

test("pending save disables actions and prevents Escape and Back", async ({ page }) => {
  await seedDraft(page);
  await resume(page);
  // A real conflicting transaction holds completion pending until released.
  const release = await holdWrites(page);

  await page.getByRole("button", { name: "Selesai", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Selesai", exact: true }).click();
  await expect(dialog).toHaveAttribute("aria-busy", "true");
  await expect(dialog.getByRole("button", { name: "Batal" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(dialog).toHaveAttribute("aria-busy", "true");
  await release();
  await expect(page.getByRole("heading", { name: "Hasil Latihan", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Siapkan latihan" })).toBeVisible();
});

test("Back on the first end confirms cancellation and keeps the draft if removal fails", async ({ page }) => {
  await installFaults(page);
  await seedDraft(page);
  await resume(page);
  const dialog = page.getByRole("dialog", { name: "Batalkan latihan?" });

  await page.goBack();
  await expect(dialog).toBeVisible();
  expect(await storedDraft(page)).toEqual(draft);

  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Rambahan 1 dari 1" })).toBeVisible();
  expect(await storedDraft(page)).toEqual(draft);

  await page.goBack();
  await fault(page, "cleanup");
  await dialog.getByRole("button", { name: "Ya, batalkan" }).click();

  await expect(dialog).toContainText("Gagal menghapus draf");
  expect(await storedDraft(page)).toEqual(draft);

  await fault(page);
  await dialog.getByRole("button", { name: "Coba lagi" }).click();
  const setup = page.getByRole("heading", { name: "Siapkan latihan" });
  await expect(setup).toBeVisible();
  expect(await storedDraft(page)).toBeNull();

  await page.goForward();
  await expect(setup).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForFunction(() => !history.state?.scoringBack?.active);
  await page.goBack();
  await expect(page).toHaveURL("/setting");
});

test("pending deletion blocks Escape until the transaction completes", async ({ page }) => {
  await seedDraft(page);
  await resume(page);
  await finish(page);
  await expect(page.getByRole("heading", { name: "Hasil Latihan", exact: true })).toBeVisible();
  await page.goto("/history");
  await page.getByRole("button", { name: "Hapus Latihan uji", exact: true }).click();
  const release = await holdWrites(page);
  const dialog = page.getByRole("dialog", { name: "Hapus riwayat latihan?" });

  await dialog.getByRole("button", { name: "Ya, Hapus" }).click();

  await expect(dialog).toHaveAttribute("aria-busy", "true");
  await expect(dialog.getByRole("button", { name: "Batal" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await release();
  await expect(page.getByRole("heading", { name: "Belum Ada Riwayat" })).toBeVisible();
});
