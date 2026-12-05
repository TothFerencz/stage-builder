import { createObject, uid } from "./catalog";
import { profileFor } from "./dmx";
import { supportTop } from "./placement";
import type { Cable, CableKind, ItemType, StageObject } from "./types";

/**
 * Cable plan logic: which ports every device has, which signals reach it,
 * load per power circuit, DMX line limits, cable lengths, and auto-wiring.
 *
 * Signal model (upstream → downstream):
 * - power:   power distro → device (fixtures pass it on through their THRU socket)
 * - dmx:     lighting console / DMX node → fixture → fixture … (daisy chain)
 * - network: lighting console → DMX node, audio console ↔ stagebox (either direction)
 * - video:   media server → LED processor → LED surfaces (one data line per ~10 m²)
 * - audio:   audio console ⇢ (network) ⇢ stagebox → active speaker / amp rack → passive speaker
 *            mics, instruments, DJ booth → stagebox inputs (one desk channel per line)
 */

export const CABLE_KINDS: { id: CableKind; label: string; color: string; connector: string; key: string }[] = [
  { id: "power", label: "Power", color: "#f87171", connector: "powerCON TRUE1 · H07RN-F 3×2.5 mm²", key: "1" },
  { id: "dmx", label: "DMX", color: "#facc15", connector: "DMX cable · 5-pin XLR", key: "2" },
  { id: "audio", label: "Audio", color: "#34d399", connector: "Mic cable · 3-pin XLR / Speakon NL4", key: "3" },
  { id: "video", label: "Video", color: "#60a5fa", connector: "Cat6 / etherCON (LED data)", key: "4" },
  { id: "network", label: "Network", color: "#c084fc", connector: "Cat6 / etherCON", key: "5" },
];
export const KIND_INFO = Object.fromEntries(CABLE_KINDS.map((k) => [k.id, k])) as Record<CableKind, (typeof CABLE_KINDS)[number]>;

/** One 16 A circuit at 230 V. */
export const CIRCUIT_W = 3680;
/** RS-485 limit of devices on one DMX line (without a splitter). */
export const DMX_LINE_DEVICES = 32;
/** Pixel area one LED processor data port drives (m²). */
const LED_PORT_M2 = 10;
/** Average LED draw (W/m²). */
const LED_W_M2 = 250;

type Ports = Partial<Record<CableKind, number>>;
export interface PortSpec {
  in: Ports;
  out: Ports;
}

const LIGHTS = new Set<ItemType>(["moving-head", "spot", "wash", "par", "ledbar", "laser"]);
const SFX = new Set<ItemType>(["confetti", "co2", "fog", "spark", "flame", "waterfall", "streamer", "bubble", "snow", "pyro"]);
export const LED_SURFACES = new Set<ItemType>(["ledwall", "led-arch", "led-ring", "led-pillar"]);
/** Devices that only emit a signal while they have power. */
const ACTIVE = new Set<ItemType>(["light-console", "dmx-node", "stagebox", "audio-console", "amp-rack", "media-server", "led-processor", "guitar-amp", "bass-amp", "keyboard"]);
/** Sound sources on stage: each audio output is one input channel on the sound desk. */
export const AUDIO_SOURCES = new Set<ItemType>(["mic", "drum-kit", "guitar-amp", "bass-amp", "keyboard", "booth"]);
export const INFRA = new Set<ItemType>([
  "power-distro",
  "light-console",
  "dmx-node",
  "stagebox",
  "audio-console",
  "amp-rack",
  "media-server",
  "led-processor",
]);

/** LED pixel area (m²) of an LED surface. */
export function ledArea(o: StageObject): number {
  switch (o.type) {
    case "ledwall":
      return o.w * o.h;
    case "led-pillar":
      return 2 * (o.w + o.d) * o.h;
    case "led-arch":
    case "led-ring":
      return o.w * o.h * 0.35;
    default:
      return 0;
  }
}

const WATTS: Partial<Record<ItemType, number>> = {
  "moving-head": 450,
  spot: 400,
  wash: 350,
  par: 120,
  ledbar: 60,
  laser: 80,
  confetti: 50,
  co2: 50,
  fog: 1500,
  spark: 800,
  flame: 300,
  sub: 1200,
  booth: 800,
  "light-console": 400,
  "dmx-node": 30,
  stagebox: 150,
  "audio-console": 300,
  "amp-rack": 3000,
  "guitar-amp": 100,
  "bass-amp": 400,
  keyboard: 60,
  "monitor-wedge": 500,
  "media-server": 800,
  "led-processor": 200,
};

/** Power draw (W) of a device. */
export function wattsOf(o: StageObject): number {
  if (LED_SURFACES.has(o.type)) return Math.round(ledArea(o) * LED_W_M2);
  if (o.type === "line-array") return Math.max(1, Math.round(o.h / 0.35)) * 250;
  return WATTS[o.type] ?? 0;
}

