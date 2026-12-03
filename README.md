# Stage Builder – stage design & lighting sandbox

A fully client-side browser sandbox for building concert stages and controlling virtual lighting.

**Stack:** Next.js 16 (App Router, static export) · TypeScript · PixiJS 8 (2D) · three.js (3D) · Zustand · Tailwind CSS 4 · lucide-react

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to out/ – upload to any static host
```

## Features

- **Views:** front and top view (PixiJS) and 3D (three.js, bloom, volumetric beams, real spotlights, orbit camera, select + move)
- **Store:** drawer with search and categories – drag gear onto the stage, or click to add it to the center (`A`)
- **Presets:** Festival main stage, Arena pop show, Stadium tour, Rock concert, Techno warehouse, Club / DJ, Gala / wedding, Theatre / acoustic, Basic – all with cues and a DMX patch
- **Gear:** stage deck, riser, DJ booth, truss, tower, speaker, line array, subwoofer, LED wall, moving head, spot, wash, LED PAR, LED bar
- **Effect machines (SFX):** confetti cannon, CO2 jet, fog machine, spark machine, flame projector – particle simulation in 2D and 3D
- **Sound:** Web Audio synthesis for every machine (fog hiss, CO2 blast, confetti pop, spark crackle, flame burst), stereo panning by position, voice limit, limiter; **volume control in the header** (effects volume / mute, music volume), remembered per browser
- **Light desk:** master, blackout, haze, strobe, rainbow, chase, movements, speed, groups (A–F), sound-reactive lights
- **Light effects:** dimmer (pulse, wave, breathe, sparkle, odd/even, lightning), color (color chase, two-tone, fire, ocean), movement (sweep, circle, fan, ballyhoo, wave, figure 8, cross, random)
- **Shows:** 10 automatic, BPM-synced shows, TAP tempo
- **Console mode (P):** modern desk with touchscreens, LED-ring encoders, RGB keys, OLED strips, motorized faders; command line (`1 THRU 6 @ 75 ENTER`), executors, cue stack GO/BACK/REC, armed SFX keys, Grand Master + DBO
- **Cues:** store the light and effect state on any key, with fade time and SFX triggers
- **DMX512:** fixture profiles and patch (auto patch, conflict check), live 512-channel monitor, virtual faders
  - *Output:* the app state is converted to DMX values
  - *Input:* an external desk or the faders drive the virtual lights
  - USB: Enttec DMX USB Pro (and compatibles) via the Web Serial API – Chrome / Edge only
- **Stability:** system monitor (FPS, JS heap, frame time, particles, GPU resources, long tasks, errors); automatic quality governor (high / medium / low); history trimming and emergency cleanup under memory pressure; error boundaries; WebGL context-loss recovery
- Move, rotate, resize, duplicate, delete, undo/redo, grid snapping, autosave, save/load, JSON export/import

### DMX profiles

| Device | Channels |
|---|---|
| Moving head, spot, wash | Dimmer, Strobe, R, G, B, Pan, Tilt, Zoom (8) |
| LED PAR, LED bar | Dimmer, R, G, B, Strobe (5) |
| LED wall | Dimmer, R, G, B, Mode (5) |
| Effect machine | Fire (1) – fires above 128, on/off for fog |

Art-Net / sACN are not reachable from a browser (UDP); that would need a separate bridge app.

## Keyboard

| Key | Action |
|---|---|
| 1–9, 0 or any assigned key | play a cue |
| A | open / close the store |
| Delete / Backspace | delete |
| Ctrl/⌘ + D | duplicate |
| Ctrl/⌘ + Z, Ctrl/⌘ + Shift + Z | undo / redo |
| Ctrl/⌘ + A, Esc | select all / clear selection |
| Ctrl/⌘ + S | save |
| Arrows (+Shift) | nudge (5 cm / 1 m) |
| R (Shift+R) | rotate selection by 15°; rainbow when nothing is selected |
| Tab | switch view (front → top → 3D) |
| P | console mode |
| ? | keyboard shortcuts |
| F | fit all |
| B / S / C | blackout / strobe / chase |
| Alt while dragging | disable snapping |

## Structure

```
src/
  app/                    Next.js page and layout
  canvas/                 PixiJS 2D renderer
    StageRenderer.ts        renderer (scene, caches, frame loop)
    Interaction2D.ts        pointer / wheel / keyboard input
    handles.ts              selection handles and hit testing
    background.ts           grid and crowd
    LedWallSprite.ts        LED wall pixels as one texture
    ParticleLayer.ts        pooled SFX particles
    draw.ts, textures.ts    drawing helpers, shared textures
  canvas3d/               three.js 3D renderer (Stage3D, ModelBuilder, PointCloud, shaders)
  components/
    Editor.tsx              app shell, tabs, overlays
    header/                 Header, ProjectMenu, VolumeControl, Menu
    store/                  StoreDrawer (drag & drop gear)
    viewport/               Viewport (lazy-loads the 2D / 3D renderer)
    panels/                 Inspector, LightDesk, ShowPanel, SfxPanel, CuePanel, DmxPanel
    overlays/               PresetGallery, HelpModal, MonitorPanel
    console/                lighting console (sections/, parts, shared)
  hooks/                  useShortcuts, useAudioSettings, useTap
  lib/                    types, constants, catalog, presets/, geometry, fx, engine, particles, DMX, cues, audio
  store/useStage.ts       Zustand state, history, persistence
```
