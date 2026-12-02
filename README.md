<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:050912,42:0B2B57,100:73D9FF&height=220&section=header&text=ARGUS&fontSize=82&fontColor=EAF9FF&fontAlignY=38&desc=MISSION%20CONTROL%20%2F%2F%20EARTH%20IN%20MOTION&descAlignY=60&descSize=15&animation=fadeIn" width="100%" alt="ARGUS — Mission Control" />

  <img src="https://img.shields.io/badge/RENDERER-CESIUMJS-8B9CFF?style=for-the-badge" alt="CesiumJS" />
  <img src="https://img.shields.io/badge/STACK-REACT%20%2B%20TYPESCRIPT-72E1FF?style=for-the-badge" alt="React and TypeScript" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-8AF0C0?style=for-the-badge" alt="MIT license" /></a>

  <br /><br />

  <a href="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=18&duration=3200&pause=900&color=8DE5FF&center=true&vCenter=true&width=650&lines=OBSERVE+%E2%86%92+ORIENT+%E2%86%92+ACT;A+CINEMATIC+WINDOW+INTO+THE+LIVING+PLANET;BUILT+FOR+THE+NEXT+GENERATION+OF+MISSION+SYSTEMS"><img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=18&duration=3200&pause=900&color=8DE5FF&center=true&vCenter=true&width=650&lines=OBSERVE+%E2%86%92+ORIENT+%E2%86%92+ACT;A+CINEMATIC+WINDOW+INTO+THE+LIVING+PLANET;BUILT+FOR+THE+NEXT+GENERATION+OF+MISSION+SYSTEMS" alt="ARGUS mission statement" /></a>
</div>

<br />

> **ARGUS is a cinematic geospatial mission-control interface for exploring Earth as a living operational system.** It pairs a Cesium-powered 3D globe with a polished command surface, orbital mission beacons, camera transitions, and an extensible systems architecture.

<p align="center"><img src="docs/assets/argus-orbit.svg" width="100%" alt="Stylized ARGUS orbital network visual" /></p>

<div align="center"><a href="#launch"><b>Launch locally</b></a> · <a href="#deployment"><b>Deploy free</b></a> · <a href="#architecture"><b>Explore architecture</b></a> · <a href="#roadmap"><b>Read the roadmap</b></a></div>

---

## ✦ The vision

Most operational maps are dense, static, and exhausting. ARGUS takes the opposite approach: keep the planet central, reduce interface friction, and reveal detail only when it matters.

The result is a foundation for a mission-control product where orbiting assets, environmental layers, sensors, and future intelligence modules can coexist without becoming visual noise.

```text
                    ┌───────────────────────┐
                    │  THE PLANET IS THE UI  │
                    └───────────┬───────────┘
             observe             │              understand
       ┌──────────────────┐      │      ┌──────────────────┐
       │  3D EARTH VIEW   │ ─────┼───── │  MISSION CONTEXT  │
       └──────────────────┘      │      └──────────────────┘
                                 │
                          ┌──────▼──────┐
                          │ ACT WITH IT │
                          └─────────────┘
```

## ◌ Current experience

### Live in the interface

- **Cesium 3D Earth** — interactive globe, daylight/atmosphere treatment, imagery, camera control, and a measured boot sequence.
- **Orbital mission layer** — three demonstrative mission beacons seeded into the 3D scene, each with a smooth fly-to interaction.
- **Cinematic mission HUD** — constellation selection, tracking readout, UTC clock, uplink indicator, responsive command controls, and reduced-motion support.
- **Mission-control shell** — glass panels, command palette, dockable inspector, status rail, notifications, theme management, and layout persistence.
- **Extensible engine** — plugin, rendering, object, time, orbit, selection, layer, diagnostics, and event-bus primitives.

### Deliberately not claimed yet

ARGUS does **not** currently provide live satellite tracking, live ADS-B aircraft data, AIS vessel data, or production telemetry feeds. The visible mission data is a high-fidelity demonstration layer built to establish the interaction model.

## ✦ Interface language

| Principle | What it means in ARGUS |
| --- | --- |
| **Planet first** | The globe remains the primary canvas; controls float above it instead of competing with it. |
| **Calm, not empty** | Glass, telemetry, and motion provide atmosphere while preserving focus. |
| **Progressive disclosure** | Details arrive through selection, panels, and command actions—not a permanent wall of data. |
| **Motion with purpose** | Camera flights, boot sequencing, and interface entrances clarify spatial change. |

## Architecture