/** Inputs and outputs per cable kind. Gear drawing more than one circuit gets one power input per 16 A. */
export function portsOf(o: StageObject): PortSpec {
  const p = basePorts(o);
  if (p.in.power) {
    p.in.power = Math.max(p.in.power, Math.ceil(wattsOf(o) / CIRCUIT_W));
    // only gear with a real powerCON THRU socket loops power on: lights and active PA / wedges.
    // Backline, consoles, stagebox, processors and effects get their own feed from a distro.
    if (p.in.power === 1 && POWER_THRU.has(o.type)) p.out.power = 1;
    else delete p.out.power;
  }
  return p;
}

const POWER_THRU = new Set<ItemType>([...LIGHTS, "line-array", "sub", "monitor-wedge"]);

function basePorts(o: StageObject): PortSpec {
  const t = o.type;
  if (LIGHTS.has(t)) return { in: { power: 1, dmx: 1 }, out: { power: 1, dmx: 1 } };
  if (SFX.has(t)) return { in: { power: 1, dmx: 1 }, out: { dmx: 1 } };
  if (LED_SURFACES.has(t)) {
    return {
      in: { power: Math.max(1, Math.ceil(wattsOf(o) / CIRCUIT_W)), video: Math.max(1, Math.ceil(ledArea(o) / LED_PORT_M2)) },
      out: {},
    };
  }
  switch (t) {
    case "speaker":
      return { in: { audio: 1 }, out: { audio: 1 } };
    case "line-array":
    case "sub":
      return { in: { power: 1, audio: 1 }, out: { power: 1, audio: 1 } };
    case "booth":
      return { in: { power: 1 }, out: { audio: 2 } };
    case "mic":
      return { in: {}, out: { audio: 1 } };
    case "drum-kit":
      return { in: {}, out: { audio: 4 } };
    case "guitar-amp":
    case "bass-amp":
      return { in: { power: 1 }, out: { audio: 1 } };
    case "keyboard":
      return { in: { power: 1 }, out: { audio: 2 } };
    case "monitor-wedge":
      return { in: { power: 1, audio: 1 }, out: { power: 1, audio: 1 } };
    case "power-distro":
      return { in: {}, out: { power: 12 } };
    case "light-console":
      return { in: { power: 1 }, out: { dmx: 4, network: 2 } };
    case "dmx-node":
      return { in: { power: 1, network: 1 }, out: { dmx: 8, network: 1 } };
    case "stagebox":
      return { in: { power: 1, audio: 32, network: 1 }, out: { audio: 16, network: 1 } };
    case "audio-console":
      return { in: { power: 1, network: 2 }, out: { audio: 8, network: 1 } };
    case "amp-rack":
      return { in: { power: 1, audio: 4 }, out: { audio: 8 } };
    case "media-server":
      return { in: { power: 1 }, out: { video: 4 } };
    case "led-processor":
      return { in: { power: 1, video: 2 }, out: { video: 8 } };
    default:
      return { in: {}, out: {} };
  }
}

/** Kinds a device must receive to work. */
export function requiredKinds(o: StageObject): CableKind[] {
  const p = portsOf(o).in;
  const req: CableKind[] = [];
  if (p.power) req.push("power");
  if (p.dmx) req.push("dmx");
  if (p.video) req.push("video");
  if (p.audio && o.type !== "stagebox") req.push("audio");
  if (p.network) req.push("network");
  return req;
}

export const hasPorts = (o: StageObject) => {
  const p = portsOf(o);
  return Object.keys(p.in).length + Object.keys(p.out).length > 0;
};

// ------------------------------------------------------------------ graph

export interface Graph {
  byId: Map<string, StageObject>;
  /** Live cables only (both ends exist). */
  cables: Cable[];
  into: Map<string, Cable[]>;
  outOf: Map<string, Cable[]>;
}

export function buildGraph(objects: StageObject[], cables: Cable[]): Graph {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const live = cables.filter((c) => byId.has(c.from) && byId.has(c.to));
  const into = new Map<string, Cable[]>();
  const outOf = new Map<string, Cable[]>();
  for (const c of live) {
    (into.get(c.to) ?? into.set(c.to, []).get(c.to)!).push(c);
    (outOf.get(c.from) ?? outOf.set(c.from, []).get(c.from)!).push(c);
  }
  return { byId, cables: live, into, outOf };
}

const count = (list: Cable[] | undefined, kind: CableKind) => (list ? list.filter((c) => c.kind === kind).length : 0);

