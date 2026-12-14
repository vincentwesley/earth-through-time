// Keyboard shortcuts. Pure: main.ts maps an action to what it does. Shortcuts never fire while focus is in a
// form control or on a button or link, so typing, Space on a button and arrow keys on the slider keep working.

export type Where = "globe" | "control" | "page";

export type Action =
  | { kind: "play" }
  | { kind: "step"; myr: number }
  | { kind: "moment"; dir: "older" | "younger" }
  | { kind: "bounds" }
  | { kind: "pin" }
  | { kind: "turn"; dx: number; dy: number }
  | { kind: "zoom"; factor: number }
  | { kind: "drop" };

export interface KeyLike {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

export function whereOf(el: Element | null): Where {
  if (!el) return "page";
  if (el.id === "globe") return "globe";
  if (el.closest("input, select, textarea, button, a, summary, [contenteditable=''], [contenteditable='true']")) return "control";
  return "page";
}

export function actionFor(e: KeyLike, where: Where): Action | null {
  if (where === "control" || e.altKey || e.ctrlKey || e.metaKey) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (where === "globe") {
    const turn = e.shiftKey ? 0.3 : 0.1;
    if (k === "ArrowLeft") return { kind: "turn", dx: -turn, dy: 0 };
    if (k === "ArrowRight") return { kind: "turn", dx: turn, dy: 0 };
    if (k === "ArrowUp") return { kind: "turn", dx: 0, dy: turn };
    if (k === "ArrowDown") return { kind: "turn", dx: 0, dy: -turn };
    if (k === "+" || k === "=") return { kind: "zoom", factor: 0.85 };
    if (k === "-" || k === "_") return { kind: "zoom", factor: 1 / 0.85 };
    if (k === "Enter") return { kind: "drop" };
  } else {
    // the slider runs oldest (left) to today (right), so left goes back in time
    const myr = e.shiftKey ? 50 : 10;
    if (k === "ArrowLeft") return { kind: "step", myr };
    if (k === "ArrowRight") return { kind: "step", myr: -myr };
  }
  if (k === " " || k === "k") return { kind: "play" };
  if (k === "[") return { kind: "moment", dir: "older" };
  if (k === "]") return { kind: "moment", dir: "younger" };
  if (k === "b") return { kind: "bounds" };
  if (k === "f") return { kind: "pin" };
  return null;
}
