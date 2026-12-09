import { expect, test } from "@playwright/test";

test("the editor opens from Settings and frames the arrow on desktop and mobile", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/setting?tab=tampilan");
  await page.getByRole("link", { name: "Edit Panah", exact: true }).click();
  await expect(page).toHaveURL("/arrow-editor");
  await expect(page.getByRole("heading", { name: "Editor Panah", level: 1 })).toBeVisible();

  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: width < 400 ? "dark" : "light" });
    await page.goto("/arrow-editor");
    const model = page.getByRole("img", { name: "Model 3D panah", exact: true });
    const point = page.getByRole("button", { name: "Ujung", exact: true });
    await expect(model).toBeVisible();
    await expect(point).toBeEnabled();
    const full = await model.screenshot();

    await point.click();
    await expect(point).toHaveAttribute("aria-pressed", "true");
    expect((await model.screenshot()).equals(full)).toBe(false);

    await page.getByRole("button", { name: "Ekor", exact: true }).click();
    await page.getByRole("button", { name: "Panah utuh", exact: true }).click();
    const before = await model.screenshot();
    await page.getByRole("button", { name: "Putar panah ke kanan", exact: true }).click();
    expect((await model.screenshot()).equals(before)).toBe(false);
    await page.getByRole("button", { name: "Panah utuh", exact: true }).click();

    const shaft = page.getByRole("combobox", { name: "Batang", exact: true });
    await expect(shaft).toHaveCSS("appearance", "none");
    if (width < 400) {
      await shaft.selectOption("aluminum");
      const [save, discard, restore] = await Promise.all(
        ["Simpan", "Batalkan perubahan", "Pulihkan bawaan"].map((name) => (
          page.getByRole("button", { name, exact: true }).boundingBox()
        )),
      );
      expect(save!.x).toBeCloseTo(discard!.x);
      expect(save!.x + save!.width).toBeCloseTo(restore!.x + restore!.width);
      expect(save!.y + save!.height).toBeLessThan(discard!.y);
      expect(discard!.y).toBeCloseTo(restore!.y);
      expect(discard!.width).toBeCloseTo(restore!.width);
      expect(discard!.height).toBeCloseTo(restore!.height);
    }
    await page.screenshot({ path: `test-results/arrow-editor-${width}.png`, fullPage: true });

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }

  await page.emulateMedia({ forcedColors: "active" });
  await expect(page.getByRole("combobox", { name: "Batang", exact: true })).toHaveCSS("appearance", "auto");
  await page.getByRole("link", { name: "Kembali ke Pengaturan", exact: true }).click();
  await expect(page).toHaveURL("/setting?tab=tampilan");
  expect(errors).toEqual([]);
});

test("the old bookmark opens the editor and changes persist only after saving", async ({ page }) => {
  await page.goto("/arrow-preview");
  await expect(page).toHaveURL("/arrow-editor");
  const shaft = page.getByRole("combobox", { name: "Batang", exact: true });
  const save = page.getByRole("button", { name: "Simpan", exact: true });
  const discard = page.getByRole("button", { name: "Batalkan perubahan", exact: true });
  const restore = page.getByRole("button", { name: "Pulihkan bawaan", exact: true });
  const model = page.getByRole("img", { name: "Model 3D panah", exact: true });
  const lime = page.getByRole("group", { name: /^Warna sirip indeks/ }).getByRole("radio", { name: "Lime" });

  await expect(page.getByRole("button", { name: "Ujung", exact: true })).toBeEnabled();
  const petung = await model.screenshot();
  await shaft.selectOption("aluminum");
  await page.getByRole("combobox", { name: "Sirip", exact: true }).selectOption("high");
  await lime.press("Space");
  await expect(lime).toBeChecked();
  await expect.poll(() => model.screenshot()).not.toEqual(petung);
  await expect(page.locator("main canvas")).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("panara:arrow-style"))).toBeNull();

  await save.click();
  await expect(page.getByText("Gaya panah tersimpan.")).toBeVisible();
  await page.reload();

  await expect(shaft).toHaveValue("aluminum");
  await expect(lime).toBeChecked();
  await expect(save).toBeDisabled();
  await expect(discard).toBeDisabled();

  await shaft.selectOption("carbon");
  await discard.click();
  const discardDialog = page.getByRole("dialog", { name: "Batalkan perubahan?" });
  await discardDialog.getByRole("button", { name: "Lanjut mengedit" }).click();
  await expect(shaft).toHaveValue("carbon");

  await discard.click();
  await discardDialog.getByRole("button", { name: "Batalkan perubahan" }).click();
  await expect(shaft).toHaveValue("aluminum");
  await expect(lime).toBeChecked();
  await expect(save).toBeDisabled();

  await shaft.selectOption("carbon");
  await restore.click();
  const restoreDialog = page.getByRole("dialog", { name: "Pulihkan gaya bawaan?" });
  await restoreDialog.getByRole("button", { name: "Pulihkan bawaan" }).click();
  await expect(shaft).toHaveValue("bamboo");
  await page.reload();

  await expect(shaft).toHaveValue("aluminum");
  await restore.click();
  await expect(restoreDialog).toBeHidden();
  await expect(shaft).toHaveValue("bamboo");
  await save.click();
  await page.reload();
  await expect(shaft).toHaveValue("bamboo");
  await expect(page.getByRole("combobox", { name: "Sirip", exact: true })).toHaveValue("feather");
});

test("the editor keeps choices usable without WebGL and keeps the draft when saving fails", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, ...args) {
      if (type === "webgl2") return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof getContext;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "panara:arrow-style") throw new Error("Storage unavailable");
      setItem.call(this, key, value);
    };
  });

  await page.goto("/arrow-editor");
  const shaft = page.getByRole("combobox", { name: "Batang", exact: true });
  const save = page.getByRole("button", { name: "Simpan", exact: true });
  await expect(page.getByRole("status")).toContainText("Pratinjau 3D tidak tersedia");
  await expect(page.getByRole("button", { name: "Ujung", exact: true })).toBeDisabled();

  await shaft.selectOption("carbon");
  await save.click();

  await expect(page.locator("main").getByRole("alert")).toContainText("Gaya panah gagal disimpan");
  await expect(shaft).toHaveValue("carbon");
  await expect(save).toBeEnabled();
});
