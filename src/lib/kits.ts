import { createObject } from "./catalog";
import { supportTop, trussFrame } from "./placement";
import type { ItemType, StageObject } from "./types";

/**
 * Kits: ready-made assemblies placed in one go, structure and gear together
 * (a truss on its towers with a row of fixtures hanging from it, a flown LED wall, a PA hang…).
 * Everything stands on the deck / floor under the drop point; nothing floats.
 */
export interface Kit {
  id: string;
  label: string;
  hint: string;
  /** Store icon. */
  icon: ItemType;
  /** Size shown on the card (m). */
  size: string;
  build: (x: number, y: number, objects: StageObject[]) => StageObject[];
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** A row of `n` fixtures hanging from a truss of `len` m whose bottom is `h` m above the deck. */
function lightRow(type: ItemType, n: number, len: number, h: number, group: string) {
  return (x: number, y: number, objects: StageObject[]) => {
    const base = supportTop(x, y, objects, new Set());
    const frame = trussFrame(x - len / 2, x + len / 2, y, base + h, base);
    const step = (len - 1.2) / Math.max(1, n - 1);
    const lights = Array.from({ length: n }, (_, i) => {
      const lx = n === 1 ? x : x - (len - 1.2) / 2 + i * step;
      const o = createObject(type, r3(lx), r3(y), 0);
      o.z = r3(base + h - o.h);
      o.name = `${o.name} ${i + 1}`;
      if (o.light) o.light = { ...o.light, group, tilt: type === "moving-head" ? 0 : 35 };
      return o;
    });
    return [...frame, ...lights];
  };
}

export const KITS: Kit[] = [
  {
    id: "row-moving",
    label: "Light row · 6 moving heads",
    hint: "8 m truss on two towers, 6 moving heads hung",
    icon: "moving-head",
    size: "8 × 0.3 × 6.5 m",
    build: lightRow("moving-head", 6, 8, 6.5, "A"),
  },
  {
    id: "row-wash",
    label: "Light row · 6 washes",
    hint: "8 m truss on two towers, 6 LED washes hung",
    icon: "wash",
    size: "8 × 0.3 × 6 m",
    build: lightRow("wash", 6, 8, 6, "B"),
  },
  {
    id: "row-par",
    label: "Light row · 8 PARs",
    hint: "6 m truss on two towers, 8 LED PARs hung",
    icon: "par",
    size: "6 × 0.3 × 5 m",
    build: lightRow("par", 8, 6, 5, "C"),
  },
  {
    id: "row-spot",
    label: "Light row · 4 profile spots",
    hint: "6 m front truss with 4 profile spots",
    icon: "spot",
    size: "6 × 0.3 × 6 m",
    build: lightRow("spot", 4, 6, 6, "D"),
  },
  {
    id: "goalpost",
    label: "Truss goalpost",
    hint: "10 m truss on two towers, empty – hang your own gear",
    icon: "truss",
    size: "10 × 0.3 × 7 m",
    build: (x, y, objects) => {
      const base = supportTop(x, y, objects, new Set());
      return trussFrame(x - 5, x + 5, y, base + 7, base);
    },
  },
  {
    id: "ledwall-flown",
    label: "Flown LED wall",
    hint: "6 × 3.5 m LED wall hung from a truss on two towers",
    icon: "ledwall",
    size: "7 × 0.3 × 6 m",
    build: (x, y, objects) => {
      const base = supportTop(x, y, objects, new Set());
      const top = base + 6;
      const wall = createObject("ledwall", r3(x), r3(y), r3(top - 3.5));
      return [...trussFrame(x - 3.5, x + 3.5, y, top, base), wall];
    },
  },
  {
    id: "ledwall-ground",
    label: "Ground-stacked LED wall",
    hint: "6 × 3.5 m LED wall standing on the deck / floor",
    icon: "ledwall",
    size: "6 × 0.2 × 3.5 m",
    build: (x, y, objects) => [createObject("ledwall", r3(x), r3(y), r3(supportTop(x, y, objects, new Set())))],
  },
  {
    id: "pa-flown",
    label: "PA hang · left + right",
    hint: "Two line arrays flown from towers, subs stacked on the floor, 14 m apart",
    icon: "line-array",
    size: "16 × 1.2 × 8 m",
    build: (x, y) => {
      const out: StageObject[] = [];
      for (const side of [-1, 1]) {
        const px = x + side * 7;
        out.push(...trussFrame(px - 0.9, px + 0.9, y, 8, 0));
        const la = createObject("line-array", r3(px), r3(y), r3(8 - 2.8));
        la.name = side < 0 ? "PA left" : "PA right";
        const sub = createObject("sub", r3(px), r3(y + 1.2), 0);
        const sub2 = createObject("sub", r3(px), r3(y + 1.2), r3(sub.h));
        out.push(la, sub, sub2);
      }
      return out;
    },
  },
  {
    id: "stage-12x8",
    label: "Stage 12 × 8 m",
    hint: "Three 4 × 8 m decks, 1.2 m high, with a drum riser",
    icon: "stage",
    size: "12 × 8 × 1.2 m",
    build: (x, y) => {
      const decks = [-4, 0, 4].map((dx) => {
        const d = createObject("stage", r3(x + dx), r3(y), 0);
        d.d = 8;
        return d;
      });
      const riser = createObject("riser", r3(x), r3(y - 2.2), 1.2);
      riser.w = 3;
      riser.name = "Drum riser";
      return [...decks, riser];
    },
  },
  {
    id: "dj-stage",
    label: "DJ stage",
    hint: "8 × 4 m deck, DJ booth and two monitors on it",
    icon: "booth",
    size: "8 × 4 × 1.2 m",
    build: (x, y) => {
      const deck = createObject("stage", r3(x), r3(y), 0);
      deck.w = 8;
      const booth = createObject("booth", r3(x), r3(y - 0.5), 1.2);
      const mons = [-1.6, 1.6].map((dx) => {
        const m = createObject("speaker", r3(x + dx), r3(y - 0.5), 1.2);
        m.name = "Monitor";
        m.h = 0.6;
        return m;
      });
      return [deck, booth, ...mons];
    },
  },
];

export const KIT_BY_ID = Object.fromEntries(KITS.map((k) => [k.id, k])) as Record<string, Kit>;
