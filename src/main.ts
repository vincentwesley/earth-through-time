import "./style.css";
import "./credits/credits.js";
import "./brand/logo-resize";
import { applyTheme, nextTheme, type Theme } from "./theme";
import { PlateLookup, Rotations, decodeBoundaries, decodeGeometry, distanceKm, toLatLon, clamp, trackOf, type Manifest, type Pin } from "./data/model";
import { PLACES, placeBySlug } from "./data/places";
import {
  MOMENTS, describeMa, eraAt, formatLatLon, formatMa, isSpeed, latitudeBand, momentAt, periodAt, periodSpan, playStep, stepMoment, timelineBands,
  type Speed,
} from "./data/timescale";
import { latitudePath, latitudeSummary, maAtX, xOf, yOf, type ChartBox } from "./data/latitude";
import { progressOf, readWithProgress } from "./data/loader";
import { actionFor, whereOf, type Action } from "./keys";
import { browserStorage, readHintSeen, readSpeed, readTheme, writeHintSeen, writeSpeed, writeTheme } from "./prefs";
import { MAX_MA, flushUrl, readBoundaries, readMa, readPin, readPlace, writeBoundaries, writeMa, writePin, writePlace } from "./url";

const storage = browserStorage();

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const themeBtn = $<HTMLButtonElement>("#theme");
const slider = $<HTMLInputElement>("#time");
const maOut = $<HTMLOutputElement>("#ma");
const agoOut = $<HTMLElement>("#ago");
const periodOut = $<HTMLElement>("#period");
const eraOut = $<HTMLElement>("#era");
const spanOut = $<HTMLElement>("#period-span");
const playBtn = $<HTMLButtonElement>("#play");
const speedSel = $<HTMLSelectElement>("#speed");
const status = $<HTMLElement>("#status");
const loader = $<HTMLElement>("#loader");
const loadBar = $<HTMLProgressElement>("#load-bar");
const loadSize = $<HTMLElement>("#load-size");
const retryBtn = $<HTMLButtonElement>("#retry");
const hint = $<HTMLElement>("#hint");
const announcer = $<HTMLElement>("#announce");
const momentNote = $<HTMLElement>("#moment-note");
const sgLat = $<HTMLElement>("#sg-pos");
const sgBand = $<HTMLElement>("#sg-band");
const sgDist = $<HTMLElement>("#sg-dist");
const sgNote = $<HTMLElement>("#sg-note");
const sgTitle = $<HTMLElement>("#h-sg");
const sgDesc = $<HTMLElement>("#sg-desc");
const placeSel = $<HTMLSelectElement>("#place");
const tapHint = $<HTMLElement>("#tap-hint");
const TAP_HINT = tapHint.textContent ?? "";
const SG_DESC = sgDesc.textContent ?? "";
const SG_NOTE = sgNote.textContent ?? "";
const label = $<HTMLElement>("#pin-label");
const boundsBtn = $<HTMLButtonElement>("#bounds");
const boundsKey = $<HTMLElement>("#bounds-key");
const latChart = document.querySelector<SVGSVGElement>("#lat-chart")!;
const latLine = document.querySelector<SVGPathElement>("#lat-line")!;
const latPre = document.querySelector<SVGPathElement>("#lat-pre")!;
const latNow = document.querySelector<SVGLineElement>("#lat-now")!;
const latDot = $<HTMLElement>("#lat-dot");
const latDesc = $<HTMLElement>("#lat-desc");

type GlobeT = import("./globe/globe").Globe;
let globe: GlobeT | null = null;
let palettes: typeof import("./globe/globe").PALETTES | null = null;
let manifest: Manifest | null = null;
let rotations: Rotations | null = null;
let lookup: PlateLookup | null = null;
let pin: Pin | null = null;
/** The pin's latitude every TRACK_STEP Myr, index 0 = today (drawn in the pin card). */
let latTrack: number[] = [];
const TRACK_STEP = 5;
const CHART: ChartBox = { width: 300, height: 120, oldestMa: MAX_MA };