/** Does `o` emit `kind` on its outputs (given what it receives)? */
function emits(g: Graph, o: StageObject, kind: CableKind, fed: (id: string, k: CableKind) => boolean): boolean {
  if (!portsOf(o).out[kind]) return false;
  if (ACTIVE.has(o.type) && !fed(o.id, "power")) return false;
  switch (o.type) {
    case "power-distro":
    case "light-console":
    case "audio-console":
    case "media-server":
    case "booth":
    case "mic":
    case "drum-kit":
    case "guitar-amp":
    case "bass-amp":
    case "keyboard":
      return true;
    case "dmx-node":
      return kind === "network" || fed(o.id, "network");
    case "stagebox":
      return kind === "network" || fed(o.id, "network");
    case "led-processor":
      return fed(o.id, "video");
    default:
      // THRU / link sockets pass on what comes in
      return fed(o.id, kind);
  }
}

export interface Analysis {
  graph: Graph;
  /** Kinds each device is missing (only devices that need something). */
  missing: Map<string, CableKind[]>;
  fed: (id: string, kind: CableKind) => boolean;
  /** Feeds connected per device and kind, vs. ports needed (LED walls need several). */
  feeds: (id: string, kind: CableKind) => { have: number; need: number };
  circuits: Circuit[];
  dmxLines: DmxLine[];
  warnings: Warning[];
}

export interface Circuit {
  /** First cable of the run (from the distro). */
  cable: Cable;
  distro: string;
  watts: number;
  devices: string[];
}

export interface DmxLine {
  cable: Cable;
  source: string;
  /** "A".."D" for console ports, "1".."8" for node ports. */
  port: string;
  devices: string[];
  channels: number;
}

export interface Warning {
  level: "error" | "warn";
  text: string;
  ids: string[];
}

export function analyze(objects: StageObject[], cables: Cable[]): Analysis {
  const g = buildGraph(objects, cables);
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();

  const fed = (id: string, kind: CableKind): boolean => {
    const key = `${id}:${kind}`;
    const m = memo.get(key);
    if (m !== undefined) return m;
    if (visiting.has(key)) return false;
    visiting.add(key);
    const o = g.byId.get(id);
    let ok = false;
    if (o) {
      // roots feed themselves (power distro is the supply; consoles are the network hubs)
      if (kind === "power" && o.type === "power-distro") ok = true;
      else if (kind === "network" && (o.type === "light-console" || o.type === "audio-console")) ok = fed(id, "power");
      else {
        for (const c of g.into.get(id) ?? []) {
          if (c.kind !== kind) continue;
          const src = g.byId.get(c.from)!;
          if (emits(g, src, kind, fed)) {
            ok = true;
            break;
          }
        }
        // network links work both ways
        if (!ok && kind === "network") {
          for (const c of g.outOf.get(id) ?? []) {
            if (c.kind !== "network") continue;
            const dst = g.byId.get(c.to)!;
            if (dst.type === "light-console" || dst.type === "audio-console" ? fed(dst.id, "power") : false) {
              ok = true;
              break;
            }
          }
        }
      }
    }
    visiting.delete(key);
    memo.set(key, ok);
    return ok;
  };

  const feeds = (id: string, kind: CableKind) => {
    const o = g.byId.get(id);
    const need = o ? (portsOf(o).in[kind] ?? 0) : 0;
    return { have: count(g.into.get(id), kind), need };
  };

  const missing = new Map<string, CableKind[]>();
  for (const o of objects) {
    const req = requiredKinds(o);
    if (!req.length) continue;
    const miss = req.filter((k) => !fed(o.id, k));
    missing.set(o.id, miss);
  }

  const warnings: Warning[] = [];
  const name = (id: string) => g.byId.get(id)?.name ?? "?";

  // ---- power circuits: follow each run from a distro outlet through the THRU sockets
  const circuits: Circuit[] = [];
  for (const o of objects) {
    if (o.type !== "power-distro") continue;
    for (const c of g.outOf.get(o.id) ?? []) {
      if (c.kind !== "power") continue;
      const devices: string[] = [];
      let watts = 0;
      const seen = new Set<string>();
      const walk = (cab: Cable) => {
        const dst = g.byId.get(cab.to)!;
        if (seen.has(dst.id) || dst.type === "power-distro") return;
        seen.add(dst.id);
        devices.push(dst.id);
        // an LED wall on several feeds shares its load between them
        watts += wattsOf(dst) / Math.max(1, count(g.into.get(dst.id), "power"));
        for (const n of g.outOf.get(dst.id) ?? []) if (n.kind === "power") walk(n);
      };
      walk(c);
      circuits.push({ cable: c, distro: o.id, watts: Math.round(watts), devices });
      if (watts > CIRCUIT_W) {
        warnings.push({
          level: "error",
          text: `${o.name}: a 16 A circuit carries ${(watts / 1000).toFixed(1)} kW (max ${(CIRCUIT_W / 1000).toFixed(2)} kW) – split the chain`,
          ids: devices,
        });
      }
    }
  }

  // ---- DMX lines: from each console / node output down the daisy chain
  const dmxLines: DmxLine[] = [];
  for (const o of objects) {
    if (o.type !== "light-console" && o.type !== "dmx-node") continue;
    const outs = (g.outOf.get(o.id) ?? []).filter((c) => c.kind === "dmx");
    outs.forEach((c, i) => {
      const devices: string[] = [];
      let channels = 0;
      let cur: Cable | undefined = c;
      const seen = new Set<string>();
      while (cur && !seen.has(cur.to)) {
        seen.add(cur.to);
        const dst: StageObject = g.byId.get(cur.to)!;
        devices.push(dst.id);
        channels += profileFor(dst).length;
        cur = (g.outOf.get(dst.id) ?? []).find((n) => n.kind === "dmx");
      }
      const port = o.type === "light-console" ? "ABCD"[i] ?? String(i + 1) : String(i + 1);
      dmxLines.push({ cable: c, source: o.id, port, devices, channels });
      if (devices.length > DMX_LINE_DEVICES)
        warnings.push({ level: "warn", text: `${o.name} line ${port}: ${devices.length} devices on one DMX line (max ${DMX_LINE_DEVICES}) – add a splitter`, ids: devices });
      if (channels > 512)
        warnings.push({ level: "error", text: `${o.name} line ${port}: ${channels} channels do not fit one universe (512)`, ids: devices });
    });
  }

  // ---- LED walls: not enough data lines / power feeds
  for (const o of objects) {
    if (!LED_SURFACES.has(o.type)) continue;
    const v = feeds(o.id, "video");
    if (v.have > 0 && v.have < v.need) warnings.push({ level: "warn", text: `${o.name}: ${v.have}/${v.need} data lines – part of the wall stays dark`, ids: [o.id] });
    const p = feeds(o.id, "power");
    if (p.have > 0 && p.have < p.need) warnings.push({ level: "warn", text: `${o.name}: ${p.have}/${p.need} power feeds for ${(wattsOf(o) / 1000).toFixed(1)} kW`, ids: [o.id] });
  }

  // ---- devices that are not working
  const LABEL: Record<CableKind, string> = { power: "power", dmx: "DMX", audio: "audio", video: "video signal", network: "network" };
  for (const [id, miss] of missing) {
    if (!miss.length) continue;
    warnings.push({ level: "warn", text: `${name(id)}: no ${miss.map((k) => LABEL[k]).join(", ")}`, ids: [id] });
  }

  return { graph: g, missing, fed, feeds, circuits, dmxLines, warnings };
}

