import { describe, expect, it } from "vitest";
import { urlWriter, type UrlHost } from "../src/url";

/** A fake address bar and clock. */
function fakeHost(start = "https://example.test/?ma=250") {
  let href = start;
  let t = 0;
  const timers: { at: number; fn: () => void }[] = [];
  const writes: string[] = [];
  const host: UrlHost = {
    href: () => href,
    replace: (u) => { href = u.toString(); writes.push(href); },
    now: () => t,
    later: (fn, ms) => timers.push({ at: t + ms, fn }),
  };
  const advance = (ms: number) => {
    t += ms;
    for (const x of timers.splice(0).sort((a, b) => a.at - b.at)) if (x.at <= t) x.fn(); else timers.push(x);
  };
  return { host, writes, advance, href: () => href };
}

describe("urlWriter", () => {
  it("writes the first update at once", () => {
    const f = fakeHost();
    urlWriter(f.host).set("ma", "100");
    expect(f.writes).toEqual(["https://example.test/?ma=100"]);
  });

  it("a drag of 1000 updates in 10 s writes at most every gap, and the last value always lands", () => {
    const f = fakeHost();
    const w = urlWriter(f.host, 350);
    for (let i = 0; i < 1000; i++) { w.set("ma", String(i % 751)); f.advance(10); }
    f.advance(400);
    expect(f.writes.length).toBeLessThanOrEqual(30); // Safari's cap is 100 in 30 s
    expect(f.href()).toBe(`https://example.test/?ma=${999 % 751}`);
  });

  it("keeps every key set in one burst (a new pin clears place and sets pin)", () => {
    const f = fakeHost("https://example.test/?ma=0&place=tokyo");
    const w = urlWriter(f.host);
    w.set("ma", "0");
    w.set("place", null);
    w.set("pin", "1.00,2.00");
    f.advance(400);
    expect(new URL(f.href()).searchParams.toString()).toBe("ma=0&pin=1.00%2C2.00");
  });

  it("flush writes what is waiting, and a refused write doesn't break later ones", () => {
    const f = fakeHost();
    let refuse = true;
    const host: UrlHost = { ...f.host, replace: (u) => { if (refuse) throw new Error("SecurityError"); f.host.replace(u); } };
    const w = urlWriter(host);
    w.set("ma", "1");
    refuse = false;
    w.set("ma", "2");
    w.flush();
    expect(f.href()).toBe("https://example.test/?ma=2");
  });
});