/** Tell screen readers about a change that happened away from their focus (a jump, a new pin). */
function announce(text: string): void {
  announcer.textContent = "";
  // a fresh text node after a tick makes repeated messages announce again
  window.setTimeout(() => (announcer.textContent = text), 50);
}

let theme: Theme = readTheme(storage);
function syncTheme(t: Theme): void {
  theme = t;
  applyTheme(t);
  themeBtn.setAttribute("aria-pressed", String(t === "light"));
  themeBtn.textContent = t === "light" ? "Dark theme" : "Light theme";
  if (globe && palettes) globe.applyPalette(palettes[t]);
}
syncTheme(theme);
themeBtn.addEventListener("click", () => {
  const t = nextTheme(theme);
  writeTheme(storage, t);
  syncTheme(t);
});

// the coloured geologic timeline under the slider (oldest on the left, like the slider)
const bands = $<HTMLElement>("#bands");
for (const b of timelineBands(MAX_MA)) {
  const seg = document.createElement("span");
  seg.style.flexGrow = String(b.share);
  seg.style.background = b.color;
  seg.title = b.name;
  bands.append(seg);
}

const momentButtons = new Map<number, HTMLButtonElement>();

function show(ma: number): void {
  ma = clamp(ma, 0, MAX_MA);
  slider.value = String(Math.round(ma));
  slider.setAttribute("aria-valuetext", describeMa(ma));
  maOut.value = formatMa(ma);
  agoOut.hidden = Math.round(ma) <= 0;
  const p = periodAt(ma);
  periodOut.textContent = ma <= 0 ? "Present day" : p.name;
  periodOut.style.setProperty("--period", p.color);
  eraOut.textContent = `${eraAt(ma)} era`;
  spanOut.textContent = `${p.name} ${periodSpan(ma)}`;
  const m = momentAt(ma);
  for (const [at, b] of momentButtons) b.setAttribute("aria-pressed", String(m?.ma === at));
  momentNote.hidden = !m;
  momentNote.textContent = m?.note ?? "";
  drawNow(ma);
  if (!manifest || !globe) return;
  globe.setTime(ma);
  if (!pin) return;
  const [lat, lon] = toLatLon(globe.pinAt(ma));
  sgLat.textContent = formatLatLon(lat, lon);
  sgBand.textContent = latitudeBand(lat);
  sgDist.textContent = `${Math.round(distanceKm([lat, lon], [pin.lat, pin.lon])).toLocaleString("en")} km`;
  sgNote.hidden = pin.beginMa === manifest.noBegin || ma <= pin.beginMa;
  placeDot(ma, lat);
}

/** A short spoken summary of where the pin is now. */
function where(ma: number): string {
  const time = ma <= 0 ? "Today" : `${formatMa(ma)}, ${periodAt(ma).name}`;
  if (!pin || !globe) return `${time}.`;
  const [lat, lon] = toLatLon(globe.pinAt(ma));
  return `${time}. ${pin.name} at ${formatLatLon(lat, lon)}, ${latitudeBand(lat).toLowerCase()}.`;
}

/** Move to a time from a button or key (not the slider), save it in the URL and say where we are. */
function jump(ma: number): void {
  setPlaying(false);
  ma = clamp(Math.round(ma), 0, MAX_MA);
  show(ma);
  writeMa(ma);
  announce(where(ma));
}

