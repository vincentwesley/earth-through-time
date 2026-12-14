import { describe, expect, it } from "vitest";
import { latitudeExtremes, latitudePath, latitudeSummary, maAtX, xOf, yOf } from "../src/data/latitude";
import { progressOf, readWithProgress } from "../src/data/loader";
import { MOMENTS, PERIODS, eraAt, momentAt, periodSpan, playStep, stepMoment, timelineBands } from "../src/data/timescale";
import { actionFor, type KeyLike } from "../src/keys";

const box = { width: 300, height: 120, oldestMa: 750 };

describe("latitude chart", () => {
  it("maps time left (oldest) to right (today) and latitude top (north) to bottom", () => {
    expect(xOf(750, box)).toBe(0);
    expect(xOf(0, box)).toBe(300);
    expect(yOf(90, box)).toBe(0);
    expect(yOf(0, box)).toBe(60);
    expect(yOf(-90, box)).toBe(120);
  });

  it("draws oldest first and can cut the track at an age", () => {
    const track = [0, 10, 20, 30]; // today, 5, 10, 15 Ma
    const d = latitudePath(track, 5, { ...box, oldestMa: 15 });
    expect(d.startsWith("M0,40L")).toBe(true);
    expect(d.endsWith("L300,60")).toBe(true);
    expect(latitudePath(track, 5, { ...box, oldestMa: 15 }, 15, 10)).toBe("M0,40L100,46.7");
    expect(latitudePath(track, 5, box, 2, 0)).toBe(""); // a single point is no line
  });

  it("finds the extremes and says them in words", () => {
    const track = [1.3, -20, -42.1, 5, 30];
    expect(latitudeExtremes(track, 5)).toEqual({ south: [-42.1, 10], north: [30, 20] });
    expect(latitudeSummary("Singapore", track, 5)).toBe(
      "Singapore's latitude over the last 20 million years: furthest south 42°S at 10 Ma, furthest north 30°N at 20 Ma, today 1°N.",
    );
  });

  it("turns a pointer position into a whole age, clamped", () => {
    expect(maAtX(0, 300, 750)).toBe(750);
    expect(maAtX(300, 300, 750)).toBe(0);
    expect(maAtX(150, 300, 750)).toBe(375);
    expect(maAtX(-20, 300, 750)).toBe(750);
    expect(maAtX(999, 300, 750)).toBe(0);
  });
});

describe("loading progress", () => {
  it("reads a streamed body and counts every byte", async () => {
    const seen: number[] = [];
    const buf = await readWithProgress(new Response(new Uint8Array([1, 2, 3, 4, 5])), (n) => seen.push(n));
    expect([...new Uint8Array(buf)]).toEqual([1, 2, 3, 4, 5]);
    expect(seen.reduce((a, b) => a + b, 0)).toBe(5);
  });

  it("formats megabytes and caps at the total", () => {
    expect(progressOf(4_200_000, 9_466_000)).toEqual({ text: "4.2 of 9.5 MB", percent: 44 });
    expect(progressOf(12e6, 9e6).percent).toBe(100);
    expect(progressOf(0, 0).percent).toBe(0);
  });
});

describe("timescale extras", () => {
  it("names the era", () => {
    expect(eraAt(0)).toBe("Cenozoic");
    expect(eraAt(66)).toBe("Cenozoic");
    expect(eraAt(250)).toBe("Mesozoic");
    expect(eraAt(400)).toBe("Paleozoic");
    expect(eraAt(750)).toBe("Neoproterozoic");
  });

  it("gives the period's span", () => {
    expect(periodSpan(250)).toBe("251.9 to 201.4 Ma");
    expect(periodSpan(1)).toBe("2.58 Ma to today");
    expect(periodSpan(700)).toBe("~720 to ~635 Ma");
    expect(periodSpan(600)).toBe("~635 to 538.8 Ma");
  });

  it("builds timeline bands that fill the slider exactly", () => {
    const bands = timelineBands(750);
    expect(bands[0].name).toBe("Tonian");
    expect(bands[bands.length - 1].name).toBe("Quaternary");
    expect(bands.reduce((a, b) => a + b.share, 0)).toBeCloseTo(1, 10);
    expect(bands.length).toBe(PERIODS.length);
  });

  it("finds and steps between jump points", () => {
    expect(momentAt(250)?.label).toBe("Pangaea");
    expect(momentAt(250.4)?.label).toBe("Pangaea");
    expect(momentAt(251)).toBeUndefined();
    expect(stepMoment(250, "older")?.ma).toBe(520);
    expect(stepMoment(250, "younger")?.ma).toBe(180);
    expect(stepMoment(300, "older")?.ma).toBe(520);
    expect(stepMoment(750, "older")).toBeUndefined();
    expect(stepMoment(0, "younger")).toBeUndefined();
    for (const m of MOMENTS) expect(m.note.length).toBeGreaterThan(0);
  });
});

describe("keyboard shortcuts", () => {
  const k = (key: string, extra: Partial<KeyLike> = {}): KeyLike => ({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...extra });

  it("never fires in form controls, buttons or with modifiers", () => {
    expect(actionFor(k(" "), "control")).toBeNull();
    expect(actionFor(k("ArrowLeft"), "control")).toBeNull();
    expect(actionFor(k("b", { ctrlKey: true }), "page")).toBeNull();
    expect(actionFor(k("ArrowLeft", { metaKey: true }), "page")).toBeNull();
  });

  it("steps time on the page: left goes back in time, like the slider", () => {
    expect(actionFor(k("ArrowLeft"), "page")).toEqual({ kind: "step", myr: 10 });
    expect(actionFor(k("ArrowRight"), "page")).toEqual({ kind: "step", myr: -10 });
    expect(actionFor(k("ArrowLeft", { shiftKey: true }), "page")).toEqual({ kind: "step", myr: 50 });
    expect(actionFor(k(" "), "page")).toEqual({ kind: "play" });
    expect(actionFor(k("B"), "page")).toEqual({ kind: "bounds" });
    expect(actionFor(k("["), "page")).toEqual({ kind: "moment", dir: "older" });
    expect(actionFor(k("Enter"), "page")).toBeNull();
  });

  it("turns, zooms and drops a pin on the globe", () => {
    expect(actionFor(k("ArrowRight"), "globe")).toEqual({ kind: "turn", dx: 0.1, dy: 0 });
    expect(actionFor(k("ArrowUp", { shiftKey: true }), "globe")).toEqual({ kind: "turn", dx: 0, dy: 0.3 });
    expect(actionFor(k("+"), "globe")?.kind).toBe("zoom");
    expect(actionFor(k("Enter"), "globe")).toEqual({ kind: "drop" });
    expect(actionFor(k(" "), "globe")).toEqual({ kind: "play" });
  });
});

describe("play", () => {
  it("moves toward today at the chosen speed", () => {
    expect(playStep(300, 100, "normal")).toBeCloseTo(296);
    expect(playStep(300, 100, "slow")).toBeCloseTo(299);
    expect(playStep(300, 100, "fast")).toBeCloseTo(290);
  });
  it("keeps full speed on a slow device, up to half a second a frame", () => {
    // 2.5 frames a second: each 400 ms frame still counts in full.
    expect(playStep(300, 400, "normal")).toBeCloseTo(284);
    // A paused tab coming back doesn't jump the whole gap.
    expect(playStep(300, 60_000, "normal")).toBeCloseTo(280);
  });
  it("stops at today and ignores a clock that ran backwards", () => {
    expect(playStep(3, 500, "fast")).toBe(0);
    expect(playStep(300, -50, "normal")).toBe(300);
  });
});
