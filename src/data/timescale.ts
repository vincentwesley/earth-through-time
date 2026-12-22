// Geologic periods (ICS International Chronostratigraphic Chart v2024/12: base ages
// and the chart's standard colours), the jump points, and display formatting.

export interface Period {
  name: string;
  /** Age of the period's base, in Ma. */
  start: number;
  color: string;
  /** The base age is approximate on the ICS chart ("~"). */
  approx?: boolean;
}

/** Youngest first. Bases from ICS v2024/12 (Ediacaran and Cryogenian are approximate, "~"). */
export const PERIODS: readonly Period[] = [
  { name: "Quaternary", start: 2.58, color: "#f9f97f" },
  { name: "Neogene", start: 23.04, color: "#ffe619" },
  { name: "Paleogene", start: 66.0, color: "#fd9a52" },
  { name: "Cretaceous", start: 143.1, color: "#7fc64e" },
  { name: "Jurassic", start: 201.4, color: "#34b2c9" },
  { name: "Triassic", start: 251.902, color: "#812b92" },
  { name: "Permian", start: 298.9, color: "#f04028" },
  { name: "Carboniferous", start: 358.86, color: "#67a599" },
  { name: "Devonian", start: 419.62, color: "#cb8c37" },
  { name: "Silurian", start: 443.1, color: "#b3e1b6" },
  { name: "Ordovician", start: 486.85, color: "#009270" },
  { name: "Cambrian", start: 538.8, color: "#7fa056" },
  { name: "Ediacaran", start: 635, color: "#fed96a", approx: true },
  { name: "Cryogenian", start: 720, color: "#fecc5c", approx: true },
  { name: "Tonian", start: 1000, color: "#febf4e" },
];

/** Eras, youngest first, with base ages from ICS v2024/12 (Neoproterozoic is an era of the Proterozoic eon). */
export const ERAS: readonly { name: string; start: number }[] = [
  { name: "Cenozoic", start: 66.0 },
  { name: "Mesozoic", start: 251.902 },
  { name: "Paleozoic", start: 538.8 },
  { name: "Neoproterozoic", start: 1000 },
];

export interface Moment {
  ma: number;
  label: string;
  /** One line on what to look for on the globe. */
  note: string;
}

/** Jump points shown as chips under the slider, oldest first. */
export const MOMENTS: readonly Moment[] = [
  { ma: 750, label: "Rodinia breaking up", note: "The supercontinent Rodinia is starting to rift apart." },
  { ma: 520, label: "Gondwana assembled", note: "Gondwana, a huge southern landmass, has come together." },
  { ma: 250, label: "Pangaea", note: "Almost all land is joined in one supercontinent, Pangaea." },
  { ma: 180, label: "Pangaea splits", note: "Pangaea is breaking up and the central Atlantic is opening." },
  { ma: 66, label: "End of dinosaurs", note: "An asteroid impact ends the Cretaceous period and the non-bird dinosaurs." },
  { ma: 0, label: "Today", note: "The continents as they are now. Their plates still move a few centimetres a year." },
];

/** The moment at exactly this (rounded) age, if any. */
export function momentAt(ma: number): Moment | undefined {
  const r = Math.round(ma);
  return MOMENTS.find((m) => m.ma === r);
}

/** The next moment in a direction: "older" goes back in time, "younger" towards today. Wraps at neither end. */
export function stepMoment(ma: number, dir: "older" | "younger"): Moment | undefined {
  const r = Math.round(ma);
  return dir === "older"
    ? [...MOMENTS].reverse().find((m) => m.ma > r)
    : MOMENTS.find((m) => m.ma < r);
}

/** Playback speeds, in million years per second of real time. */
export const SPEEDS = { slow: 10, normal: 40, fast: 100 } as const;
export type Speed = keyof typeof SPEEDS;
export const isSpeed = (x: unknown): x is Speed => typeof x === "string" && Object.hasOwn(SPEEDS, x);

/**
 * Longest frame gap that play counts in full. A slow device (or a software-rendered test browser) draws
 * well under 10 frames a second; capping each frame at 0.1 s made play crawl there. Past this, the time a
 * hidden tab was paused doesn't come back as a jump.
 */
export const MAX_FRAME_S = 0.5;

/** The time after one animation frame of play, `dtMs` after the last one, moving toward today. */
export function playStep(ma: number, dtMs: number, speed: Speed): number {
  const dt = Math.min(MAX_FRAME_S, Math.max(0, dtMs) / 1000);
  return Math.max(0, ma - dt * SPEEDS[speed]);
}

/** The period containing `ma`; a boundary age belongs to the younger period (66 Ma is Paleogene). */
export function periodAt(ma: number): Period {
  return PERIODS.find((p) => ma <= p.start) ?? PERIODS[PERIODS.length - 1];
}

export function eraAt(ma: number): string {
  return (ERAS.find((e) => ma <= e.start) ?? ERAS[ERAS.length - 1]).name;
}

function age(n: number): string {
  return n < 10 ? String(Math.round(n * 100) / 100) : String(Math.round(n * 10) / 10);
}

/** "251.9 to 201.4 Ma": the time span of the period that contains `ma`. */
export function periodSpan(ma: number): string {
  const p = periodAt(ma);
  const i = PERIODS.indexOf(p);
  const younger = i > 0 ? PERIODS[i - 1] : null;
  const from = `${p.approx ? "~" : ""}${age(p.start)}`;
  return younger ? `${from} to ${younger.approx ? "~" : ""}${age(younger.start)} Ma` : `${from} Ma to today`;
}

/** Periods overlapping [0, maxMa], oldest first, with their share of that span: the coloured timeline under the slider. */
export function timelineBands(maxMa: number): { name: string; color: string; share: number }[] {
  return PERIODS.map((p, i) => {
    const end = i > 0 ? PERIODS[i - 1].start : 0;
    const share = Math.max(0, Math.min(p.start, maxMa) - end) / maxMa;
    return { name: p.name, color: p.color, share };
  })
    .filter((b) => b.share > 0)
    .reverse();
}

export function formatMa(ma: number): string {
  const r = Math.round(ma);
  return r <= 0 ? "Today" : `${r} Ma`;
}

export function describeMa(ma: number): string {
  const r = Math.round(ma);
  return r <= 0 ? "Today" : `${r} million years ago, ${periodAt(ma).name} period`;
}

export function formatLatLon(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(1)}°${lat < 0 ? "S" : "N"} ${Math.abs(lon).toFixed(1)}°${lon < 0 ? "W" : "E"}`;
}

/** Tropics and polar bands use the same circles as the globe's guides (23.44°, 66.56°). */
export function latitudeBand(lat: number): string {
  const a = Math.abs(lat);
  if (a < 23.44) return "Tropics";
  if (a < 35) return "Subtropics";
  if (a < 66.56) return "Mid-latitudes";
  return "Polar regions";
}
