import { hexToNum, type LiveLight, numToHex } from "./fx";
import type { LedMode, StageObject } from "./types";

export const LED_MODE_ORDER: LedMode[] = ["off", "solid", "rainbow", "pulse", "checker", "wave", "plasma", "tunnel", "scan", "bars", "beat", "stars"];
/** DMX value range per LED mode on the mode channel. */
const LED_STEP = Math.floor(256 / LED_MODE_ORDER.length);

/** Channel profile per object type. */
export function profileFor(o: StageObject): string[] {
  if (o.light) {
    switch (o.light.kind) {
      case "moving":
      case "spot":
      case "wash":
        return ["Dimmer", "Strobe", "Red", "Green", "Blue", "Pan", "Tilt", "Zoom"];
      case "par":
      case "bar":
        return ["Dimmer", "Red", "Green", "Blue", "Strobe"];
    }
  }
  if (o.led) return ["Dimmer", "Red", "Green", "Blue", "Mode"];
  if (o.sfx) return ["Fire"];
  return [];
}

export const footprint = (o: StageObject) => profileFor(o).length;

/** Automatic addressing from 1, ordered by group and position. */
export function autoPatch(objects: StageObject[], start = 1): StageObject[] {
  const rank = (o: StageObject) => (o.light ? 0 : o.led ? 1 : 2);
  const order = objects
    .filter((o) => footprint(o) > 0)
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.light?.group ?? a.sfx?.group ?? "").localeCompare(b.light?.group ?? b.sfx?.group ?? "") ||
        a.type.localeCompare(b.type) ||
        a.x - b.x,
    );
  const addr = new Map<string, number>();
  let next = start;
  for (const o of order) {
    const fp = footprint(o);
    if (next + fp - 1 > 512) break;
    addr.set(o.id, next);
    next += fp;
  }
  return objects.map((o) => (addr.has(o.id) ? { ...o, dmx: { address: addr.get(o.id)! } } : o.dmx ? { ...o, dmx: undefined } : o));
}

/** Finds overlapping addresses. */
export function patchConflicts(objects: StageObject[]): Set<string> {
  const owner = new Array<string | null>(513).fill(null);
  const bad = new Set<string>();
  for (const o of objects) {
    if (!o.dmx) continue;
    const fp = footprint(o);
    for (let c = o.dmx.address; c < o.dmx.address + fp; c++) {
      if (c > 512) {
        bad.add(o.id);
        continue;
      }
      if (owner[c] && owner[c] !== o.id) {
        bad.add(o.id);
        bad.add(owner[c]!);
      }
      owner[c] = o.id;
    }
  }
  return bad;
}

const b = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/** App state → DMX universe (output). */
export function encodeUniverse(
  objects: StageObject[],
  live: Map<string, LiveLight>,
  sfxActive: (o: StageObject) => boolean,
  out: Uint8Array,
) {
  out.fill(0);
  for (const o of objects) {
    if (!o.dmx) continue;
    const a = o.dmx.address - 1;
    const set = (i: number, v: number) => {
      if (a + i < 512) out[a + i] = b(v);
    };
    if (o.light) {
      const L = live.get(o.id);
      if (!L) continue;
      const [r, g, bl] = rgb(L.color);
      const dim = L.on ? L.intensity * 255 : 0;
      if (profileFor(o).length === 8) {
        set(0, dim);
        set(1, 0);
        set(2, r);
        set(3, g);
        set(4, bl);
        set(5, ((L.pan + 180) / 360) * 255);
        set(6, ((L.tilt + 90) / 180) * 255);
        set(7, ((L.beam - 2) / 58) * 255);
      } else {
        set(0, dim);
        set(1, r);
        set(2, g);
        set(3, bl);
        set(4, 0);
      }
    } else if (o.led) {
      const [r, g, bl] = rgb(hexToNum(o.led.color));
      set(0, o.led.brightness * 255);
      set(1, r);
      set(2, g);
      set(3, bl);
      set(4, Math.max(0, LED_MODE_ORDER.indexOf(o.led.mode)) * LED_STEP + (LED_STEP >> 1));
    } else if (o.sfx) {
      set(0, sfxActive(o) ? 255 : 0);
    }
  }
}

const strobeHz = (v: number) => (v < 11 ? 0 : 1 + ((v - 11) / 244) * 24);

/**
 * DMX universe → objects (input). Returns a new object list and
 * reports the SFX devices that received a rising edge.
 */
