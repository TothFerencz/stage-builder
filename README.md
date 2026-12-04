# Stage Builder

Stage Builder is a browser-based workspace for laying out concert stages, programming virtual lighting, and planning the connections between equipment. It runs locally in the browser; there is no account or server-side project storage.

**Stack:** Next.js 16 App Router · TypeScript · PixiJS 8 · Three.js · Zustand · Tailwind CSS 4 · lucide-react

## Run it

```bash
npm install
npm run dev       # start the local development server
npm run lint      # run ESLint
npm run build     # create the static site in out/
```

The production build is a static export and can be hosted on a static web server. USB DMX requires a secure browser context and the Web Serial API; use Chrome or Edge with a compatible interface.

## What the app can do

### Design a stage

- Work in a front view, top view, 3D view, or cable-plan view.
- In 2D, draw and edit the stage with PixiJS. In 3D, inspect the rig with Three.js and walk through it in first-person mode.
- Add equipment from the searchable, categorized store by dragging it into the scene or clicking to place it.
- Select one or many objects; move, rotate, resize, duplicate, delete, lock, reorder, and nudge them. Use grid snapping, placement magnets, and automatic height placement. Aim lights with their handles.
- Inspect and edit fixture, effect-machine, LED, placement, and DMX properties in the side panel.
- Start from a blank stage or a built-in stage design. Search and filter the stage gallery, then save changes to a design or restore its original version.
- Undo and redo edits, fit the scene to the view, and toggle the work light and audience display.

### Equipment library

The store includes:

- **Stage:** modular decks, risers, DJ booths.
- **Truss:** horizontal truss, truss towers.
- **Audio:** speakers, line arrays, subwoofers.
- **Video:** LED walls, arches, rings, pillars.
- **Lighting:** moving heads, profile spots, washes, LED PARs, LED bars, lasers.
- **Effects:** confetti cannons, CO₂ jets, fog machines, spark machines, flame projectors.
- **Decor:** towers, pyramids, large trees.
- **Power and control:** power distros, lighting consoles, DMX nodes/splitters, stageboxes, audio consoles, amp racks, media servers, LED processors.

### Program and play lighting

- Set fixture color, intensity, pan, tilt, beam, on/off state, and group. Work on one light or select a group; light groups are A–F.
- Use master intensity, blackout, haze, strobe, rainbow, chase, and strobe-rate controls.
- Apply movement patterns: sweep, circle, fan, ballyhoo, wave, figure eight, cross, random, nod, spiral, snap, converge, and pendulum.
- Apply dimmer patterns: pulse, wave, breathe, sparkle, odd/even, lightning, beat hit, ramp, heartbeat, random, ping-pong, halves, and stack.
- Apply color patterns: color chase, two-tone, fire, ocean, gradient, beat color, sunset, ice, neon, and aurora.
- Tap the tempo to set BPM. Follow mode advances beat-driven effects on each tap. Musical effects can run at quarter, half, normal, double, or quadruple speed.
- Load a local music track, adjust its volume, and use its audio level for sound-reactive lighting.
- Choose built-in beat-timed automatic shows, view their progress, and stop them at any time.
- Effect machines have visual particle simulations and synthesized audio. Adjust or mute effects independently of the music volume.

### Save and trigger cues

- Record the current lighting and effect state as a cue, name it, choose its color and fade time, and assign a keyboard key.
- Store lighting effects and choose which effect machines a cue fires. Assigned cue keys take precedence over editor shortcuts.
- Play cues from the keyboard, cue rail, or lighting console. The cue sequence supports GO, back, and recording controls.
- Use the special-effects panel to fire confetti, CO₂, sparks, flames, and fog independently of a cue.

### Use the lighting and LED consoles

- Open console mode with **P**. Switch between the lighting console and LED/video console.
- The lighting console includes fixture selection, a programmer, faders, encoders, flash keys, executors/submasters, playback controls, cue-stack GO/BACK, and grand-master / blackout controls.
- The LED/video console controls screen content, color, brightness, and processors. LED surfaces include wave, rainbow, pulse, checker, plasma, tunnel, scan, EQ bars, beat, stars, solid, and off modes.
- Enter fixture commands in the console command line, for example `1 THRU 6 @ 75 ENTER`.

