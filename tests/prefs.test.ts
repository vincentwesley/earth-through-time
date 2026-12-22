import { describe, expect, it } from "vitest";
import { KEYS, readHintSeen, readSpeed, readTheme, writeHintSeen, writeSpeed, writeTheme, type KeyValue } from "../src/prefs";

function memory(init: Record<string, string> = {}): KeyValue & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

describe("saved settings", () => {
  it("still reads the theme saved by earlier versions under the key 'theme'", () => {
    expect(KEYS.theme).toBe("theme");
    expect(readTheme(memory({ theme: "light" }))).toBe("light");
    expect(readTheme(memory({ theme: "dark" }))).toBe("dark");
    expect(readTheme(memory())).toBe("dark");
  });

  it("new settings never touch or remove existing keys", () => {
    const s = memory({ theme: "light", unrelated: "keep me" });
    writeSpeed(s, "fast");
    writeHintSeen(s);
    expect(s.data).toEqual({ theme: "light", unrelated: "keep me", "ett.speed": "fast", "ett.hint": "1" });
    writeTheme(s, "dark");
    expect(s.data.theme).toBe("dark");
  });

  it("falls back to defaults on bad values or blocked storage", () => {
    expect(readSpeed(memory({ "ett.speed": "warp" }))).toBe("normal");
    expect(readSpeed(null)).toBe("normal");
    expect(readHintSeen(null)).toBe(false);
    const throwing: KeyValue = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readTheme(throwing)).toBe("dark");
    expect(() => writeSpeed(throwing, "slow")).not.toThrow();
  });
});