```mermaid
flowchart TB
  UI[React mission-control shell] --> Core[ARGUS Core]
  Core --> Plugins[Plugin manager]
  Plugins --> Globe[Globe module]
  Plugins --> Orbit[Orbit & time module]
  Plugins --> Objects[Object & selection module]
  Globe --> Renderer[Renderer abstraction]
  Renderer --> Cesium[CesiumJS adapter]
  Cesium --> Earth[Interactive 3D Earth]
  UI --> HUD[Mission experience HUD]
  HUD --> Globe
  HUD --> Renderer
```

<details>
<summary><b>Subsystem map</b></summary>

<br />

```text
src/
├── app/                 Application bootstrap and command-palette bridge
├── components/          Presentational surfaces and the orbital mission HUD
├── core/                Plugins, events, rendering contracts, state, diagnostics
├── dock/                Dock layout and floating panel infrastructure
├── modules/
│   ├── globe/           Camera, layers, atmosphere, input, Cesium bridge
│   └── orbit/           Time, propagation, coordinate, visibility foundations
├── inspector/           Selected-object context panel
├── layout/              Cinematic shell, top bar, rail, viewport
└── styles/              Design tokens, glass materials, motion language
```

</details>

## Stack

| Layer | Technology |
| --- | --- |
| Interface | React 19 + TypeScript |
| Build | Vite 8 |
| Globe | CesiumJS |
| Rendering design | WebGL-ready renderer abstraction |
| State & events | Lightweight internal store + event bus |
| Quality | TypeScript build + Oxlint |

## Launch

### Prerequisites

- Node.js 22 or newer
- npm

### Local mission start

```bash
git clone https://github.com/dito-dileep/Project-ARGUS-Mission-Control.git
cd Project-ARGUS-Mission-Control
npm ci
npm run dev
```

Open the local URL Vite prints in your terminal. Use the mission cards to fly to a beacon; toggle the grid; drag, scroll, and explore the planet.

### Verify a production build

```bash
npm run build
npm run lint
npm run preview
```

## Deployment

### Recommended: Cloudflare Workers Builds — ₹0/month

ARGUS is a static Vite frontend today, so it can live at no cost on Cloudflare Workers Static Assets. Link the GitHub repository once and Cloudflare will build and publish every new push to `main`.

1. Create or sign in to a free [Cloudflare account](https://dash.cloudflare.com/sign-up).
2. Open **Workers & Pages** → **Create** → **GitHub**.
3. Authorize GitHub and select `dito-dileep/Project-ARGUS-Mission-Control`.
4. Use the following build settings:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

5. Select **Save and Deploy**.

Your site will receive a free `*.workers.dev` URL. Every subsequent push to `main` follows this path:

```text
local change → git push origin main → Cloudflare build → live ARGUS update
```

Use `argus` as the Worker project name for the shortest memorable default URL Cloudflare offers.

No domain or VPS is required. A custom domain is optional and is the only part that would normally cost money. Cloudflare Workers Builds documents Git-connected automatic deployments, while `wrangler.jsonc` tells the Worker to serve the Vite `dist` output. [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) · [Static assets configuration](https://developers.cloudflare.com/workers/static-assets/)

> **Before future API work:** do not commit API keys. Add them as Cloudflare environment variables and restrict browser-visible tokens to the deployed domains when the provider supports it.

## Everyday workflow

```bash
git add .
git commit -m "feat: describe the update"
git push origin main
```

For unfinished work, use a branch first. Cloudflare can generate preview deployments for non-production branches, while `main` stays your public release channel.

## Roadmap

- [x] Cinematic mission-control shell
- [x] Cesium-powered interactive Earth
- [x] Orbital mission demonstration layer and fly-to controls
- [x] Plugin-oriented core, objects, layers, selection, and simulation foundations
- [ ] TLE ingestion and actual satellite propagation
- [ ] Real satellite catalog with search and object inspection
- [ ] Live environmental / imagery overlays
- [ ] Ground-station visibility, pass prediction, and communications view
- [ ] Data-provider adapters for aircraft, ships, and telemetry
- [ ] Public live deployment and project screenshots

## Project notes

ARGUS is an independent exploration project by [Dito Dileep](https://github.com/dito-dileep). It is designed as an evolving platform—not a claim of affiliation with NASA, Cesium, or any real-world mission operator.

## License

Released under the [MIT License](LICENSE). © 2026 Dito Dileep.

<div align="center">
  <br /><sub>ARGUS / Observe the systems that move the world.</sub><br /><br />
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:050912,42:0B2B57,100:73D9FF&height=100&section=footer" width="100%" alt="" />
</div>
