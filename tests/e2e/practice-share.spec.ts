import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { draft, finish, records, resume, seedDraft, storedDraft } from "./helpers";

type PosterRegion = [x: number, y: number, width: number, height: number];
type DrawWindow = typeof window & { posterMeshDraws: number };

const targetCenter: PosterRegion = [500, 1125, 80, 85];

async function openShareEditor(page: Page, title: string) {
  const link = page.getByRole("link", { name: "Bagikan Hasil", exact: true });

  await expect(link).toHaveAttribute("href", "/share?id=1");
  await link.click();

  await expect(page).toHaveURL("/share?id=1");
  await expect(page.getByRole("heading", {
    name: "Bagikan Hasil", level: 1,
  })).toBeVisible();
  const canvas = page.getByRole("img", { name: /^Poster / });
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAccessibleName(`Poster ${title}`);
  await expect(canvas).toHaveAttribute("width", "1080");
  await expect(canvas).toHaveAttribute("height", "1920");
  return canvas;
}

async function downloadPoster(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Unduh PNG", exact: true }).click(),
  ]);
  const bytes = await readFile(await download.path());

  expect(download.suggestedFilename()).toMatch(/\.png$/);
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  const dimensions = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  expect(dimensions).toEqual([1080, 1920]);
  return bytes;
}

function posterRegion(canvas: Locator, region: PosterRegion, png?: Buffer) {
  const encoded = png?.toString("base64");
  return canvas.evaluate(async (poster: HTMLCanvasElement, input) => {
    const [x, y, width, height] = input.region;
    const crop = document.createElement("canvas");
    crop.width = width;
    crop.height = height;
    const context = crop.getContext("2d")!;

    if (input.encoded) {
      const bytes = Uint8Array.from(atob(input.encoded), (byte) =>
        byte.charCodeAt(0));
      const blob = new Blob([bytes], { type: "image/png" });
      const image = await createImageBitmap(blob);
      context.drawImage(image, x, y, width, height, 0, 0, width, height);
      image.close();
    } else {
      context.drawImage(poster, x, y, width, height, 0, 0, width, height);
    }

    const pixels = context.getImageData(0, 0, width, height).data;
    const digest = await crypto.subtle.digest("SHA-256", pixels);
    return Array.from(new Uint8Array(digest));
  }, { region, encoded });
}

async function waitForShareCache(page: Page) {
  await expect.poll(() => page.evaluate(async () => {
    const cached = await caches.match("/share", { cacheName: "panara-share-v1" });
    return Boolean(navigator.serviceWorker.controller && cached);
  }), { timeout: 10_000 }).toBe(true);
}

test("a saved global style updates an open practice, history, and exported poster", async ({ context, page }) => {
  await seedDraft(page);
  await resume(page);
  const scoring = page.locator(".scoring-surface");
  await expect(scoring).toHaveAttribute("data-arrow-renderer", "ready");
  const initialDraft = await storedDraft(page);
  const scoringBefore = await page.getByTestId("scoring-box").screenshot();

  const editor = await context.newPage();
  await editor.goto("/arrow-editor");
  await editor.getByRole("combobox", { name: "Batang", exact: true }).selectOption("carbon");
  await editor.getByRole("combobox", { name: "Sirip", exact: true }).selectOption("high");
  const lime = editor.getByRole("group", { name: /^Warna sirip indeks/ }).getByRole("radio", { name: "Lime" });
  await lime.press("Space");
  await expect(lime).toBeChecked();
  const save = editor.getByRole("button", { name: "Simpan", exact: true });
  await save.click();
  await expect(editor.getByText("Gaya panah tersimpan.")).toBeVisible();

  await expect.poll(() => page.getByTestId("scoring-box").screenshot()).not.toEqual(scoringBefore);
  await expect(scoring.locator("canvas.target-arrow-canvas")).toHaveCount(1);
  expect(await storedDraft(page)).toEqual(initialDraft);
  await finish(page);
  await expect(page.getByRole("heading", { name: "Hasil Latihan", exact: true })).toBeVisible();
  const saved = await records(page);

  const history = await context.newPage();
  await history.goto("/history?id=1");
  const ends = history.getByRole("region", { name: "Rincian Rambahan" });
  await expect(ends).toHaveAttribute("data-arrow-renderer", "ready");
  const historyBoard = ends.locator("[data-history-end]").first();
  const styledHistory = await historyBoard.screenshot();

  const canvas = await openShareEditor(page, draft.title);
  await expect(canvas).toHaveAccessibleDescription(/Skor 6 dari 12/);
  const styledPng = await downloadPoster(page);
  const styledRegion = await posterRegion(canvas, targetCenter);
  expect(await posterRegion(canvas, targetCenter, styledPng)).toEqual(styledRegion);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/arrow-editor-styled-poster.png", fullPage: true });

  await editor.getByRole("button", { name: "Pulihkan bawaan" }).click();
  await save.click();

  await expect.poll(() => historyBoard.screenshot()).not.toEqual(styledHistory);
  await expect(ends.locator("canvas")).toHaveCount(1);
  await expect.poll(() => posterRegion(canvas, targetCenter)).not.toEqual(styledRegion);
  const petungPng = await downloadPoster(page);
  expect(await posterRegion(canvas, targetCenter, petungPng)).not.toEqual(styledRegion);
  expect(await records(page)).toEqual(saved);
});

