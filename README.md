# Crane & Utility Clearance — Coastal Trestle Diorama

Interactive 3D web visualization illustrating conceptual crawler-crane boom swing clearance, minimum approach distance (MAD) envelopes around overhead 3-phase power lines, wind-driven conductor sway, and adjacent right-of-way (RoW) structure proximity during coastal timber trestle work.

> **Disclaimer:** Conceptual visualization for educational and field-awareness purposes only. Not intended for lift planning, engineering design, construction execution, or PE sign-off. Always follow project plans, utility owner requirements, applicable safety standards, and a licensed Professional Engineer (PE).

## Features

- **Isometric Coastal Diorama:** Matte low-poly Three.js scene with animated tidal channel ripples, timber construction trestle, riprap bank, crawler crane on timber mats, 3-phase overhead utility poles, transformer bank, and adjacent RoW structures.
- **3D Clearance Telemetry:** Real-time segment-to-segment distance computation between the lattice boom, hoist line, suspended pile, and counterweight tail against wind-swaying catenary conductors and RoW bounding boxes.
- **Voltage Class & Wind Modeling:** Switch between conceptual reference voltage classes (`12.5 kV`, `69 kV`, `138 kV`, `345 kV`) and coastal wind gusts (`0–38 mph`) to observe envelope changes, pendulum sway, and dynamic encroachment arcs.
- **US Customary & SI Metric Units:** Instant top-bar toggle (`US` / `SI`).
- **Showcase Video Export:** Built-in `MediaRecorder` compositor (`R` key shortcut) exports a 30-second automated orbit in **1:1 (1080×1080)** or **16:9 (1920×1080)** with WebM/MP4 fallback.
- **Mobile-First Controls:** Touch-friendly `OrbitControls`, adaptive pixel ratio / shadow map sizing on coarse-pointer devices, and a collapsible control drawer on narrow viewports.

## Local Development

```bash
npm install
npm run dev
```

Build for static deployment (e.g., GitHub Pages with relative asset paths via `base: './'`):

```bash
npm run build
npm run preview
```

## Video Export

Press **`R`** to open the export modal. Choose **1:1 Square (`1080×1080`)** or **16:9 Wide (`1920×1080`)** and start the 30-second automated orbit. For smoother 1080p frame pacing, desktop Chromium browsers are recommended.

## Tech Stack

- Vanilla JavaScript (ES Modules)
- [Three.js](https://threejs.org/) (`WebGLRenderer`, `OrthographicCamera`, `OrbitControls`, `PCFSoftShadowMap`, `ACESFilmicToneMapping`)
- [Vite](https://vite.dev/) (`base: './'`)
- Zero UI framework dependencies