// ------------------------------------------------------------------ connecting

/** Is `target` downstream of `start` on cables of `kind`? */
function reaches(g: Graph, start: string, target: string, kind: CableKind): boolean {
  const stack = [start];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (id === target) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const c of g.outOf.get(id) ?? []) if (c.kind === kind) stack.push(c.to);
  }
  return false;
}

export function freeOut(g: Graph, o: StageObject, kind: CableKind) {
  return (portsOf(o).out[kind] ?? 0) - count(g.outOf.get(o.id), kind);
}
export function freeIn(g: Graph, o: StageObject, kind: CableKind) {
  return (portsOf(o).in[kind] ?? 0) - count(g.into.get(o.id), kind);
}

/** Can a cable of `kind` run from `a` to `b`? Tries the reverse direction too. */
export function canConnect(
  objects: StageObject[],
  cables: Cable[],
  kind: CableKind,
  a: string,
  b: string,
): { ok: true; from: string; to: string } | { ok: false; reason: string } {
  if (a === b) return { ok: false, reason: "Pick a different device" };
  const g = buildGraph(objects, cables);
  const A = g.byId.get(a);
  const B = g.byId.get(b);
  if (!A || !B) return { ok: false, reason: "Device not found" };
  const label = KIND_INFO[kind].label;
  const tryDir = (f: StageObject, t: StageObject): string | null => {
    if (!portsOf(f).out[kind]) return `${f.name} has no ${label} output`;
    if (!portsOf(t).in[kind]) return `${t.name} has no ${label} input`;
    if (freeOut(g, f, kind) <= 0) return `All ${label} outputs of ${f.name} are in use`;
    if (freeIn(g, t, kind) <= 0) return `All ${label} inputs of ${t.name} are in use`;
    if (reaches(g, t.id, f.id, kind)) return "That would close a loop";
    return null;
  };
  const fwd = tryDir(A, B);
  if (!fwd) return { ok: true, from: a, to: b };
  const rev = tryDir(B, A);
  if (!rev) return { ok: true, from: b, to: a };
  return { ok: false, reason: fwd };
}

/** Devices that can take part in a cable of `kind`. */
export const usesKind = (o: StageObject, kind: CableKind) => !!(portsOf(o).in[kind] || portsOf(o).out[kind]);

// ------------------------------------------------------------------ lengths

const STOCK: Record<CableKind, number[]> = {
  power: [1, 3, 5, 10, 15, 20, 25, 30, 50],
  dmx: [1, 3, 5, 10, 15, 20, 30, 50],
  audio: [1, 3, 5, 10, 15, 20, 30, 50],
  video: [1, 3, 5, 10, 20, 30, 50, 75, 100],
  network: [1, 3, 5, 10, 20, 30, 50, 75, 100],
};