test("a completed practice downloads a Story PNG", async ({ page }) => {
  await seedDraft(page, {
    ...draft,
    endCount: 2,
    currentEnd: 2,
    ends: [draft.ends[0], [
      { id: "2:1", status: "legacy", score: 3 },
      { id: "2:2", status: "miss", x: -1.2, y: 0.4 },
    ]],
  });
  await page.getByRole("dialog", { name: "Lanjutkan skoring?" })
    .getByRole("button", { name: "Lanjutkan", exact: true }).click();
  const secondEnd = page.getByRole("heading", { name: "Rambahan 2 dari 2" });
  await expect(secondEnd).toBeVisible();
  await finish(page);
  const result = page.getByRole("heading", { name: "Hasil Latihan", exact: true });
  await expect(result).toBeVisible();
  const saved = await records(page);

  const canvas = await openShareEditor(page, draft.title);
  await expect(canvas).toHaveAccessibleDescription(/Skor 9 dari 24/);
  await expect(canvas).toHaveAccessibleDescription(/2 rambahan, 4 panah/);
  await expect(canvas).toHaveAccessibleDescription(
    /3 dari 4 posisi tercatat, 1 mengenai sasaran dan 2 meleset/,
  );
  const title = page.getByLabel("Judul poster", { exact: true });
  const points = page.getByRole("checkbox", { name: "Gunakan titik", exact: true });
  await expect(title).toHaveValue(draft.title);
  await expect(points).not.toBeChecked();
  const defaultPoster = await downloadPoster(page);
  const titleRegion: PosterRegion = [72, 250, 936, 185];
  const defaultTitle = await posterRegion(canvas, titleRegion);
  const modelMarkers = await posterRegion(canvas, targetCenter);
  const exportedModel = await posterRegion(canvas, targetCenter, defaultPoster);
  expect(exportedModel).toEqual(modelMarkers);

  await title.fill("Arah Angin");

  await expect(canvas).toHaveAccessibleName("Poster Arah Angin");
  const editedTitle = await posterRegion(canvas, titleRegion);
  expect(editedTitle).not.toEqual(defaultTitle);
  expect(await posterRegion(canvas, targetCenter)).toEqual(modelMarkers);

  await points.check();

  const pointMarkers = await posterRegion(canvas, targetCenter);
  expect(pointMarkers).not.toEqual(modelMarkers);
  const editedPoster = await downloadPoster(page);
  const exportedTitle = await posterRegion(canvas, titleRegion, editedPoster);
  const exportedPoints = await posterRegion(canvas, targetCenter, editedPoster);
  expect(exportedTitle).toEqual(editedTitle);
  expect(exportedPoints).toEqual(pointMarkers);
  expect(await records(page)).toEqual(saved);

  await points.uncheck();
  await title.clear();

  await expect(canvas).toHaveAccessibleName(`Poster ${draft.title}`);
  await expect.poll(() => posterRegion(canvas, targetCenter))
    .toEqual(modelMarkers);
  expect(await posterRegion(canvas, titleRegion)).toEqual(defaultTitle);

  const sampleBackground = () => canvas.evaluate((element: HTMLCanvasElement) =>
    Array.from(element.getContext("2d")!.getImageData(10, 960, 1, 1).data));
  const defaultBackground = await sampleBackground();
  const opacity = page.getByRole("slider", { name: "Kejelasan foto" });
  await expect(opacity).toHaveCount(0);
  const photo = await page.evaluate(() => {
    const image = document.createElement("canvas");
    image.width = 12;
    image.height = 8;
    const context = image.getContext("2d")!;
    context.fillStyle = "#ff00ff";
    context.fillRect(0, 0, image.width, image.height);
    return image.toDataURL("image/png").split(",")[1];
  });

  await page.getByLabel("Unggah foto", { exact: true }).setInputFiles({
    name: "practice-photo.png",
    mimeType: "image/png",
    buffer: Buffer.from(photo, "base64"),
  });

  await expect.poll(sampleBackground).not.toEqual(defaultBackground);
  await expect(opacity).toHaveValue("50");
  const initialPhoto = await sampleBackground();

  await opacity.fill("40");

  const blendedPhoto = await sampleBackground();
  expect(blendedPhoto).not.toEqual(initialPhoto);
  expect(blendedPhoto).not.toEqual(defaultBackground);
  const blendedPng = await downloadPoster(page);
  const backgroundRegion: PosterRegion = [10, 960, 10, 10];
  expect(await posterRegion(canvas, backgroundRegion, blendedPng))
    .toEqual(await posterRegion(canvas, backgroundRegion));

  await opacity.press("Home");

  await expect(opacity).toHaveValue("0");
  expect(await sampleBackground()).toEqual(defaultBackground);
  await page.getByRole("button", { name: "Gunakan latar bawaan" }).click();
  await expect(opacity).toHaveCount(0);
  expect(await records(page)).toEqual(saved);
});