// ---- latitude chart ----
function drawTrack(): void {
  if (!pin || !manifest) return;
  const begin = pin.beginMa === manifest.noBegin ? MAX_MA : Math.min(pin.beginMa, MAX_MA);
  latLine.setAttribute("d", latitudePath(latTrack, TRACK_STEP, CHART, begin, 0));
  latPre.setAttribute("d", begin < MAX_MA ? latitudePath(latTrack, TRACK_STEP, CHART, MAX_MA, begin) : "");
  latDesc.textContent = latitudeSummary(pin.name, latTrack, TRACK_STEP);
}
function drawNow(ma: number): void {
  const x = String(xOf(ma, CHART));
  latNow.setAttribute("x1", x);
  latNow.setAttribute("x2", x);
}
function placeDot(ma: number, lat: number): void {
  latDot.style.left = `${(xOf(ma, CHART) / CHART.width) * 100}%`;
  latDot.style.top = `${(yOf(lat, CHART) / CHART.height) * 100}%`;
  latDot.hidden = false;
}
let chartDrag = false;
function chartScrub(e: PointerEvent): void {
  const r = latChart.getBoundingClientRect();
  const ma = maAtX(e.clientX - r.left, r.width, MAX_MA);
  setPlaying(false);
  show(ma);
  writeMa(ma);
}
latChart.addEventListener("pointerdown", (e) => {
  chartDrag = true;
  latChart.setPointerCapture(e.pointerId);
  chartScrub(e);
});
latChart.addEventListener("pointermove", (e) => chartDrag && chartScrub(e));
for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) latChart.addEventListener(t, () => (chartDrag = false));

// ---- playback ----
let speed: Speed = readSpeed(storage);
speedSel.value = speed;
speedSel.addEventListener("change", () => {
  if (!isSpeed(speedSel.value)) return;
  speed = speedSel.value;
  writeSpeed(storage, speed);
});

let playing = false;
let last = 0;
function setPlaying(on: boolean): void {
  if (playing === on) return;
  playing = on;
  playBtn.textContent = on ? "Pause" : "Play";
  playBtn.setAttribute("aria-pressed", String(on));
  document.body.toggleAttribute("data-playing", on);
  if (on) {
    if (Number(slider.value) <= 0) show(MAX_MA);
    last = performance.now();
    requestAnimationFrame(step);
  }
}
function step(): void {
  if (!playing) return;
  // Clock from performance.now(), not the rAF timestamp: in headless and software-rendered browsers the
  // rAF timestamp can advance far slower than real time, which made play crawl.
  const now = performance.now();
  const next = playStep(globe?.time ?? Number(slider.value), now - last, speed);
  last = now;
  show(next);
  if (next <= 0) {
    setPlaying(false);
    writeMa(0);
    announce(where(0));
    return;
  }
  requestAnimationFrame(step);
}

slider.addEventListener("input", () => {
  setPlaying(false);
  show(Number(slider.value));
  writeMa(Number(slider.value));
});
playBtn.addEventListener("click", () => {
  const on = !playing;
  setPlaying(on);
  if (!on) writeMa(Number(slider.value));
});
$<HTMLButtonElement>("#back").addEventListener("click", () => jump(Number(slider.value) + 10));
$<HTMLButtonElement>("#fwd").addEventListener("click", () => jump(Number(slider.value) - 10));
$<HTMLButtonElement>("#focus").addEventListener("click", () => globe?.focusPin());

const moments = $<HTMLUListElement>("#moments");
for (const m of MOMENTS) {
  const li = document.createElement("li");
  const b = document.createElement("button");
  b.type = "button";
  b.className = "hs-chip";
  b.textContent = m.ma > 0 ? `${formatMa(m.ma)} · ${m.label}` : m.label;
  b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => jump(m.ma));
  momentButtons.set(m.ma, b);
  li.append(b);
  moments.append(li);
}

let boundsOn = false;
function setBounds(on: boolean): void {
  boundsOn = on;
  boundsBtn.setAttribute("aria-pressed", String(on));
  boundsKey.hidden = !on;
  globe?.setBoundariesVisible(on);
}
boundsBtn.addEventListener("click", () => {
  setBounds(!boundsOn);
  writeBoundaries(boundsOn);
});

for (const p of PLACES) placeSel.add(new Option(p.name, p.slug));