/** Connector height (m) of a device. */
const plugZ = (o: StageObject) => o.z + o.h * 0.5;

/** Route of a cable in world space [x, y(depth), z(height)]: along the truss, or down, across the floor, up. */
export function cableRoute(a: StageObject, b: StageObject): [number, number, number][] {
  const za = plugZ(a);
  const zb = plugZ(b);
  if (za > 2.5 && zb > 2.5 && Math.abs(za - zb) < 1.2 && Math.hypot(a.x - b.x, a.y - b.y) < 12) {
    return [
      [a.x, a.y, za + 0.15],
      [b.x, b.y, zb + 0.15],
    ];
  }
  const fa = Math.min(za, 0.02);
  const fb = Math.min(zb, 0.02);
  return [
    [a.x, a.y, za],
    [a.x, a.y, fa],
    [b.x, a.y, Math.min(fa, fb)],
    [b.x, b.y, fb],
    [b.x, b.y, zb],
  ];
}

/** Measured run (m) plus slack for dressing the cable. */
export function measuredLength(a: StageObject, b: StageObject): number {
  const r = cableRoute(a, b);
  let L = 0;
  for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1], r[i][2] - r[i - 1][2]);
  return L * 1.1 + 1;
}

/** Stock cable for a run: one length, or several joined when it is longer than the longest stock cable. */
export function stockLength(kind: CableKind, m: number): { length: number; pieces: number[] } {
  const s = STOCK[kind];
  const max = s[s.length - 1];
  const pieces: number[] = [];
  let left = m;
  while (left > max) {
    pieces.push(max);
    left -= max;
  }
  pieces.push(s.find((x) => x >= left) ?? max);
  return { length: pieces.reduce((a, b) => a + b, 0), pieces };
}

export function cableLength(c: Cable, byId: Map<string, StageObject>): { measured: number; length: number; pieces: number[] } {
  const a = byId.get(c.from);
  const b = byId.get(c.to);
  const measured = a && b ? measuredLength(a, b) : 0;
  if (c.length) return { measured, length: c.length, pieces: [c.length] };
  return { measured, ...stockLength(c.kind, measured) };
}

/** Bill of materials: stock pieces per kind and length. */
export function cableBom(objects: StageObject[], cables: Cable[]) {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const rows = new Map<string, { kind: CableKind; length: number; qty: number }>();
  const total: Partial<Record<CableKind, number>> = {};
  for (const c of cables) {
    if (!byId.has(c.from) || !byId.has(c.to)) continue;
    const { pieces } = cableLength(c, byId);
    for (const p of pieces) {
      const key = `${c.kind}:${p}`;
      const r = rows.get(key) ?? { kind: c.kind, length: p, qty: 0 };
      r.qty++;
      rows.set(key, r);
      total[c.kind] = (total[c.kind] ?? 0) + p;
    }
  }
  const order = CABLE_KINDS.map((k) => k.id);
  return {
    rows: [...rows.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.length - b.length),
    total,
  };
}

export function cablesCsv(objects: StageObject[], cables: Cable[]): string {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const lines = ["Kind,From,To,Measured (m),Cable (m),Pieces,Connector"];
  for (const c of cables) {
    const a = byId.get(c.from);
    const b = byId.get(c.to);
    if (!a || !b) continue;
    const L = cableLength(c, byId);
    lines.push(
      [KIND_INFO[c.kind].label, esc(a.name), esc(b.name), L.measured.toFixed(1), L.length, esc(L.pieces.join(" + ")), esc(KIND_INFO[c.kind].connector)].join(","),
    );
  }
  return lines.join("\n");
}

// ------------------------------------------------------------------ auto-wiring

interface Bounds {
  minX: number;
  maxX: number;
  back: number;
  front: number;
  deckTop: number;
}

function stageBounds(objects: StageObject[]): Bounds {
  const decks = objects.filter((o) => o.type === "stage");
  const src = decks.length ? decks : objects.filter((o) => !INFRA.has(o.type));
  if (!src.length) return { minX: -6, maxX: 6, back: -4, front: 4, deckTop: 0 };
  return {
    minX: Math.min(...src.map((o) => o.x - o.w / 2)),
    maxX: Math.max(...src.map((o) => o.x + o.w / 2)),
    back: Math.min(...src.map((o) => o.y - o.d / 2)),
    front: Math.max(...src.map((o) => o.y + o.d / 2)),
    deckTop: decks.length ? Math.max(...decks.map((o) => o.z + o.h)) : 0,
  };
}

const dist = (a: StageObject, b: StageObject) => Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(plugZ(a) - plugZ(b));

/** Longest hop (m) between two devices of one daisy chain. */
const CHAIN_HOP = 7;

