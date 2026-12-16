import { test, expect } from "@playwright/test";
import { PNG } from "pngjs";
import { cases, mount } from "./fixture.mjs";

async function checkFocus(page, button) {
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS("outline-style", "solid");
  await expect(button).toHaveCSS("outline-width", "2px");

  // Allow antialiasing on rounded edges. Even #ddd against #222 exceeds 11:1.
  const { x, y, width } = await button.boundingBox();
  const clip = { x: Math.floor(x + width / 2), y: y - 4, width: 1, height: 4 };
  const { data } = PNG.sync.read(await page.screenshot({ clip }));
  const rgb = data.filter((_, i) => i % 4 !== 3);
  expect(Math.max(...rgb.slice(0, 6))).toBeLessThanOrEqual(34);
  expect(Math.min(...rgb.slice(6))).toBeGreaterThanOrEqual(221);
}

for (const name in cases) {
  for (const background of ["white", "black"]) {
    test(`${name} on ${background}`, async ({ page }) => {
      await mount(page, name, background);
      const controls = page.locator("main button");
      const before = page.getByRole("button", { name: "Before" });
      const after = page.getByRole("button", { name: "After" });
      const press = (key) => page.keyboard.press(key);
      await expect(controls).toHaveCount(10);
      await expect(page.locator("[data-prototype-switcher]")).toHaveCSS("position", "fixed");
      await expect(before).toHaveCSS("outline-style", "none");
      await expect(before).toBeFocused();

      for (let i = 0; i < 10; i++) {
        await press("Tab");
        await checkFocus(page, controls.nth(i));
      }
      await press("Tab");
      await expect(after).toBeFocused();
      for (let i = 9; i >= 0; i--) {
        await press("Shift+Tab");
        await checkFocus(page, controls.nth(i));
      }
      await press("Shift+Tab");
      await expect(before).toBeFocused();

      for (let i = 0; i < 3; i++) await press("Tab");
      const collapse = page.getByRole("button", { name: "Collapse the prototype bar" });
      const expand = page.getByRole("button", { name: "Expand the prototype bar" });
      await expect(collapse).toBeFocused();
      await press("Enter");
      await expect(controls).toHaveCount(1);
      await checkFocus(page, expand);
      await press("Tab");
      await expect(after).toBeFocused();
      await press("Shift+Tab");
      await checkFocus(page, expand);
      await press("Shift+Tab");
      await expect(before).toBeFocused();
      await press("Tab");
      await checkFocus(page, expand);
      await press("Space");
      await checkFocus(page, collapse);
    });
  }
}