### Plan power and signal cables

- Draw and edit power, DMX, audio, video, and network connections in the plan view.
- Auto-wire all connections or run auto-wiring for one cable type. The planner can add missing infrastructure such as distros, consoles, stageboxes, and processors.
- Review cable paths, device connections, estimated lengths, power loads, line limits, and wiring warnings. Export a cable list as CSV.
- Show planned cable runs in the 3D view.

### Connect DMX hardware

- Patch fixtures and devices into one 512-channel universe. Auto-patch equipment, inspect channel assignments, detect address conflicts, and monitor channel values with virtual faders.
- Select DMX output to send the app's lighting state to hardware, or DMX input to control the virtual rig from an external desk.
- Connect an Enttec DMX USB Pro or compatible interface through Web Serial in Chrome or Edge. Patching and the virtual DMX desk work without a connected interface.

| Device | Channels |
|---|---|
| Moving head, profile spot, wash | Dimmer, strobe, red, green, blue, pan, tilt, zoom (8) |
| LED PAR, LED bar | Dimmer, red, green, blue, strobe (5) |
| LED screen | Dimmer, red, green, blue, mode (5) |
| Effect machine | Fire (1); fog is on/off |

### Save and manage projects

- The current project is autosaved in the browser. Save named projects locally, reopen them, or delete saved copies.
- Export a project as JSON and import it later. Imported projects are validated before loading.
- The app has an interactive first-run tour, keyboard-shortcut help, error boundaries, and a system monitor for frame rate, memory, object and particle counts, GPU resources, and long tasks.
- Choose automatic or fixed graphics quality. Eco mode reduces rendering work for lower-power devices.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Assigned cue key | Play that cue |
| `A` | Open or close the store |
| `Tab` / `Shift+Tab` | Cycle through front, top, 3D, and cable-plan views |
| `Delete` / `Backspace` | Delete selection |
| `⌘/Ctrl+D` | Duplicate selection |
| `⌘/Ctrl+Z` / `⌘/Ctrl+Shift+Z` | Undo / redo |
| `⌘/Ctrl+Y` | Redo |
| `⌘/Ctrl+A` / `Esc` | Select all / clear selection and close overlays |
| `⌘/Ctrl+S` | Save the project to browser storage |
| Arrow keys / `Shift` + arrow keys | Nudge selection by 5 cm / 1 m |
| `R` / `Shift+R` | Rotate selection by 15° / −15°; with no selection, toggle rainbow |
| `V` | Enter or leave first-person walk mode in 3D |
| `W A S D`, `Shift`, `Space` | Walk, run, and jump in walk mode |
| `L` / `N` | Lock layout / toggle work light |
| `[` / `]` | Collapse cue rail / side panel |
| `P` | Toggle console mode |
| `F` | Fit all objects in view |
| `B` / `S` / `C` | Blackout / strobe / chase |
| `T` / `Shift+T` | Tap tempo / toggle follow mode |
| `?` | Open shortcut help |
| `Space` + drag or right mouse drag | Pan a 2D view |
| `Alt` + drag | Place freely without snapping or automatic height |
| `Shift` + drag in 3D | Lift or lower selection |

## Project structure

```text
src/app/                 App Router pages, layouts, metadata, and styles
src/canvas/              PixiJS 2D renderer and interaction handling
src/canvas3d/            Three.js stage renderer, models, and walk controls
src/components/           Editor UI, panels, consoles, overlays, and marketing pages
src/components/plan/      Cable-plan view and auto-wiring
src/hooks/                Keyboard shortcuts and audio settings
src/lib/                  Stage data, presets, effects, cues, audio, DMX, and cabling logic
src/store/useStage.ts     Editor state, history, autosave, and local projects
```

Website routes: `/` (landing page), `/app` (studio), `/how-it-works`, and `/changelog`.