/**
 * Greedy daisy-chaining: from the last device, continue to the nearest unwired device
 * that still fits the line; otherwise start a new line from a source.
 */
function chain(
  list: StageObject[],
  o: {
    canFollow: (tail: StageObject, next: StageObject, line: { devices: number; load: number }) => boolean;
    load: (d: StageObject) => number;
    start: (d: StageObject) => void;
    follow: (tail: StageObject, next: StageObject) => void;
    free: (tail: StageObject) => boolean;
  },
) {
  // rows first (truss by truss, height by height), left to right: lines follow the rows
  const row = (d: StageObject) => Math.round(d.y * 2) * 100 + Math.round(plugZ(d));
  const left = [...list].sort((a, b) => row(a) - row(b) || a.x - b.x);
  let tail: StageObject | null = null;
  const line = { devices: 0, load: 0 };
  while (left.length) {
    let pick = -1;
    if (tail && o.free(tail)) {
      let best = CHAIN_HOP;
      for (let i = 0; i < left.length; i++) {
        // staying on the same row is preferred: a jump to another truss costs triple
        const d = dist(tail, left[i]) + Math.abs(tail.y - left[i].y) * 2 + Math.abs(plugZ(tail) - plugZ(left[i])) * 2;
        if (d < best && o.canFollow(tail, left[i], line)) {
          best = d;
          pick = i;
        }
      }
    }
    if (pick >= 0) {
      const next = left.splice(pick, 1)[0];
      o.follow(tail!, next);
      tail = next;
      line.devices++;
      line.load += o.load(next);
    } else {
      const next = left.shift()!;
      o.start(next);
      tail = next;
      line.devices = 1;
      line.load = o.load(next);
    }
  }
}

export interface AutoWireResult {
  objects: StageObject[];
  cables: Cable[];
  added: number;
  placed: string[];
}

/**
 * Wires every device that is not yet fed, for the chosen kinds. Missing infrastructure
 * (distro, console, node, processor, media server, stagebox, amp rack) is placed where
 * a crew would put it: FOH desks in front, distros and processors backstage.
 */
