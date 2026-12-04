import * as THREE from "three";
import { GROUPS } from "@/lib/constants";
import { cueSequence, cueSequencePos, playCueAt, recallCue } from "@/lib/cues";
import { engine } from "@/lib/engine";
import { useStage } from "@/store/useStage";

/** A control on the desk: fader `i`, or a button with an action id. */
export type Control = { kind: "fader"; i: number } | { kind: "btn"; id: string };

const FADERS = 8; // groups A–F, haze, grand master
const FADER_X0 = -0.82;
const FADER_DX = 0.15;
const FADER_Z0 = 0.3; // fader at 0 (operator side)
const FADER_LEN = 0.35; // travel towards the stage
const CUE_KEYS = 10;
const DECK_TILT = 0.18; // rad, playback surface rises towards the stage
const SCREEN_W = 1.8;
const SCREEN_H = 0.38;

const faderGroup = (i: number) => GROUPS[i];

/** Value of fader i from the store. */
function faderValue(i: number): number {
  const s = useStage.getState();
  if (i < 6) return s.subs[faderGroup(i)] ?? 1;
  if (i === 6) return s.fx.haze;
  return s.fx.master;
}

function setFader(i: number, v: number) {
  const s = useStage.getState();
  if (i < 6) s.setSub(faderGroup(i), v);
  else if (i === 6) s.setFx({ haze: v });
  else s.setFx({ master: v });
}

/** Steps the GO order forward (or back). */
function step(dir: 1 | -1) {
  const s = useStage.getState();
  const seq = cueSequence(s.cues, s.cueList);
  if (!seq.length) return;
  const pos = cueSequencePos(seq, s.cuePos, s.activeCue);
  playCueAt(pos < 0 ? (dir > 0 ? 0 : seq.length - 1) : (pos + dir + seq.length) % seq.length);
}

/**
 * The lighting console at front of house: a playback desk with real, usable controls.
 * Faders drive the group submasters, haze and grand master; buttons flash groups, fire
 * cues, GO / BACK through the cue list, blackout, strobe, chase and tap tempo.
 * The screen shows the cue list, fader levels and the show state.
 */