/** Point the card, label, chart and globe at a pin. */
function usePin(next: Pin, slug: string | null): void {
  if (!manifest || !rotations) return;
  pin = next;
  const isSg = slug === "singapore";
  placeSel.value = slug ?? "";
  if (!slug) {
    if (!placeSel.querySelector('option[value=""]')) placeSel.add(new Option("Your pin", ""), 0);
    placeSel.value = "";
  } else placeSel.querySelector('option[value=""]')?.remove();
  sgTitle.textContent = slug ? `${next.name}'s rocks` : "Your pin's rocks";
  label.textContent = next.name;
  const plateId = manifest.plates[next.plateIndex];
  sgDesc.textContent = isSg
    ? SG_DESC
    : `The pin rides plate ${plateId} in the Merdith et al. (2021) model. The dashed line is its whole 750 Myr track.`;
  sgNote.textContent = isSg
    ? SG_NOTE
    : `The model's polygon for this spot begins at ${next.beginMa} Ma. Earlier positions follow plate ${plateId}'s rotation, so this crust may not have existed yet.`;
  latTrack = trackOf(rotations, next, MAX_MA, TRACK_STEP).map(([lat]) => lat);
  drawTrack();
  globe?.setPin(next);
  show(Number(slider.value));
}

/** Build a pin from present-day coordinates, or null where the model has no plate. */
function pinFor(name: string, lat: number, lon: number): Pin | null {
  const hit = lookup?.at(lat, lon);
  return hit ? { name, lat, lon, ...hit } : null;
}

placeSel.addEventListener("change", () => {
  const p = placeBySlug(placeSel.value);
  const next = p && pinFor(p.name, p.lat, p.lon);
  if (!p || !next) return;
  usePin(next, p.slug);
  writePlace(p.slug);
  globe?.focusPin();
  announce(where(Number(slider.value)));
});

/** Drop a pin at present-day coordinates (a tap, or Enter on the globe). Only at Today. */
function dropPin(lat: number, lon: number): void {
  if ((globe?.time ?? 0) > 0.5) {
    tapHint.textContent = "Go to Today to drop a pin: past positions can't be traced back to one plate.";
    return;
  }
  const next = pinFor("Your pin", lat, lon);
  if (!next) {
    tapHint.textContent = "No plate data here in the model.";
    return;
  }
  tapHint.textContent = TAP_HINT;
  usePin(next, null);
  writePin(lat, lon);
  announce(`Pin dropped at ${formatLatLon(lat, lon)}.`);
}

// ---- keyboard ----
function run(a: Action): void {
  switch (a.kind) {
    case "play":
      playBtn.click();
      break;
    case "step":
      jump(Number(slider.value) + a.myr);
      break;
    case "moment": {
      const m = stepMoment(Number(slider.value), a.dir);
      if (m) jump(m.ma);
      break;
    }
    case "bounds":
      boundsBtn.click();
      break;
    case "pin":
      globe?.focusPin();
      break;
    case "turn":
      globe?.turn(a.dx, a.dy);
      dismissHint();
      break;
    case "zoom":
      globe?.zoomBy(a.factor);
      dismissHint();
      break;
    case "drop": {
      const c = globe?.centreLatLon();
      if (c) dropPin(...c);
      break;
    }
  }
}
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || (e.repeat && e.key === " ")) return;
  const a = actionFor(e, whereOf(document.activeElement));
  if (!a) return;
  e.preventDefault();
  run(a);
});

addEventListener("pagehide", flushUrl);

// ---- first-run hint ----
function dismissHint(): void {
  if (hint.hidden) return;
  hint.hidden = true;
  writeHintSeen(storage);
}

show(readMa(location.search) ?? 250);
setBounds(readBoundaries(location.search));

// ---- loading ----
function setProgress(loaded: number, total: number): void {
  const p = progressOf(loaded, total);
  loadBar.value = p.percent;
  loadSize.textContent = p.text;
}

