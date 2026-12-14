// Settings kept in this browser's localStorage. Existing keys are never renamed or cleared: "theme" has been
// stored since the first release and must keep working. New keys use the "ett." prefix.
import type { Theme } from "./theme";
import { isSpeed, type Speed } from "./data/timescale";

export const KEYS = {
  theme: "theme",
  speed: "ett.speed",
  /** "1" once the person has turned or zoomed the globe, so the first-run hint stays away. */
  hint: "ett.hint",
} as const;

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** localStorage, or null where the browser blocks it (then settings simply don't persist). */
export function browserStorage(): KeyValue | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function get(s: KeyValue | null, key: string): string | null {
  try {
    return s?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function set(s: KeyValue | null, key: string, value: string): void {
  try {
    s?.setItem(key, value);
  } catch {
    /* storage full or blocked: the setting just won't persist */
  }
}

export const readTheme = (s: KeyValue | null): Theme => (get(s, KEYS.theme) === "light" ? "light" : "dark");
export const writeTheme = (s: KeyValue | null, t: Theme): void => set(s, KEYS.theme, t);

export function readSpeed(s: KeyValue | null): Speed {
  const v = get(s, KEYS.speed);
  return isSpeed(v) ? v : "normal";
}
export const writeSpeed = (s: KeyValue | null, v: Speed): void => set(s, KEYS.speed, v);

export const readHintSeen = (s: KeyValue | null): boolean => get(s, KEYS.hint) === "1";
export const writeHintSeen = (s: KeyValue | null): void => set(s, KEYS.hint, "1");