export function autoWire(objectsIn: StageObject[], cablesIn: Cable[], kinds: CableKind[]): AutoWireResult {
  const objects = [...objectsIn];
  const cables = [...cablesIn];
  const placed: string[] = [];
  const before = cables.length;
  const b = stageBounds(objects);
  const fohY = b.front + Math.max(12, (b.maxX - b.minX) * 0.9);
  const want = new Set(kinds);

  const find = (t: ItemType) => objects.filter((o) => o.type === t);
  const add = (t: ItemType, x: number, y: number, onDeck = false) => {
    const o = createObject(t, x, y, 0);
    const n = objects.filter((x) => x.type === t).length;
    if (n) o.name = `${o.name} ${n + 1}`;
    if (onDeck) o.z = supportTop(x, y, objects, new Set());
    objects.push(o);
    placed.push(o.name);
    return o;
  };
  const link = (kind: CableKind, from: StageObject, to: StageObject) => {
    cables.push({ id: uid(), kind, from: from.id, to: to.id });
  };
  const graph = () => buildGraph(objects, cables);
  const fedNow = () => analyze(objects, cables).fed;

  /** Source with a free output (nearest), creating another one if all are full. */
  const sourceFor = (kind: CableKind, near: StageObject, pool: () => StageObject[], create: () => StageObject) => {
    const g = graph();
    const free = pool()
      .filter((s) => freeOut(g, s, kind) > 0)
      .sort((p, q) => dist(p, near) - dist(q, near));
    return free[0] ?? create();
  };

  const consoleAt = () => find("light-console")[0] ?? add("light-console", -1.6, fohY);
  const audioConsoleAt = () => find("audio-console")[0] ?? add("audio-console", 1.6, fohY);

  // ---------------- video: media server → processor → LED surfaces
  if (want.has("video")) {
    const walls = objects.filter((o) => LED_SURFACES.has(o.type)).sort((p, q) => p.x - q.x);
    if (walls.length) {
      const media = () => find("media-server")[0] ?? add("media-server", 1.6 + 1.6, fohY);
      const newProc = () => {
        const n = find("led-processor").length;
        return add("led-processor", b.maxX - 1 - n * 0.8, b.back - 1.5);
      };
      for (const w of walls) {
        let g = graph();
        let need = freeIn(g, w, "video");
        while (need > 0) {
          const proc = sourceFor("video", w, () => find("led-processor"), newProc);
          link("video", proc, w);
          need--;
          g = graph();
        }
      }
      // every processor needs a source
      for (const p of find("led-processor")) {
        const g = graph();
        if (count(g.into.get(p.id), "video") === 0) link("video", media(), p);
      }
    }
  }

  // ---------------- audio: stagebox (network to console) → active speakers / amp rack → passive speakers
  if (want.has("audio") || want.has("network")) {
    const speakers = objects.filter(
      (o) => o.type === "speaker" || o.type === "line-array" || o.type === "sub" || o.type === "monitor-wedge" || AUDIO_SOURCES.has(o.type),
    );
    if (speakers.length && want.has("audio")) {
      const box = () => find("stagebox")[0] ?? add("stagebox", b.minX + 1, b.back + 0.8, true);
      const amp = () => find("amp-rack")[0] ?? add("amp-rack", b.minX - 1.5, b.back + 1);
      const fed = fedNow();
      // mics, instruments and the DJ booth: every output line into the stagebox
      for (const o of speakers.filter((s) => AUDIO_SOURCES.has(s.type))) {
        const g = graph();
        const n = portsOf(o).out.audio ?? 0;
        if (count(g.outOf.get(o.id), "audio") === 0) {
          const sb = box();
          for (let i = 0; i < n; i++) link("audio", o, sb);
        }
      }
      // active boxes: one run per side and type, linked through
      const active = speakers.filter((s) => (s.type === "line-array" || s.type === "sub" || s.type === "monitor-wedge") && !fed(s.id, "audio") && count(graph().into.get(s.id), "audio") === 0);
      const groups = new Map<string, StageObject[]>();
      for (const s of active) {
        const key = `${s.type}:${s.x < 0 ? "L" : "R"}`;
        (groups.get(key) ?? groups.set(key, []).get(key)!).push(s);
      }
      for (const list of groups.values()) {
        list.sort((p, q) => Math.abs(p.x) - Math.abs(q.x));
        let prev: StageObject = sourceFor("audio", list[0], () => find("stagebox"), box);
        for (const s of list) {
          link("audio", prev, s);
          prev = s;
        }
      }
      // passive speakers: one amp channel each
      for (const s of speakers.filter((x) => x.type === "speaker" && count(graph().into.get(x.id), "audio") === 0)) {
        const a = sourceFor("audio", s, () => find("amp-rack"), amp);
        link("audio", a, s);
      }
      for (const a of find("amp-rack")) if (count(graph().into.get(a.id), "audio") === 0) link("audio", sourceFor("audio", a, () => find("stagebox"), box), a);
    }
    if (want.has("audio") || want.has("network")) {
      for (const sb of find("stagebox")) {
        const g = graph();
        const linked = count(g.into.get(sb.id), "network") + count(g.outOf.get(sb.id), "network") > 0;
        if (!linked) link("network", audioConsoleAt(), sb);
      }
    }
  }

  // ---------------- DMX: daisy chains following the nearest fixture, 4 console lines, then stage nodes with 8 more
  if (want.has("dmx") || want.has("network")) {
    const fixtures = objects
      .filter((o) => (LIGHTS.has(o.type) || SFX.has(o.type)) && count(graph().into.get(o.id), "dmx") === 0)
      .sort((p, q) => Math.round(q.z) - Math.round(p.z) || Math.round(p.y) - Math.round(q.y) || p.x - q.x);
    if (fixtures.length && want.has("dmx")) {
      const node = () => {
        const n = find("dmx-node").length;
        const o = add("dmx-node", b.minX + 0.6 + n * 1.2, b.back - 1.2);
        link("network", consoleAt(), o);
        return o;
      };
      const lineSource = (near: StageObject) =>
        sourceFor("dmx", near, () => [...find("light-console"), ...find("dmx-node")], () => (find("light-console").length ? node() : consoleAt()));
      chain(fixtures, {
        canFollow: (tail, f, line) => !!portsOf(tail).out.dmx && line.devices < DMX_LINE_DEVICES && line.load + profileFor(f).length <= 512,
        load: (f) => profileFor(f).length,
        start: (f) => link("dmx", lineSource(f), f),
        follow: (tail, f) => link("dmx", tail, f),
        free: (tail) => freeOut(graph(), tail, "dmx") > 0,
      });
    }
    for (const n of find("dmx-node")) {
      const g = graph();
      if (count(g.into.get(n.id), "network") === 0) link("network", consoleAt(), n);
    }
  }

  // ---------------- power: runs from the nearest distro, chained through THRU up to 16 A
  if (want.has("power")) {
    const consumers = objects
      .filter((o) => portsOf(o).in.power && freeIn(graph(), o, "power") > 0)
      .sort((p, q) => Math.round(q.z) - Math.round(p.z) || Math.round(p.y) - Math.round(q.y) || p.x - q.x);
    if (consumers.length) {
      const isFoh = (o: StageObject) => o.y > b.front + 4;
      // new distros go to the wing nearest the gear (stage left / right), or out front for FOH
      const newDistro = (near: StageObject) => {
        if (isFoh(near)) return add("power-distro", 0, fohY + 1.4);
        const left = near.x < (b.minX + b.maxX) / 2;
        const n = find("power-distro").filter((d) => !isFoh(d) && d.x < (b.minX + b.maxX) / 2 === left).length;
        return add("power-distro", left ? b.minX - 2 : b.maxX + 2, b.back + 0.4 + n * 1.1); // clear of the truss towers beside the deck
      };
      const distroFor = (c: StageObject) =>
        sourceFor("power", c, () => find("power-distro").filter((x) => isFoh(x) === isFoh(c)), () => newDistro(c));
      const share = (c: StageObject) => wattsOf(c) / Math.max(1, portsOf(c).in.power ?? 1);
      const single = consumers.filter((c) => (portsOf(c).in.power ?? 0) === 1 && freeIn(graph(), c, "power") === 1);
      // gear drawing several circuits gets one outlet per feed
      for (const c of consumers) {
        if (single.includes(c)) continue;
        for (let need = freeIn(graph(), c, "power"); need > 0; need--) link("power", distroFor(c), c);
      }
      chain(single, {
        canFollow: (tail, c, line) => !!portsOf(tail).out.power && isFoh(tail) === isFoh(c) && line.load + share(c) <= CIRCUIT_W,
        load: share,
        start: (c) => link("power", distroFor(c), c),
        follow: (tail, c) => link("power", tail, c),
        free: (tail) => freeOut(graph(), tail, "power") > 0,
      });
    }
  }

  return { objects, cables, added: cables.length - before, placed };
}

