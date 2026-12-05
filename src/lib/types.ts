/** "plan": schematic top view for cabling (power, DMX, audio, video, network). */
export type ViewMode = "front" | "top" | "3d" | "plan";
/** Venue built around the rig in the 3D view. */
export type SceneKind = "studio" | "festival" | "arena" | "club" | "theatre";
/** "auto" follows the preset the project came from. */
export type SceneSetting = SceneKind | "auto";
/** 3D camera: free orbit, or a fixed eye point you can look around from. */
export type CamSpot = "orbit" | "stage" | "crowd";
export type View2D = "front" | "top";

export type LightKind = "moving" | "spot" | "wash" | "par" | "bar";
export type SfxKind = "confetti" | "co2" | "fog" | "spark" | "flame" | "waterfall" | "streamer" | "bubble" | "snow" | "pyro";

export type ItemType =
  | "stage"
  | "riser"
  | "booth"
  | "truss"
  | "truss-tower"
  | "roof"
  | "stairs"
  | "barrier"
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
  | "flame"
  | "waterfall"
  | "streamer"
  | "bubble"
  | "snow"
  | "pyro"
  | "led-arch"
  | "led-pillar"
  | "led-ring"
  | "laser"
  | "deco-tower"
  | "deco-pyramid"
  | "deco-tree"
  | "power-distro"
  | "light-console"
  | "dmx-node"
  | "stagebox"
  | "audio-console"
  | "amp-rack"
  | "media-server"
  | "led-processor"
  | "mic"
  | "drum-kit"
  | "guitar-amp"
  | "bass-amp"
  | "keyboard"
  | "monitor-wedge"
  | "person-singer"
  | "person-guitar"
  | "person-bass"
  | "person-drums"
  | "person-keys"
  | "person-dj"
  | "person-dancer";

/** Signal or power a cable carries. */
export type CableKind = "power" | "dmx" | "audio" | "video" | "network";

/**
 * A cable from an upstream device (source output) to a downstream device (input).
 * Fixtures pass power and DMX on through their THRU port, so chains are cables
 * from one fixture to the next.
 */
export interface Cable {
  id: string;
  kind: CableKind;
  from: string;
  to: string;
  /** Fixed length (m); missing: measured from the layout and rounded to stock lengths. */
  length?: number;
}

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
  /** Effect layers of this fixture; each one replaces the global effect for its attribute. */
  layers?: LightLayers;
}

/** Attribute a fixture effect layer drives. */
export type LayerSlot = "move" | "dim" | "color";

export interface MoveLayer {
  effect: Exclude<Movement, "none">;
  /** Rate relative to the tempo (¼…4). */
  speed: number;
  /** Amplitude scale (1 = default size). */
  size: number;
}
export interface DimLayer {
  effect: Exclude<DimmerFx, "none"> | "chase";
  speed: number;
}
export interface ColorLayer {
  effect: Exclude<ColorFx, "none"> | "rainbow";
  speed: number;
  colorA?: string;
  colorB?: string;
}
export interface LightLayers {
  move?: MoveLayer;
  dim?: DimLayer;
  color?: ColorLayer;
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
  /** Locked objects cannot be moved, rotated, resized or deleted. */
  locked?: boolean;
  /** Cue playback skips this fixture or LED while it is locked. */
  cueLocked?: boolean;
  light?: LightProps;
  led?: LedProps;
  sfx?: SfxProps;
  dmx?: DmxPatch;
  /** Truss flown on chain hoists: chain length (m) from the truss top up to its hang point. */
  hoist?: number;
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
  /** Effect layer fader (0…1): how strongly the global effects act on the base look. */
  fxSize?: number;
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
  /** Optional time to hold this look before the operator advances. */
  hold?: number; // s; 0 means no target time
  color: string;
  /** Light states by object id. */
  lights: Record<string, LightProps>;
  /** LED wall states. */
  leds: Record<string, LedProps>;
  /** Effect settings (when enabled). */
  fx: Effects | null;
  /** Effect machines to fire. */
  fire: string[];
  /** Mood group in the cue library (Intro, Groove, Peak, Calm, Scene, Finale). */
  tag?: string;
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
  /** Music style the cues were made for (see GENRES). */
  genre?: string;
  /** 3D venue around the rig (default: auto). */
  scene?: SceneSetting;
  /** Cable plan (power, DMX, audio, video, network). */
  cables?: Cable[];
}
