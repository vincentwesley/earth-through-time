import { expect, test } from "@playwright/test";

// A phone's text turned up (Android's largest is 200%: 32px instead of 16) on a 360px screen. Before the fix even 150%
// widened the page past the screen (the page grid let its widest word set its width), and at 200% the time readout,
// slider, period bands and scale ran off the edge. Nothing may now.
test.use({
  viewport: { width: 360, height: 780 },
  launchOptions: {
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--blink-settings=defaultFontSize=32"],
  },
});

test("200% text stays on a phone's screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".panel").first()).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("32px");
  const cut = await page.evaluate(() => {
    const edge = document.documentElement.clientWidth + 1;
    const clipped = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") return true;
      return false;
    };
    return [...document.querySelectorAll("body *")]
      .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().width > 1)
      .filter((el) => el.getBoundingClientRect().right > edge && !clipped(el))
      .map((el) => `${el.tagName}.${el.getAttribute("class") ?? ""}: ${(el.textContent ?? "").trim().slice(0, 30)}`);
  });
  expect(cut).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