/** Removes cables whose ends no longer exist. */
export function pruneCables(objects: StageObject[], cables: Cable[]): Cable[] {
  const ids = new Set(objects.map((o) => o.id));
  const res = cables.filter((c) => ids.has(c.from) && ids.has(c.to));
  return res.length === cables.length ? cables : res;
}

// ------------------------------------------------------------------ plain-language info

/** What a cable kind does, for people who never patched a stage. Keys are English (see i18n). */
export const KIND_PURPOSE: Record<CableKind, string> = {
  power: "Power: brings 230 V electricity. Without it the device stays dark.",
  dmx: "DMX control: carries the lighting console's commands (dimmer, colour, movement).",
  audio: "Audio: carries the sound signal towards the sound desk and the speakers.",
  video: "Video: carries the picture to the LED screens.",
  network: "Network: links consoles, nodes and processors (Art-Net, Dante).",
};

const LIGHT_LIKE = new Set<ItemType>([...LIGHTS, ...SFX]);

/** Role of one cable between two devices, in one plain sentence (English key + params). */
export function cableRole(c: Cable, a: StageObject, b: StageObject): { text: string; p: Record<string, string> } {
  const p = { a: a.name, b: b.name };
  const chain = a.type === b.type || (LIGHT_LIKE.has(a.type) && LIGHT_LIKE.has(b.type)) || (LED_SURFACES.has(a.type) && LED_SURFACES.has(b.type));
  switch (c.kind) {
    case "power":
      if (a.type === "power-distro") return { text: "{a} powers {b} (and the devices chained after it).", p };
      if (chain) return { text: "Power link: {a} passes its power on to {b} (daisy-chain).", p };
      return { text: "{a} supplies power to {b}.", p };
    case "dmx":
      if (a.type === "light-console") return { text: "The console {a} sends its commands to {b}.", p };
      if (a.type === "dmx-node") return { text: "{a} hands the console's commands to {b}.", p };
      if (chain) return { text: "DMX link: {a} passes the commands on to {b} (daisy-chain).", p };
      return { text: "{a} controls {b}.", p };
    case "audio":
      if (b.type === "stagebox") return { text: "The sound of {a} goes into the stagebox {b}, then to the sound desk.", p };
      if (a.type === "stagebox" && b.type === "audio-console") return { text: "Multicore: every stage channel of {a} runs to the sound desk {b}.", p };
      if (b.type === "amp-rack") return { text: "{a} sends the mix to the amplifiers {b}.", p };
      if (a.type === "amp-rack") return { text: "{a} drives the speaker {b}.", p };
      return { text: "{a} sends sound to {b}.", p };
    case "video":
      if (b.type === "led-processor") return { text: "{a} plays the video content into the LED processor {b}.", p };
      if (a.type === "led-processor") return { text: "{a} feeds the picture of the LED screen {b}.", p };
      return { text: "{a} sends the picture to {b}.", p };
    case "network":
      return { text: "Network link between {a} and {b}.", p };
  }
}

/** Every cable of a device, grouped: what feeds it and what it feeds. */
export function connectionsOf(o: StageObject, objects: StageObject[], cables: Cable[]) {
  const byId = new Map(objects.map((x) => [x.id, x]));
  const into = cables.filter((c) => c.to === o.id && byId.has(c.from)).map((c) => ({ c, other: byId.get(c.from)! }));
  const out = cables.filter((c) => c.from === o.id && byId.has(c.to)).map((c) => ({ c, other: byId.get(c.to)! }));
  return { into, out, missing: requiredKinds(o).filter((k) => !into.some((x) => x.c.kind === k)) };
}
