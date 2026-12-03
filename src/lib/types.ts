export type ViewMode = "front" | "top" | "3d";
export type View2D = "front" | "top";

export type LightKind = "moving" | "spot" | "wash" | "par" | "bar";
export type SfxKind = "confetti" | "co2" | "fog" | "spark" | "flame";

export type ItemType =
  | "stage"
  | "riser"
  | "booth"
  | "truss"
  | "truss-tower"
  | "speaker"
  | "line-array"
  | "sub"
  | "ledwall"
  | "moving-head"
  | "spot"
  | "wash"
  | "par"
  | "ledbar"
  | "confetti"
  | "co2"
  | "fog"
  | "spark"
  | "flame";

export type LedMode =
  | "off"
  | "solid"
  | "rainbow"
  | "pulse"
  | "checker"
  | "wave"
  | "plasma"
  | "tunnel"
  | "scan"
  | "bars"
  | "beat"
  | "stars";

export interface LightProps {
  kind: LightKind;
  on: boolean;
  color: string; // #rrggbb
  intensity: number; // 0..1
  /** Sideways angle (deg) – beam lean in front view. 0 = straight down, + = to the right. */
  pan: number;
  /** Forward lean (deg) towards the audience. */
  tilt: number;
  /** Beam width (deg). */
  beam: number;
  /** Group label (A, B, C, ...). */
  group: string;
  /** Per-fixture strobe (Hz), 0 = off. */
  strobe?: number;
}

export interface LedProps {
  mode: LedMode;
  color: string;
  brightness: number; // 0..1
}

export interface SfxProps {
  kind: SfxKind;
  /** Continuous operation (fog machine only), otherwise fired on demand. */
  on: boolean;
  color: string; // "multi" or #rrggbb for confetti
  /** Length of a single shot (s). */
  duration: number;
  /** Power 0..1 (height / amount). */
  power: number;
  /** Launch angle from vertical (deg), + = to the right. */
  angle: number;
  group: string;
}

export interface DmxPatch {
  address: number; // 1..512
}

export interface StageObject {
  id: string;
  type: ItemType;
  name: string;
  /** Lateral center (m). */
  x: number;
  /** Depth center (m). Smaller = further back, larger = towards the audience. */
  y: number;
  /** Height of the bottom edge above the floor (m). */
  z: number;
  w: number; // width (m)
  d: number; // depth (m)
  h: number; // height (m)
  /** Rotation in front view (deg). */
  rot: number;
  /** Rotation in top view (deg). */
  yaw: number;
  color: string;
  light?: LightProps;
  led?: LedProps;
  sfx?: SfxProps;
  dmx?: DmxPatch;
}

export type Movement =
  | "none"
  | "sweep"
  | "circle"
  | "fan"
  | "ballyhoo"
  | "wave"
  | "figure8"
  | "cross"
  | "random"
  | "nod"
  | "spiral"
  | "snap"
  | "converge"
  | "pendulum";
export type DimmerFx =
  | "none"
  | "pulse"
  | "wave"
  | "sparkle"
  | "oddeven"
  | "lightning"
  | "breathe"
  | "beat"
  | "ramp"
  | "heartbeat"
  | "random"
  | "pingpong"
  | "halves"
  | "stack";
export type ColorFx =
  | "none"
  | "colorchase"
  | "twotone"
  | "fire"
  | "ocean"
  | "gradient"
  | "beatcolor"
  | "sunset"
  | "ice"
  | "neon"
  | "aurora";

export interface Effects {
  master: number;
  blackout: boolean;
  haze: number;
  strobe: boolean;
  strobeRate: number;
  rainbow: boolean;
  chase: boolean;
  movement: Movement;
  dimmerFx?: DimmerFx;
  colorFx?: ColorFx;
  colorA?: string;
  colorB?: string;
  /** Effect rate relative to the tempo; snapped to musical values (¼, ½, 1, 2, 4). */
  speed: number;
  target: string; // "all" or a group label
  audio: boolean;
}

/** A scene stored on a key. */
export interface Cue {
  id: string;
  name: string;
  /** KeyboardEvent.code, e.g. "Digit1", "KeyQ". */
  key: string | null;
  fade: number; // s
  color: string;
  /** Light states by object id. */
  lights: Record<string, LightProps>;
  /** LED wall states. */
  leds: Record<string, LedProps>;
  /** Effect settings (when enabled). */
  fx: Effects | null;
  /** Effect machines to fire. */
  fire: string[];
}

export interface Camera {
  x: number; // m (view coordinates)
  y: number;
  zoom: number; // px / cm
}

export interface ProjectFile {
  app: "stage-builder";
  version: 1 | 2;
  name: string;
  objects: StageObject[];
  fx: Effects;
  cues?: Cue[];
  /** GO order of the cue list as cue ids; one cue may appear several times. Missing: cue order. */
  cueList?: string[];
  bpm?: number;
  /** Built-in preset this project was loaded from (lets the user save edits back to it). */
  presetId?: string;
}