export function decodeUniverse(
  objects: StageObject[],
  uni: Uint8Array,
  prev: Uint8Array,
): { objects: StageObject[]; fire: StageObject[] } {
  const fire: StageObject[] = [];
  const res = objects.map((o) => {
    if (!o.dmx) return o;
    const a = o.dmx.address - 1;
    const g = (i: number) => (a + i < 512 ? uni[a + i] : 0);
    if (o.light) {
      const L = { ...o.light };
      if (profileFor(o).length === 8) {
        L.intensity = g(0) / 255;
        L.strobe = strobeHz(g(1));
        L.color = numToHex((g(2) << 16) | (g(3) << 8) | g(4));
        L.pan = (g(5) / 255) * 360 - 180;
        L.tilt = (g(6) / 255) * 180 - 90;
        L.beam = 2 + (g(7) / 255) * 58;
      } else {
        L.intensity = g(0) / 255;
        L.color = numToHex((g(1) << 16) | (g(2) << 8) | g(3));
        L.strobe = strobeHz(g(4));
      }
      L.on = L.intensity > 0;
      return { ...o, light: L };
    }
    if (o.led) {
      return {
        ...o,
        led: {
          brightness: g(0) / 255,
          color: numToHex((g(1) << 16) | (g(2) << 8) | g(3)),
          mode: LED_MODE_ORDER[Math.min(LED_MODE_ORDER.length - 1, Math.floor(g(4) / LED_STEP))],
        },
      };
    }
    if (o.sfx) {
      const v = g(0);
      const pv = a < 512 ? prev[a] : 0;
      if (o.sfx.kind === "fog") return { ...o, sfx: { ...o.sfx, on: v > 127 } };
      if (v > 127 && pv <= 127) fire.push(o);
    }
    return o;
  });
  return { objects: res, fire };
}

// ---------------------------------------------------------------- Web Serial (Enttec DMX USB Pro)

interface SerialPortLike {
  open(o: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

export const serialSupported = () => typeof navigator !== "undefined" && "serial" in navigator;

/** Enttec DMX USB Pro (and compatibles) via the Web Serial API. */
export class EnttecPro {
  private port: SerialPortLike | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private busy = false;
  private buf: number[] = [];
  connected = false;
  onFrame: ((data: Uint8Array) => void) | null = null;
  onStatus: ((connected: boolean, msg?: string) => void) | null = null;

  async connect() {
    const serial = (navigator as unknown as { serial: { requestPort(): Promise<SerialPortLike> } }).serial;
    const port = await serial.requestPort();
    await port.open({ baudRate: 250000 });
    this.port = port;
    this.writer = port.writable!.getWriter();
    this.connected = true;
    this.onStatus?.(true);
    void this.readLoop();
  }

  async disconnect() {
    this.connected = false;
    try {
      await this.reader?.cancel();
      this.reader?.releaseLock();
      this.writer?.releaseLock();
      await this.port?.close();
    } catch {
      /* already closed */
    }
    this.port = null;
    this.writer = null;
    this.reader = null;
    this.onStatus?.(false);
  }

  private packet(label: number, data: Uint8Array) {
    const p = new Uint8Array(data.length + 5);
    p[0] = 0x7e;
    p[1] = label;
    p[2] = data.length & 0xff;
    p[3] = data.length >> 8;
    p.set(data, 4);
    p[p.length - 1] = 0xe7;
    return p;
  }

  /** Label 6: DMX output (start code + 512 channels). */
  send(universe: Uint8Array) {
    if (!this.writer || this.busy) return;
    const data = new Uint8Array(513);
    data.set(universe.subarray(0, 512), 1);
    this.busy = true;
    this.writer
      .write(this.packet(6, data))
      .catch((e) => this.fail(e))
      .finally(() => (this.busy = false));
  }

  /** Label 8: enable DMX receive (0 = every frame). */
  enableReceive() {
    if (!this.writer) return;
    this.writer.write(this.packet(8, new Uint8Array([0]))).catch((e) => this.fail(e));
  }

  private fail(e: unknown) {
    this.onStatus?.(false, e instanceof Error ? e.message : String(e));
    void this.disconnect();
  }

  private async readLoop() {
    if (!this.port?.readable) return;
    this.reader = this.port.readable.getReader();
    try {
      while (this.connected) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) this.parse(value);
      }
    } catch (e) {
      if (this.connected) this.fail(e);
    }
  }

  private parse(chunk: Uint8Array) {
    for (const v of chunk) this.buf.push(v);
    while (this.buf.length >= 5) {
      const s = this.buf.indexOf(0x7e);
      if (s < 0) {
        this.buf = [];
        return;
      }
      if (s > 0) this.buf.splice(0, s);
      if (this.buf.length < 4) return;
      const label = this.buf[1];
      const len = this.buf[2] | (this.buf[3] << 8);
      if (len > 600) {
        this.buf.shift();
        continue;
      }
      if (this.buf.length < len + 5) return;
      const data = this.buf.slice(4, 4 + len);
      const end = this.buf[4 + len];
      this.buf.splice(0, len + 5);
      if (end !== 0xe7) continue;
      // Label 5: [status, startcode, ch1..]
      if (label === 5 && data.length > 2 && data[0] === 0 && data[1] === 0) {
        this.onFrame?.(Uint8Array.from(data.slice(2, 514)));
      }
    }
  }
}
