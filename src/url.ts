// Shareable state: ?ma=250 opens the globe at 250 million years ago; ?b=1 shows plate boundaries;
// ?place=tokyo or ?pin=35.68,139.69 picks the pin.
import { clamp } from "./data/model";

/** Oldest time shown; matches OLDEST_MA in pipeline/build_frames.py and the slider max in index.html. */
export const MAX_MA = 750;

export function readMa(search: string): number | null {
  const raw = new URLSearchParams(search).get("ma");
  if (raw === null || raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return clamp(Math.round(n), 0, MAX_MA);
}

/** ?b=1 opens with plate boundaries shown. */
export function readBoundaries(search: string): boolean {
  return new URLSearchParams(search).get("b") === "1";
}

/** Browsers cap history.replaceState: Safari throws a SecurityError after 100 calls in 30 s, others drop calls. */
export const URL_WRITE_GAP_MS = 350;

export interface UrlHost {
  href(): string;
  replace(url: URL): void;
  now(): number;
  later(fn: () => void, ms: number): unknown;
}

/**
 * Coalesces URL updates: the first one after a quiet spell is written at once, later ones at most every gap, and the
 * last one always lands. Dragging the slider or the chart fires an update per pixel, which used to hit that cap, so
 * the address could stop following the slider and a shared link opened at an old time.
 */
export function urlWriter(host: UrlHost, gap = URL_WRITE_GAP_MS) {
  let pending: URL | null = null;
  let timer = false;
  let last = -Infinity;
  const flush = (): void => {
    timer = false;
    if (!pending) return;
    const url = pending;
    pending = null;
    last = host.now();
    try {
      host.replace(url);
    } catch {
      /* still capped: the next update carries the full state */
    }
  };
  return {
    set(key: string, value: string | null): void {
      const url = pending ?? new URL(host.href());
      if (value === null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
      pending = url;
      if (timer) return;
      const wait = last + gap - host.now();
      if (wait <= 0) flush();
      else {
        timer = true;
        host.later(flush, wait);
      }
    },
    flush,
  };
}

const writer = urlWriter({
  href: () => location.href,
  replace: (url) => history.replaceState(null, "", url),
  now: () => performance.now(),
  later: (fn, ms) => window.setTimeout(fn, ms),
});
/** Writes any update still waiting (before the page goes away). */
export const flushUrl = (): void => writer.flush();

function setParam(key: string, value: string | null): void {
  writer.set(key, value);
}

export function writeMa(ma: number): void {
  setParam("ma", String(Math.round(ma)));
}

export function writeBoundaries(on: boolean): void {
  setParam("b", on ? "1" : null);
}

export function readPlace(search: string): string | null {
  return new URLSearchParams(search).get("place");
}

/** ?pin=lat,lon (degrees), or null when absent or out of range. */
export function readPin(search: string): { lat: number; lon: number } | null {
  const raw = new URLSearchParams(search).get("pin");
  if (!raw) return null;
  const parts = raw.split(",");
  if (parts.length !== 2) return null;
  const [lat, lon] = parts.map((x) => (x.trim() === "" ? NaN : Number(x)));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

export function writePlace(slug: string): void {
  setParam("pin", null);
  setParam("place", slug === "singapore" ? null : slug);
}

export function writePin(lat: number, lon: number): void {
  setParam("place", null);
  setParam("pin", `${lat.toFixed(2)},${lon.toFixed(2)}`);
}
