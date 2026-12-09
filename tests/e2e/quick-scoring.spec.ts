import { expect, test } from "@playwright/test";
import { finish, records, resume, storedDraft } from "./helpers";

test.use({ viewport: { width: 320, height: 780 }, hasTouch: true, isMobile: true });

test("quick scoring stays usable on mobile and keeps positions through resume and finish", async ({ page }) => {
  await page.goto("/setting");
  await page.evaluate(() => {
    localStorage.setItem("setup", JSON.stringify({
      schemaVersion: 2, title: "", distance: 8, endCount: 1, arrowCount: 5,
    }));
  });
  await page.goto("/");
  await page.getByRole("radio", { name: "Skor Cepat" }).check();
  await page.getByRole("button", { name: "Mulai latihan" }).click();

  const radio = (name: string) => page.getByRole("radio", { name, exact: true });
  const score = (name: string) => page.locator(".quick-score-option").filter({ has: radio(name) });
  await expect(page.getByRole("group", { name: "Cara input" })).toHaveCount(0);
  await expect(score("6")).toHaveCSS("background-color", "rgb(248, 206, 69)");
  await expect(score("1")).toHaveCSS("background-color", "rgb(57, 140, 189)");
  const dimensions = await score("6").boundingBox();
  expect(dimensions?.width).toBeGreaterThanOrEqual(44);
  expect(dimensions?.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.locator(".quick-target-narrow [data-testid='target-board']")).toBeHidden();

  await score("6").tap();
  await expect(page.getByRole("group", { name: "Skor panah 2 dari 5" })).toBeVisible();
  await score("6").tap();
  await expect(page.getByTestId("end-subtotal")).toHaveText("12");
  const quick = await storedDraft(page);
  const [first, second] = quick.ends[0];
  expect(first).toMatchObject({ score: 6, positionSource: "quick" });
  expect(second).toMatchObject({ ringId: first.ringId, score: 6, positionSource: "quick" });
  expect([first.x, first.y]).not.toEqual([second.x, second.y]);

  await score("3").tap();
  await score("Meleset · 0").tap();
  await radio("1").press("Space");
  await radio("1").press("Enter");
  await expect(page.getByTestId("total-score")).toHaveText("16");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.reload();
  await resume(page);
  await expect(page.getByRole("group", { name: "Cara input" })).toHaveCount(0);
  await expect(score("6")).toBeVisible();
  await page.locator(".quick-target-narrow summary").tap();
  await expect(page.locator(".quick-target-narrow [data-position-source='quick']")).toHaveCount(5);
  const restored = await storedDraft(page);
  expect(restored.inputMethod).toBe("quick");
  expect(restored.ends[0][0]).toEqual(first);
  expect(restored.ends[0][1]).toEqual(second);
  expect(restored.ends[0][2]).toMatchObject({ score: 3, positionSource: "quick" });
  expect(restored.ends[0][3]).toMatchObject({ status: "miss", positionSource: "quick" });

  await finish(page);
  const details = page.getByRole("region", { name: "Rincian Rambahan" });
  const markers = details.getByTestId("target-board").locator("[data-arrow-id]");
  const quickDisplay = details.locator("[data-position-source], .target-marker-number, .quick-position-note");
  await expect(details).toHaveAttribute("data-arrow-renderer", "ready");
  await expect(markers).toHaveCount(5);
  await expect(quickDisplay).toHaveCount(0);
  expect(await markers.first().evaluate((marker) => getComputedStyle(marker, "::after").display)).toBe("none");

  const saved = await records(page);
  expect(saved.practices[0].ends).toEqual(restored.ends);
  await page.getByRole("link", { name: "Bagikan Hasil" }).click();
  const poster = page.getByRole("img", { name: /^Poster / });
  await expect(poster).toHaveAccessibleDescription(/5 dari 5 posisi tercatat/);
  await expect(poster).not.toHaveAccessibleDescription(/Posisi ilustrasi dari Skor Cepat/);

  await page.evaluate(() => localStorage.setItem("showArrowModels", "false"));
  await page.goto(`/history?id=${saved.practices[0].id}`);
  await expect(details).toHaveAttribute("data-arrow-display", "dots");
  await expect(markers).toHaveCount(5);
  await expect(quickDisplay).toHaveCount(0);
  expect(await markers.first().evaluate((marker) => getComputedStyle(marker, "::after").borderRadius)).toBe("50%");

  await page.goto("/");
  await expect(radio("Skor Cepat")).toBeChecked();
});