export class FohConsole {
  group = new THREE.Group();
  /** Meshes that react to the pointer. */
  controls: THREE.Mesh[] = [];
  /** Playback surface: faders slide in its local z. */
  deck = new THREE.Group();
  private trash: { dispose(): void }[] = [];
  private knobs: THREE.Mesh[] = [];
  private leds = new Map<string, THREE.MeshBasicMaterial>();
  private screen: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; key: string };
  private held: string | null = null;
  private platform: THREE.Mesh;

  constructor() {
    const keep = <T extends { dispose(): void }>(x: T) => (this.trash.push(x), x);
    const std = (color: number, roughness = 0.6, metalness = 0.3) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) => {
      const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const dark = std(0x111115, 0.7, 0.2);
    const body = std(0x1f2027, 0.45, 0.5);
    const black = std(0x050506, 0.8, 0);

    // FOH riser (scaled to reach the floor in place())
    this.platform = box(1, 1, 1, std(0x18181c, 0.85, 0.1), 0, -0.1, 0.3, this.group);
    this.group.add(this.platform);

    // table + legs
    box(3.2, 0.06, 1.1, std(0x26262c, 0.6, 0.2), 0, 0.87, 0, this.group);
    for (const [x, z] of [
      [-1.5, -0.48],
      [1.5, -0.48],
      [-1.5, 0.48],
      [1.5, 0.48],
    ])
      box(0.06, 0.84, 0.06, std(0x55555e, 0.4, 0.7), x, 0.42, z, this.group);

    // console body: tilted playback deck
    this.deck.position.set(0, 0.98, 0.02);
    this.deck.rotation.x = DECK_TILT;
    this.group.add(this.deck);
    box(1.9, 0.1, 0.82, body, 0, -0.05, 0, this.deck);
    box(1.94, 0.02, 0.86, dark, 0, -0.1, 0, this.deck);

    // faders: slot, knob, flash button below, select button above
    const slotMat = black;
    const knobMat = std(0x8e8e96, 0.45, 0.4);
    for (let i = 0; i < FADERS; i++) {
      const x = FADER_X0 + i * FADER_DX;
      box(0.012, 0.004, FADER_LEN + 0.02, slotMat, x, 0.002, FADER_Z0 - FADER_LEN / 2, this.deck);
      const knob = box(0.05, 0.028, 0.035, i === 7 ? std(0xef4444, 0.4, 0.2) : knobMat, x, 0.016, FADER_Z0, this.deck);
      knob.userData.ctl = { kind: "fader", i } satisfies Control;
      // larger invisible grab area along the whole fader
      const grab = box(0.1, 0.03, FADER_LEN + 0.06, keep(new THREE.MeshBasicMaterial({ visible: false })), x, 0.015, FADER_Z0 - FADER_LEN / 2, this.deck);
      grab.userData.ctl = { kind: "fader", i } satisfies Control;
      this.knobs.push(knob);
      this.controls.push(grab, knob);
      const below = i < 6 ? `flash:${i}` : i === 7 ? "bo" : null;
      if (below) this.button(below, x, FADER_Z0 + 0.06, 0.06, 0.04, i === 7 ? 0x7f1d1d : 0x3f3f46, keep, box);
      if (i < 6) this.button(`sel:${i}`, x, FADER_Z0 - FADER_LEN - 0.07, 0.06, 0.035, 0x27272a, keep, box);
    }

    // cue keys (2 × 5), GO / BACK / B.O., strobe / chase / tap
    for (let k = 0; k < CUE_KEYS; k++) this.button(`cue:${k}`, 0.38 + (k % 5) * 0.1, -0.2 + Math.floor(k / 5) * 0.1, 0.075, 0.07, 0x27272a, keep, box);
    this.button("bo", 0.42, 0.12, 0.1, 0.08, 0x7f1d1d, keep, box);
    this.button("back", 0.6, 0.12, 0.12, 0.08, 0x3f3f46, keep, box);
    this.button("go", 0.79, 0.15, 0.16, 0.14, 0x14532d, keep, box);
    this.button("strobe", 0.42, 0.26, 0.1, 0.07, 0x3f3f46, keep, box);
    this.button("chase", 0.6, 0.26, 0.12, 0.07, 0x3f3f46, keep, box);
    this.button("tap", 0.79, 0.29, 0.16, 0.06, 0x3f3f46, keep, box);

    // screen bridge behind the playback deck
    const bridge = new THREE.Group();
    bridge.position.set(0, 1.24, -0.42);
    bridge.rotation.x = -0.28;
    this.group.add(bridge);
    box(SCREEN_W + 0.08, SCREEN_H + 0.08, 0.06, body, 0, 0, -0.035, bridge);
    const cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = Math.round((1024 * SCREEN_H) / SCREEN_W);
    const tex = keep(new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const scr = new THREE.Mesh(keep(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H)), keep(new THREE.MeshBasicMaterial({ map: tex, color: 0xbdbdbd, toneMapped: false })));
    scr.position.z = 0.001;
    bridge.add(scr);
    this.screen = { ctx: cv.getContext("2d")!, tex, key: "" };
    // desk lamp strip
    box(SCREEN_W, 0.012, 0.02, keep(new THREE.MeshBasicMaterial({ color: 0xffc27a })), 0, -SCREEN_H / 2 - 0.05, 0.03, bridge);

    // a laptop and the audio desk next to the lighting console
    const lap = new THREE.Group();
    lap.position.set(-1.3, 0.9, 0.05);
    lap.rotation.y = 0.35;
    this.group.add(lap);
    box(0.34, 0.015, 0.24, std(0x9ca3af, 0.4, 0.8), 0, 0.008, 0, lap);
    const lid = box(0.34, 0.24, 0.01, std(0x9ca3af, 0.4, 0.8), 0, 0.12, -0.12, lap);
    lid.rotation.x = -0.2;
    box(0.31, 0.2, 0.002, keep(new THREE.MeshBasicMaterial({ color: 0x1e3a8a })), 0, 0, 0.006, lid);
    const audio = new THREE.Group();
    audio.position.set(1.35, 0.92, 0.05);
    audio.rotation.x = 0.12;
    this.group.add(audio);
    box(0.5, 0.06, 0.7, body, 0, 0, 0, audio);
    const knobGeo = keep(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8));
    const knobs = new THREE.InstancedMesh(knobGeo, std(0xb4b4bc, 0.4, 0.5), 48);
    keep(knobs);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 48; i++) knobs.setMatrixAt(i, m4.makeTranslation(-0.21 + (i % 8) * 0.06, 0.04, -0.3 + Math.floor(i / 8) * 0.06));
    audio.add(knobs);
  }

  private button(
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    color: number,
    keep: <T extends { dispose(): void }>(x: T) => T,
    box: (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) => THREE.Mesh,
  ) {
    let mat = this.leds.get(id);
    if (!mat) {
      mat = keep(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
      mat.userData.base = color;
      this.leds.set(id, mat);
    }
    const m = box(w, 0.014, d, mat, x, 0.007, z, this.deck);
    m.userData.ctl = { kind: "btn", id } satisfies Control;
    this.controls.push(m);
  }

  /** Places the desk on its riser at the FOH spot (floor height y), facing the stage (-z). */
  place(x: number, y: number, z: number) {
    // a real FOH riser: high enough to see over the crowd
    const h = y + 0.75;
    this.group.position.set(x, h, z);
    this.platform.scale.set(5.2, h, 4.4);
    this.platform.position.set(0, -h / 2, 0.6);
  }

  /** Position of the operator's eyes (world), standing behind the desk. */
  eye(out: THREE.Vector3) {
    return out.set(0, 1.7, 1.75).applyMatrix4(this.group.matrixWorld);
  }

  // ---------------------------------------------------------------- input

  /** Fader value under a pointer ray (null when the ray misses the deck plane). */
  faderAt(ray: THREE.Ray): number | null {
    this.deck.updateWorldMatrix(true, false);
    const n = new THREE.Vector3(0, 1, 0).transformDirection(this.deck.matrixWorld);
    const p0 = new THREE.Vector3().setFromMatrixPosition(this.deck.matrixWorld);
    const hit = ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, p0), new THREE.Vector3());
    if (!hit) return null;
    const local = this.deck.worldToLocal(hit);
    return THREE.MathUtils.clamp((FADER_Z0 - local.z) / FADER_LEN, 0, 1);
  }

  setFader = setFader;

  press(id: string) {
    const s = useStage.getState();
    const [name, arg] = id.split(":");
    const n = Number(arg);
    switch (name) {
      case "flash":
        s.setFlash(faderGroup(n), true);
        this.held = id;
        break;
      case "sel":
        s.selectGroup(faderGroup(n));
        break;
      case "cue": {
        const cue = s.cues[n];
        if (cue) recallCue(cue);
        break;
      }
      case "go":
        step(1);
        break;
      case "back":
        step(-1);
        break;
      case "bo":
        s.setFx({ blackout: !s.fx.blackout });
        break;
      case "strobe":
        s.setFx({ strobe: !s.fx.strobe });
        break;
      case "chase":
        s.setFx({ chase: !s.fx.chase });
        break;
      case "tap":
        engine.tap();
        break;
    }
  }

  release() {
    if (!this.held) return;
    const n = Number(this.held.split(":")[1]);
    useStage.getState().setFlash(faderGroup(n), false);
    this.held = null;
  }

  // ---------------------------------------------------------------- feedback

  /** Moves the fader knobs, lights the buttons and redraws the screen when something changed. */
  update() {
    const s = useStage.getState();
    for (let i = 0; i < FADERS; i++) this.knobs[i].position.z = FADER_Z0 - faderValue(i) * FADER_LEN;

    const lit = (id: string, on: boolean, color?: number) => {
      const m = this.leds.get(id);
      if (!m) return;
      const base = (m.userData.base as number) ?? 0x3f3f46;
      m.color.setHex(on ? (color ?? 0xffffff) : base);
    };
    for (let i = 0; i < 6; i++) lit(`flash:${i}`, s.flash.includes(faderGroup(i)), 0xfacc15);
    for (let k = 0; k < CUE_KEYS; k++) {
      const cue = s.cues[k];
      const m = this.leds.get(`cue:${k}`);
      if (!m) continue;
      if (!cue) m.color.setHex(0x18181b);
      else {
        m.color.set(cue.color);
        if (cue.id !== s.activeCue) m.color.multiplyScalar(0.22);
      }
    }
    lit("bo", s.fx.blackout, 0xff2020);
    lit("strobe", s.fx.strobe, 0xffffff);
    lit("chase", s.fx.chase, 0x22d3ee);
    const beat = engine.clock.beat - Math.floor(engine.clock.beat);
    lit("tap", beat < 0.12, 0xfacc15);
    lit("go", true, beat < 0.5 ? 0x22c55e : 0x16a34a);

    const seq = cueSequence(s.cues, s.cueList);
    const pos = cueSequencePos(seq, s.cuePos, s.activeCue);
    const key = [s.activeCue, pos, seq.length, s.bpm, s.fx.master, s.fx.haze, s.fx.blackout, s.fx.strobe, s.fx.chase, s.flash.join(), JSON.stringify(s.subs), s.cues.length].join("|");
    if (key !== this.screen.key) {
      this.screen.key = key;
      this.drawScreen(seq.map((c) => ({ name: c.name, color: c.color, id: c.id })), pos);
    }
  }

  private drawScreen(seq: { name: string; color: string; id: string }[], pos: number) {
    const s = useStage.getState();
    const g = this.screen.ctx;
    const W = g.canvas.width;
    const H = g.canvas.height;
    const xOf = (x: number) => ((x + SCREEN_W / 2) / SCREEN_W) * W;
    g.fillStyle = "#06080c";
    g.fillRect(0, 0, W, H);
    g.font = "600 13px ui-monospace, Menlo, monospace";
    g.textBaseline = "middle";

    // cue list (left)
    g.fillStyle = "#f2b13d";
    g.fillText("CUE LIST", 14, 16);
    const rows = 7;
    const first = Math.max(0, Math.min(seq.length - rows, pos - 2));
    for (let r = 0; r < rows; r++) {
      const i = first + r;
      const c = seq[i];
      if (!c) break;
      const y = 36 + r * 18;
      if (i === pos) {
        g.fillStyle = "#1f2937";
        g.fillRect(8, y - 9, 330, 18);
      }
      g.fillStyle = c.color;
      g.fillRect(14, y - 5, 10, 10);
      g.fillStyle = i === pos ? "#ffffff" : "#9ca3af";
      g.fillText(`${String(i + 1).padStart(2, " ")}  ${c.name}`.slice(0, 36), 32, y);
      if (i === pos + 1) {
        g.fillStyle = "#22c55e";
        g.fillText("NEXT", 296, y);
      }
    }
    if (!seq.length) {
      g.fillStyle = "#6b7280";
      g.fillText("No cues yet", 14, 40);
    }

    // status (middle)
    const sx = 360;
    g.fillStyle = "#f2b13d";
    g.fillText("SHOW", sx, 16);
    const flags: [string, boolean, string][] = [
      ["B.O.", s.fx.blackout, "#ef4444"],
      ["STROBE", s.fx.strobe, "#ffffff"],
      ["CHASE", s.fx.chase, "#22d3ee"],
    ];
    g.fillStyle = "#e5e7eb";
    g.fillText(`BPM ${s.bpm}`, sx, 40);
    g.fillText(`GM  ${Math.round(s.fx.master * 100)}%`, sx, 58);
    flags.forEach(([label, on, col], i) => {
      g.fillStyle = on ? col : "#374151";
      g.fillText(label, sx + i * 72, 82);
    });

    // cue key labels (right), laid out over the 2 × 5 cue buttons
    g.fillStyle = "#f2b13d";
    g.fillText("CUE KEYS", xOf(0.34), 16);
    g.font = "500 11px ui-monospace, Menlo, monospace";
    for (let k = 0; k < CUE_KEYS; k++) {
      const c = s.cues[k];
      if (!c) continue;
      const x = xOf(0.34 + (k % 5) * 0.1);
      const y = 40 + Math.floor(k / 5) * 26;
      g.fillStyle = c.id === s.activeCue ? c.color : "#9ca3af";
      g.fillText(c.name.slice(0, 7), x, y);
    }

    // fader strip labels + level bars (bottom), aligned with the physical faders
    const labels = [...GROUPS.slice(0, 6), "HAZE", "GM"];
    g.font = "600 12px ui-monospace, Menlo, monospace";
    for (let i = 0; i < FADERS; i++) {
      const x = xOf(FADER_X0 + i * FADER_DX) - 26;
      const v = faderValue(i);
      const flash = i < 6 && s.flash.includes(GROUPS[i]);
      g.fillStyle = "#111827";
      g.fillRect(x, H - 52, 52, 44);
      g.fillStyle = flash ? "#facc15" : i === 7 ? "#ef4444" : "#3b82f6";
      g.fillRect(x, H - 8 - 44 * v, 52, 44 * v);
      g.fillStyle = "#ffffff";
      g.fillText(labels[i], x + 4, H - 60);
      g.fillText(`${Math.round(v * 100)}`, x + 4, H - 20);
    }
    this.screen.tex.needsUpdate = true;
  }

  dispose() {
    this.group.clear();
    for (const t of this.trash) t.dispose();
    this.trash = [];
  }
}
