import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("loads the plate model and scrubs time", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?ma=250");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(page.locator("#ma")).toHaveText("250 Ma");
  await expect(page.locator("#period")).toHaveText("Triassic");
  await expect(page.locator("#retry")).toHaveCSS("display", "none"); // only shown when loading fails
  await expect(page.locator("#sg-pos")).toHaveText("42.1°S 98.1°E");

  await page.getByRole("button", { name: "Today" }).click();
  await expect(page.locator("#ma")).toHaveText("Today");
  await expect(page.locator("#sg-pos")).toHaveText("1.3°N 103.8°E");
  await expect(page.locator("#sg-dist")).toHaveText("0 km");
  await expect.poll(() => page.url()).toContain("ma=0");

  await page.locator("#time").fill("750");
  await expect(page.locator("#ma")).toHaveText("750 Ma");
  await expect(page.locator("#sg-note")).toBeVisible();
  await expect(page.getByText("Made by")).toBeAttached();
  expect(errors).toEqual([]);
});

test("canvas actually draws the globe", async ({ page }) => {
  await page.goto("/?ma=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  const shot = await page.locator("#globe").screenshot();
  expect(shot.byteLength).toBeGreaterThan(20_000); // a blank canvas compresses to a few kB
});

test("play advances toward today", async ({ page }) => {
  await page.goto("/?ma=300");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(async () => Number(await page.locator("#time").inputValue())).toBeLessThan(290);
  await page.getByRole("button", { name: "Pause" }).click();
});

for (const theme of ["dark", "light"] as const) {
  test(`axe clean (${theme})`, async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
    if (theme === "light") await page.getByRole("button", { name: "Light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
}

test("plate boundaries toggle and legend", async ({ page }) => {
  await page.goto("/?ma=250");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  const btn = page.getByRole("button", { name: "Plate boundaries" });
  await expect(page.getByText("Subduction zone")).toBeHidden();
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Subduction zone")).toBeVisible();
  await expect.poll(() => page.url()).toContain("b=1");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  await btn.click();
  await expect.poll(() => page.url()).not.toContain("b=1");
});

test("?b=1 opens with boundaries in the light theme, axe clean", async ({ page }) => {
  await page.goto("/?ma=600&b=1");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await page.getByRole("button", { name: "Light theme" }).click();
  await expect(page.getByText("Mid-ocean ridge")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("pick a place and follow its rocks", async ({ page }) => {
  await page.goto("/?ma=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await page.getByLabel("Place").selectOption("tokyo");
  await expect(page.getByRole("heading", { name: "Tokyo's rocks" })).toBeVisible();
  await expect(page.locator("#sg-pos")).toHaveText("35.7°N 139.7°E");
  await expect.poll(() => page.url()).toContain("place=tokyo");
  await page.locator("#time").fill("200");
  await expect(page.locator("#sg-dist")).not.toHaveText("0 km");
});

test("tap the globe at Today to drop a pin; other times show a hint", async ({ page }) => {
  await page.goto("/?ma=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  const box = (await page.locator("#globe").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + 20, box.y + box.height / 2 + 20);
  await expect(page.getByRole("heading", { name: "Your pin's rocks" })).toBeVisible();
  await expect.poll(() => page.url()).toContain("pin=");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.locator("#time").fill("250");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator("#tap-hint")).toContainText("Go to Today");
});

test("?pin= restores a dropped pin in the light theme, axe clean", async ({ page }) => {
  await page.goto("/?ma=100&pin=-30.00,-120.00");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await page.getByRole("button", { name: "Light theme" }).click();
  await expect(page.getByRole("heading", { name: "Your pin's rocks" })).toBeVisible();
  await expect(page.locator("#sg-note")).toContainText("may not have existed yet");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("keyboard steps time and jump points show which one is active", async ({ page }) => {
  await page.goto("/?ma=250");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "250 Ma · Pangaea" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#moment-note")).toContainText("one supercontinent");
  await page.locator("#h-time").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#ma")).toHaveText("260 Ma");
  await expect(page.locator("#moment-note")).toBeHidden();
  await page.keyboard.press("]");
  await expect(page.locator("#ma")).toHaveText("250 Ma");
  await page.keyboard.press("]");
  await expect(page.locator("#ma")).toHaveText("180 Ma");
  await expect(page.getByRole("button", { name: "180 Ma · Pangaea splits" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(page.locator("#ma")).toHaveText("130 Ma");
  await page.getByRole("button", { name: "10 million years earlier" }).click();
  await expect(page.locator("#ma")).toHaveText("140 Ma");
  await expect.poll(() => page.url()).toContain("ma=140");
});

test("latitude chart follows the pin and scrubs time", async ({ page }) => {
  await page.goto("/?ma=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(page.locator("#lat-desc")).toContainText("Singapore's latitude over the last 750 million years");
  await expect(page.locator("#lat-line")).toHaveAttribute("d", /^M/);
  await page.locator("#lat-chart").scrollIntoViewIfNeeded();
  const box = (await page.locator("#lat-chart").boundingBox())!;
  await page.mouse.click(box.x + 2, box.y + box.height / 2);
  await expect.poll(async () => Number(await page.locator("#time").inputValue())).toBeGreaterThan(700);
});

test("speed and theme are remembered; the first-run hint goes after a drag", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(page.locator("#hint")).toBeVisible();
  const box = (await page.locator("#globe").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator("#hint")).toBeHidden();
  await page.getByLabel("Speed").selectOption("fast");
  await page.getByRole("button", { name: "Light theme" }).click();
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(page.getByLabel("Speed")).toHaveValue("fast");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#hint")).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");
});

test("dragging the slider keeps the address in step without flooding history (Safari caps replaceState)", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __writes: number };
    w.__writes = 0;
    const orig = history.replaceState.bind(history);
    history.replaceState = (...a: Parameters<History["replaceState"]>) => { w.__writes++; return orig(...a); };
  });
  await page.goto("/?ma=250");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  // a quick drag: 300 input events in one go, from 750 Ma to today
  await page.evaluate(() => {
    const slider = document.querySelector<HTMLInputElement>("#time")!;
    for (let i = 0; i <= 300; i++) {
      slider.value = String(Math.round(750 - 2.5 * i));
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    }
    slider.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator("#ma")).toHaveText("Today");
  await expect.poll(() => page.url()).toContain("ma=0");
  const writes = await page.evaluate(() => (window as unknown as { __writes: number }).__writes);
  expect(writes).toBeLessThan(10); // was one per input event (Safari throws after 100 in 30 s)
});

test("an unknown ?place= or an unreadable ?pin= falls back to Singapore and leaves the address", async ({ page }) => {
  await page.goto("/?ma=100&place=atlantis&pin=abc");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
  await expect(page.locator("#place")).toHaveValue("singapore");
  await expect.poll(() => new URL(page.url()).search).toBe("?ma=100");
});
