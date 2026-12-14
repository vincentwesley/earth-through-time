// The pin's latitude through time: SVG paths for the small chart in the pin card, and a text summary of it
// for screen readers. x runs oldest (left) to today (right), like the time slider; y runs 90°N (top) to 90°S.

/** Latitude of the pin every `stepMa`, index 0 = today (the output of trackOf, latitudes only). */
export type LatTrack = readonly number[];

export interface ChartBox {
  width: number;
  height: number;
  oldestMa: number;
}

export const xOf = (ma: number, b: ChartBox): number => (1 - ma / b.oldestMa) * b.width;
export const yOf = (lat: number, b: ChartBox): number => ((90 - lat) / 180) * b.height;

const r = (n: number) => Math.round(n * 10) / 10;

/** SVG path data through the samples with ages in [fromMa, toMa] (fromMa >= toMa), or "" when none. */
export function latitudePath(track: LatTrack, stepMa: number, b: ChartBox, fromMa = b.oldestMa, toMa = 0): string {
  const pts: string[] = [];
  track.forEach((lat, i) => {
    const ma = i * stepMa;
    if (ma > fromMa || ma < toMa) return;
    pts.push(`${r(xOf(ma, b))},${r(yOf(lat, b))}`);
  });
  if (pts.length < 2) return "";
  return `M${pts.reverse().join("L")}`;
}

/** Furthest south and furthest north the pin went, with when. */
export function latitudeExtremes(track: LatTrack, stepMa: number): { south: [number, number]; north: [number, number] } {
  let south: [number, number] = [Infinity, 0];
  let north: [number, number] = [-Infinity, 0];
  track.forEach((lat, i) => {
    if (lat < south[0]) south = [lat, i * stepMa];
    if (lat > north[0]) north = [lat, i * stepMa];
  });
  return { south, north };
}

const deg = (lat: number) => `${Math.abs(Math.round(lat))}°${lat < 0 ? "S" : "N"}`;
const when = (ma: number) => (ma === 0 ? "today" : `${ma} Ma`);

/** One sentence describing the chart. */
export function latitudeSummary(name: string, track: LatTrack, stepMa: number): string {
  if (track.length === 0) return `No track for ${name}.`;
  const { south, north } = latitudeExtremes(track, stepMa);
  return `${name}'s latitude over the last ${(track.length - 1) * stepMa} million years: furthest south ${deg(south[0])} at ${when(south[1])}, furthest north ${deg(north[0])} at ${when(north[1])}, today ${deg(track[0])}.`;
}

/** The age under a pointer at `x` pixels across a chart `width` wide, rounded to whole Myr. */
export function maAtX(x: number, width: number, oldestMa: number): number {
  const f = Math.min(1, Math.max(0, x / width));
  return Math.round((1 - f) * oldestMa);
}