test("offline Story renders WebGL meshes and can fall back to dots", async ({
  context, page,
}) => {
  await page.addInitScript(() => {
    const state = window as DrawWindow;
    state.posterMeshDraws = 0;
    const draw = WebGL2RenderingContext.prototype.drawElementsInstanced;
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) {
      if (location.pathname === "/share" && args[4] > 0) state.posterMeshDraws++;
      return draw.apply(this, args);
    };
  });
  await seedDraft(page);
  await resume(page);
  await finish(page);
  const result = page.getByRole("heading", { name: "Hasil Latihan", exact: true });
  await expect(result).toBeVisible();
  await page.goto("/history?id=1");
  const detail = page.getByRole("heading", { name: draft.title, exact: true });
  await expect(detail).toBeVisible();
  await waitForShareCache(page);

  await context.setOffline(true);
  const canvas = await openShareEditor(page, draft.title);
  const draws = () => page.evaluate(() => (window as DrawWindow).posterMeshDraws);
  await expect.poll(draws).toBeGreaterThan(0);
  const reloaded = await page.reload();

  expect(reloaded?.fromServiceWorker()).toBe(true);
  await expect.poll(draws).toBeGreaterThan(0);
  const model = await posterRegion(canvas, targetCenter);
  const png = await downloadPoster(page);
  expect(await posterRegion(canvas, targetCenter, png)).toEqual(model);

  const dots = page.getByRole("checkbox", { name: "Gunakan titik", exact: true });
  await dots.check();
  const pointMarkers = await posterRegion(canvas, targetCenter);
  expect(pointMarkers).not.toEqual(model);

  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, ...args) {
      if (type === "webgl2") return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof getContext;
  });
  await page.reload();

  await expect(dots).not.toBeChecked();
  await expect(dots).toHaveAccessibleDescription(/Titik digunakan sebagai penanda/);
  expect(await draws()).toBe(0);
  expect(await posterRegion(canvas, targetCenter)).toEqual(pointMarkers);
  const fallbackPng = await downloadPoster(page);
  expect(await posterRegion(canvas, targetCenter, fallbackPng)).toEqual(pointMarkers);
});

test("history detail can share a legacy practice offline", async ({ context, page }) => {
  const title = "Latihan lama";
  await page.goto("/history");
  const empty = page.getByRole("heading", { name: "Belum Ada Riwayat" });
  await expect(empty).toBeVisible();
  await page.evaluate((title) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("ArcherScoreDB");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction("practices", "readwrite");
      transaction.objectStore("practices").add({
        title,
        createdAt: new Date(2025, 0, 5),
        distance: 18,
        endCount: 2,
        arrowCount: 2,
        targetScores: [3, 6],
        userScores: [[6, 0], [3, 6]],
      });
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onabort = () => {
        database.close();
        reject(transaction.error);
      };
    };
  }), title);
  await page.goto("/history?id=1");
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await waitForShareCache(page);

  await context.setOffline(true);
  const canvas = await openShareEditor(page, title);
  const reloaded = await page.reload();

  expect(reloaded?.fromServiceWorker()).toBe(true);
  await expect(page).toHaveURL("/share?id=1");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAccessibleDescription(/Skor 15 dari 24/);
  await expect(canvas).toHaveAccessibleDescription(/Posisi panah tidak tersedia/);
  await downloadPoster(page);
});
