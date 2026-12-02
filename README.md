<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:050912,42:0B2B57,100:73D9FF&height=210&section=header&text=ARGUS&fontSize=82&fontColor=EAF9FF&fontAlignY=38&desc=MISSION%20CONTROL%20%2F%2F%20EARTH%20IN%20MOTION&descAlignY=60&descSize=15&animation=fadeIn" width="100%" alt="ARGUS — Mission Control" />

  <img src="https://img.shields.io/badge/3D%20GLOBE-CESIUMJS-8B9CFF?style=for-the-badge" alt="CesiumJS" />
  <img src="https://img.shields.io/badge/INTERFACE-REACT%2019-72E1FF?style=for-the-badge" alt="React 19" />
  <img src="https://img.shields.io/badge/TYPESCRIPT-STRICT-3178C6?style=for-the-badge" alt="TypeScript" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-8AF0C0?style=for-the-badge" alt="MIT license" /></a>

  <br /><br />

  <a href="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=17&duration=3200&pause=900&color=8DE5FF&center=true&vCenter=true&width=640&lines=OBSERVE+%E2%86%92+ORIENT+%E2%86%92+ACT;A+CINEMATIC+WINDOW+INTO+THE+LIVING+PLANET;LESS+CLUTTER.+MORE+ORBIT."><img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=17&duration=3200&pause=900&color=8DE5FF&center=true&vCenter=true&width=640&lines=OBSERVE+%E2%86%92+ORIENT+%E2%86%92+ACT;A+CINEMATIC+WINDOW+INTO+THE+LIVING+PLANET;LESS+CLUTTER.+MORE+ORBIT." alt="ARGUS mission statement" /></a>
</div>

<p align="center">
  <b>A quiet, interactive mission-control view of Earth.</b><br />
  Explore a Cesium globe, inspect demonstration targets, and control mission time through a focused interface.
</p>

<p align="center">
  <img src="docs/assets/argus-orbit.svg" width="100%" alt="ARGUS orbital network illustration" />
</p>

<p align="center">
  <a href="#launch">Launch locally</a> ·
  <a href="#experience">Explore the experience</a> ·
  <a href="#deploy">Deploy</a> ·
  <a href="ROADMAP.md">Roadmap</a>
</p>

---

## Experience

- **Explore Earth** — pan, zoom, and fly between orbital demonstration targets.
- **Control mission time** — pause, resume, accelerate UTC, or scrub up to 12 hours in either direction. The shared simulation clock drives globe lighting; LIVE returns to real time. Automated tests cover clock transitions and reset behavior.
- **Tune the view** — toggle the geographic grid or refocus the globe.
- **Use ARGUS on mobile** — responsive mission controls, a scrollable mission
  sheet, and touch targets sized for comfortable tapping.
- **Keep the planet in focus** — inactive modules and developer diagnostics stay out of the production interface.
- **Respect device resources** — static scenes render on demand, grid geometry is created only when needed, hover picking is throttled, and status cues avoid perpetual animation.
- **Start reliably in development** — in-flight Cesium setup now cancels cleanly when React StrictMode remounts the renderer host.
- **Use the command palette** — press `Ctrl+K` (`⌘K` on macOS) to open available commands.

Mobile layouts were browser-emulated at six sizes from 320×568 to 430×932.
Physical iOS and Android device testing remains outstanding.

> **Demo data:** The three orbital targets and signal status are illustrative. ARGUS does not yet ingest live satellite, aircraft, ship, weather, or telemetry feeds.

## Built with

React 19 · TypeScript · Vite · CesiumJS · Cloudflare Workers Static Assets

```mermaid
flowchart LR
  UI[React mission interface] --> Core[ARGUS plugin core]
  Core --> Globe[Globe services]
  Globe --> Cesium[CesiumJS renderer]
  UI --> Time[Mission time controls]
  Time --> Globe
```

## Launch

**Requirements:** Node.js 22+ and npm.

```bash
git clone https://github.com/dito-dileep/Project-ARGUS-Mission-Control.git
cd Project-ARGUS-Mission-Control
npm ci
npm run dev
```

For a production check:

```bash
npm run build
npm run lint -- src
npm test
npm run preview
```

See [ROADMAP.md](ROADMAP.md) for verified features and the next development milestones.

Technical notes: [Architecture](ARCHITECTURE.md) · [Engineering](ENGINEERING.md) · [Current status](PROJECT_STATUS.md)

## Deploy

ARGUS is a static Vite application deployed to Cloudflare Workers Static Assets. Connect this repository to Cloudflare Workers Builds and use:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

`wrangler.jsonc` publishes the generated `dist/` directory. Pushes to `main` trigger production deployments; no server or API key is required for the current demo.

## Project structure

<details>
<summary>Core areas</summary>

```text
src/
├── app/                 Application bootstrap
├── components/          Mission HUD and presentation
├── core/                Plugins, events, state, renderer contracts
├── dock/                Dockable panel infrastructure
├── modules/globe/       Camera, layers, input, globe services
├── modules/orbit/       Time, propagation, and coordinate foundations
├── layout/              Navigation, viewport, and application shell
└── styles/              Theme tokens, glass surfaces, and motion
```

</details>

ARGUS is an independent project by [Dito Dileep](https://github.com/dito-dileep), with no affiliation with NASA or any real-world mission operator. Released under the [MIT License](LICENSE).

<div align="center">
  <br /><sub>ARGUS / Observe the systems that move the world.</sub><br /><br />
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:050912,42:0B2B57,100:73D9FF&height=96&section=footer" width="100%" alt="" />
</div>
