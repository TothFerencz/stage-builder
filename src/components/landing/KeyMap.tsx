import { CUE_KEYS } from "@/lib/presets/builder";

/**
 * The studio's keyboard, drawn as a keyboard: cue keys lit in the colors they play,
 * live controls in tungsten, editing keys plain. Mirrors useShortcuts and CUE_KEYS.
 */

type Role = "cue" | "live" | "edit";

const LIVE: Record<string, string> = { T: "Tap", S: "Strobe", C: "Chase", R: "Rainbow", B: "Blackout" };
const EDIT: Record<string, string> = {
  Tab: "View",
  A: "Store",
  P: "Console",
  F: "Fit",
  L: "Lock",
  N: "Work light",
  "[": "Cue bar",
  "]": "Panel",
  Shift: "Follow",
  "?": "Help",
};

// colors the cue keys light up in, from the studio's chase palette
const GELS = ["#ff2d55", "#ffb020", "#fff24a", "#2dff7a", "#22d3ee", "#3b6bff", "#b44bff", "#ff4fd8"];

const CUES = new Set(CUE_KEYS.map((c) => c.replace(/^(Digit|Key)/, "")));

// [label, width in key units]
const ROWS: [string, number][][] = [
  [["`", 1], ..."1234567890".split("").map((k): [string, number] => [k, 1]), ["-", 1], ["=", 1], ["Delete", 1.6]],
  [["Tab", 1.6], ..."QWERTYUIOP".split("").map((k): [string, number] => [k, 1]), ["[", 1], ["]", 1], ["\\", 1]],
  [["Caps", 1.9], ..."ASDFGHJKL".split("").map((k): [string, number] => [k, 1]), [";", 1], ["'", 1], ["Return", 1.75]],
  [["Shift", 2.4], ..."ZXCVBNM".split("").map((k): [string, number] => [k, 1]), [",", 1], [".", 1], ["?", 1], ["Shift ", 2.3]],
];

function roleOf(k: string): [Role | undefined, string | undefined] {
  if (CUES.has(k)) return ["cue", "Cue"];
  if (LIVE[k]) return ["live", LIVE[k]];
  if (EDIT[k.trim()] && k !== "Shift ") return ["edit", EDIT[k.trim()]];
  return [undefined, undefined];
}

export default function KeyMap() {
  let cue = 0;
  return (
    <>
      <div className="keyboard" role="img" aria-label="Keyboard map of the studio. Number keys and Q W E Y U I O G H J K M play cues. T taps the tempo, S strobe, C chase, R rainbow, B blackout. Tab switches view, A opens the store, P opens the lighting console.">
        {ROWS.map((row, r) => (
          <div className="krow" key={r} aria-hidden>
            {row.map(([k, u]) => {
              const [role, fn] = roleOf(k);
              const gel = role === "cue" ? GELS[cue++ % GELS.length] : undefined;
              return (
                <div
                  key={k}
                  className="key"
                  data-role={role}
                  style={{ "--u": u, "--gel": gel } as React.CSSProperties}
                >
                  <span>{k.trim()}</span>
                  {fn && role !== "cue" && <small>{fn}</small>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="legend">
        <span><i style={{ background: "linear-gradient(90deg,#ff2d55,#22d3ee,#b44bff)" }} />Cues, in the color they play</span>
        <span><i style={{ background: "#f2b13d" }} />Live controls</span>
        <span><i style={{ background: "#3a3430" }} />Building and views</span>
      </div>
    </>
  );
}