async function load(): Promise<void> {
  const base = `${import.meta.env.BASE_URL}frames/`;
  const get = async (file: string) => {
    const res = await fetch(base + file);
    if (!res.ok) throw new DataError(`${file}: HTTP ${res.status}`);
    return res;
  };
  const fetchFailed = (e: unknown) => {
    throw e instanceof DataError ? e : new DataError(String(e));
  };
  loader.hidden = false;
  retryBtn.hidden = true;
  status.textContent = "Loading the plate model…";
  manifest = (await get("manifest.json").then((r) => r.json(), fetchFailed)) as Manifest;
  const files = [manifest.geometry, manifest.rotations, manifest.boundaries, manifest.lookup];
  const total = files.reduce((n, f) => n + f.bytes, 0);
  let loaded = 0;
  setProgress(0, total);
  const grab = (file: string) =>
    get(file)
      .then((res) =>
        readWithProgress(res, (n) => {
          loaded += n;
          setProgress(loaded, total);
        }),
      )
      .catch(fetchFailed);
  const [[g, r, b, l], mod] = await Promise.all([Promise.all(files.map((f) => grab(f.file))), import("./globe/globe")]);
  status.textContent = "Building the globe…";
  rotations = new Rotations(manifest, new Int16Array(r));
  lookup = new PlateLookup(manifest.lookup, l);
  const s = manifest.singapore;
  const singapore: Pin = { name: "Singapore", lat: s.lat, lon: s.lon, plateIndex: s.plateIndex, beginMa: s.polygonBeginMa };
  const fromUrl = readPin(location.search);
  const place = placeBySlug(readPlace(location.search));
  let first: [Pin, string | null] = [singapore, "singapore"];
  const urlPin = fromUrl && pinFor("Your pin", fromUrl.lat, fromUrl.lon);
  const placePin = place && place.slug !== "singapore" && pinFor(place.name, place.lat, place.lon);
  if (urlPin) first = [urlPin, null];
  else if (placePin && place) first = [placePin, place.slug];
  // A ?pin= off the model's plates or an unknown ?place= falls back to another place: say so in the address too, so
  // the link shared next opens what the page shows.
  const slug = first[1];
  if (slug && (new URLSearchParams(location.search).has("pin") || readPlace(location.search) !== (slug === "singapore" ? null : slug))) writePlace(slug);
  palettes = mod.PALETTES;
  const canvas = $<HTMLCanvasElement>("#globe");
  const g3 = new mod.Globe({
    canvas,
    manifest,
    geometry: decodeGeometry(manifest, g),
    rotations,
    boundaries: decodeBoundaries(manifest, b),
    pin: first[0],
    reducedMotion,
  });
  globe = g3;
  g3.setBoundariesVisible(boundsOn);
  usePin(...first);
  g3.onTap(dropPin);
  g3.onInteract(dismissHint);
  g3.applyPalette(mod.PALETTES[theme]);
  g3.onRender(() => {
    const p = g3.pinScreen();
    label.hidden = !p;
    if (p) label.style.transform = `translate(${p.x}px, ${p.y}px)`;
  });
  show(Number(slider.value));
  g3.focusPin();
  status.textContent = "";
  loader.hidden = true;
  hint.hidden = readHintSeen(storage);
  document.body.dataset.ready = "true";
}

class DataError extends Error {}

function start(): void {
  load().catch((err: unknown) => {
    console.error(err);
    const network = err instanceof DataError;
    loadBar.hidden = true;
    loadSize.textContent = "";
    retryBtn.hidden = !network;
    status.textContent = network
      ? "Could not load the plate model. Check your connection and try again."
      : "Could not start the 3D globe. It needs WebGL 2; try a recent Chrome, Firefox, Safari or Edge.";
  });
}
retryBtn.addEventListener("click", () => {
  loadBar.hidden = false;
  start();
});
start();
