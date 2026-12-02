# ARGUS — Desktop Framework (Milestone M2)

The M2 deliverable is a complete mission-control desktop shell — not
features. Globe, Satellites, Aircraft, Weather, AI, Maps, and APIs are
explicitly out of scope. The shell is ready for those modules to land
inside it.

---

## 1. Architecture diagram

```
                                ┌────────────────────────────────────────────┐
                                │                 CoreEngine                  │
                                │   EventBus · Logger · Commands · Plugins   │
                                │   Health · Diagnostics · Store · Services   │
                                └─────────────┬──────────────────────────────┘
                                              │
       ┌─────────────────┬──────────────────┴────────────────┬────────────────────┐
       │                 │                                   │                    │
┌──────▼──────┐  ┌───────▼────────┐  ┌─────────────┐  ┌──────▼──────┐  ┌──────────▼────────┐
│   theme     │  │  notification  │  │ persistence │  │   windows   │  │       dock        │
│   plugin    │  │     plugin     │  │   plugin    │  │   plugin    │  │      plugin       │
│             │  │                │  │             │  │             │  │                   │
│ ThemeManager│  │ NotifService   │  │ PersistSvc  │  │ WindowSvc   │  │  DockService      │
│ (tokens)    │  │ (info/warn/    │  │ (local +    │  │ (stack +    │  │  (panels + zones) │
│             │  │  error/progress│  │  cloud-ready│  │  z-order)   │  │                   │
└──────┬──────┘  └───────┬────────┘  └──────┬──────┘  └──────┬──────┘  └──────────┬────────┘
       │                 │                 │                │                     │
       │            ┌────▼─────┐      ┌────▼─────┐     ┌────▼────┐        ┌──────▼──────┐
       │            │ Toast    │      │ Layout   │     │ Window  │        │  DockLayout │
       │            │ Overlay  │      │ Persist  │     │ Renderer│        │  Component  │
       │            └──────────┘      └──────────┘     └─────────┘        └─────────────┘
       │
       │            ┌─────────────┐  ┌────────────┐  ┌─────────────────┐
       │            │  shortcuts  │  │   status   │  │ command-palette │
       │            │   plugin    │  │   plugin   │  │     plugin      │
       │            │             │  │            │  │                 │
       │            │ ShortcutSvc │  │ StatusSvc  │  │  PaletteSvc     │
       │            │ (chords)    │  │ (channels) │  │  (fuzzy search) │
       │            └──────┬──────┘  └─────┬──────┘  └────────┬────────┘
       │                   │              │                   │
       │                   │              │                   │
       │                   │        ┌─────▼──────┐    ┌───────▼────────┐
       │                   │        │ StatusBar  │    │ CommandPalette │
       │                   │        └────────────┘    └────────────────┘
       │                   │
       └────────────────┐  │
        ┌────────────┐  │  │                ┌────────────────────────────┐
        │  TopBar    │◄─┘  │                │                            │
        │  (theme    │     │                │                            │
        │   toggle,  │     │                │                            │
        │   palette) │     │                │       React Shell          │
        └────────────┘     │                │                            │
                          │                │   <AppLayout>              │
        ┌────────────┐     │                │     ├ <TopBar>             │
        │  Sidebar   │     │                │     ├ <Sidebar>            │
        │  (modules  │     │                │     ├ <DockLayout>         │
        │   + ⌘K)    │     │                │     ├ <StatusBar>          │
        └────────────┘     │                │     ├ <WindowRenderer>     │
                          │                │     ├ <NotificationOverlay>│
                          │                │     └ <CommandPalette>     │
                          │                └────────────────────────────┘
                          │
       Bus events: palette:opened · theme:activated · notification:shown ·
                   dock:layout-applied · shortcut:registered · status:published ·
                   persistence:saved · window:focused · layout:reset
```

Key architectural choices:

- **No subsystem reaches into another subsystem's class.** Everything
  goes through `core.getServices()`, the typed `EventBus`, or the
  `CommandRegistry`.
- **The React tree is a thin layer over services.** Hooks
  (`useThemeManager`, `useCommandPalette`, …) only bridge service
  handles to React state; they own no business logic.
- **`LayoutPersistence` is the only place that knows about multiple
  subsystems at once** — and only because layout *is* a cross-cutting
  concern.

---

## 2. Updated folder tree

```
src/
├── App.tsx                          ← mounts <AppLayout> with renderPanelBody
├── main.tsx                         ← installs core + bootstraps framework
│
├── app/                             ← cross-cutting app glue
│   ├── bootstrap.ts                 ← FRAMEWORK_PLUGINS + bootstrapFramework()
│   ├── CommandPaletteProvider.tsx   ← palette open/close state + keyboard hook
│   └── use-command-palette.ts       ← consumer hook (separate for fast-refresh)
│
├── core/                            ← Core Engine (unchanged surface + getEventBus)
│   ├── core.ts                      ← CoreEngine, installCore/getCore/shutdownCore
│   ├── ids.ts                       ← branded ID types
│   ├── types.ts                     ← Result<T,E>, ok(), err()
│   ├── platform.ts                  ← isMac() / platformModifierLabel()
│   ├── command/                     ← CommandRegistry
│   ├── diagnostics/                 ← DiagnosticsService
│   ├── event-bus/                   ← EventBus + framework-events.ts (typed map)
│   ├── health/                      ← HealthMonitor
│   ├── ids.ts
│   ├── logger/                      ← Logger + defaultConsoleSink
│   ├── plugin/                      ← PluginManager, ServiceRegistry, PluginContext
│   ├── state/                       ← Store, useStore, useStoreValue, useCore
│   └── types/                       ← shared types
│
├── layout/                          ← React shell (4-zone grid)
│   ├── AppLayout.tsx
│   ├── AppLayout.module.css
│   ├── TopBar.tsx / .module.css
│   └── Sidebar.tsx / .module.css
│
├── windows/                         ← Window manager (Phase 1)
├── dock/                            ← Docking system (Phase 2)
├── notifications/                   ← Notification system (Phase 3)
├── command-palette/                 ← Command palette (Phase 4)
├── persistence/                     ← Layout persistence (Phase 5)
├── theme/                           ← Theme engine (Phase 6)
├── shortcuts/                       ← Keyboard shortcuts (Phase 7)
├── status/                          ← Status framework (Phase 8)
│
├── config/                          ← static config (modules, features, app)
├── components/                      ← generic presentation (Logo, StatusDot, …)
└── styles/
    ├── tokens.css                   ← CSS custom properties (theme + layout)
    └── base.css
```

---

## 3. Public APIs

### Core (unchanged)
- `installCore(opts?)`, `getCore()`, `hasCore()`, `shutdownCore()`
- `core.getEventBus()`, `core.getLogger()`, `core.getCommands()`,
  `core.getPlugins()`, `core.getDiagnostics()`, `core.getServices()`,
  `core.getStore<T>(key, initial?)`

### Theme (`@theme/*`)
- `THEME_SERVICE_ID` (`'argus.theme.service'`)
- `ThemeManager` — `register()`, `unregister()`, `activate(id)`,
  `ensureActive(id)`, `bootstrap(persistedId?)`, `getActive()`,
  `subscribe(listener)`, `setDefault(id)`, `list()`, `count()`
- `useThemeManager()`, `useActiveTheme()`
- `DARK_THEME`, `LIGHT_THEME`, `BUILT_IN_THEMES`
- Events: `theme:registered`, `theme:unregistered`, `theme:activated`,
  `theme:default-changed`

### Notifications (`@notifications/*`)
- `NOTIFICATION_SERVICE_ID` (`'argus.notification.service'`)
- `NotificationService` — `show({…})`, `info/success/warning/error/progress`,
  `dismiss(id)`, `clearAll()`, `list()`, `subscribe(listener)`
- Events: `notification:shown`, `notification:dismissed`,
  `notification:updated`, `notification:cleared`

### Windows (`@windows/*`)
- `WINDOW_SERVICE_ID`
- `WindowService` — `open({descriptor})`, `close(id)`, `focus(id)`,
  `minimize/maximize/restore(id)`, `setBounds(id, bounds)`,
  `setVisibility(id, visible)`, `windows()`
- Events: `window:opened`, `window:closed`, `window:focused`,
  `window:minimized`, `window:maximized`, `window:restored`,
  `window:visibility-changed`, `window:bounds-changed`,
  `window:descriptor-changed`, `window:stack-changed`

### Dock (`@dock/*`)
- `DOCK_SERVICE_ID`
- `DockService` — `register(panel)`, `unregister(id)`, `panels()`,
  `panelsInZone(zone)`, `setZoneVisibility(zone, visible)`,
  `setZoneSize(zone, size)`, `layout()`, `applyLayout(snapshot)`
- Events: `dock:panel-registered`, `dock:panel-unregistered`,
  `dock:zone-changed`, `dock:layout-applied`

### Command Palette (`@command-palette/*`)
- `PALETTE_SERVICE_ID`
- `PaletteService` — `search(query)`, `recordRecent(id)`, `recents()`
- Events: `palette:opened`, `palette:closed`, `palette:searched`,
  `palette:executed`, `palette:recent-changed`
- `useCommandPalette()` — `{open, close, toggle, isOpen}`

### Persistence (`@persistence/*`)
- `PERSISTENCE_SERVICE_ID`
- `PersistenceService.bucket<T>(namespace)` → `PersistenceBucket<T>`
- `PersistenceBucket` — `get(key)`, `set(key, value)`, `remove(key)`,
  `keys()`, `subscribe(listener)`
- `LayoutPersistence` — `restore(core)`, `save(layout)`, `clear()`
- `snapshotLayout({…})` — helper for building `PersistedLayout`
- Events: `persistence:bucket-saved`, `persistence:bucket-cleared`,
  `persistence:bucket-cleared-all`, `persistence:error`

### Shortcuts (`@shortcuts/*`)
- `SHORTCUT_SERVICE_ID`
- `ShortcutService` — `register({chord, commandId, owner, scope, …})`,
  `unregister(chord)`, `list()`, `subscribe(listener)`
- Events: `shortcut:registered`, `shortcut:unregistered`,
  `shortcut:conflict`, `shortcut:triggered`

### Status (`@status/*`)
- `STATUS_SERVICE_ID`
- `StatusService` — `defineChannel({…})`, `removeChannel(id)`,
  `publish(id, level, message, details?)`, `clear(id)`,
  `snapshot()`, `subscribe(listener)`
- Events: `status:channel-defined`, `status:channel-removed`,
  `status:published`, `status:cleared`

### App
- `bootstrapFramework(core, builtInCommands)` — registers every plugin
  and starts them in dependency order
- `buildBuiltInCommands({openPalette, switchTheme, cycleTheme, …})` —
  factory for the seven built-in commands
- `FRAMEWORK_PLUGINS` — the canonical plugin array

---

## 4. Window lifecycle

```
            ┌──────────┐   open({descriptor})   ┌──────────┐
 descriptor │   new    │ ────────────────────▶ │  open    │
  arrives   │ WindowId │                        │ record   │
            └──────────┘                        └────┬─────┘
                                                    │ z-index++
                                                    │ bounds clamp
                                                    │ bus: window:opened
                                                    ▼
                                             ┌──────────────┐
                                             │ focus / raise│
                                             │  on user     │
                                             │  interaction │
                                             └────┬─────────┘
                  ┌─────────────┐                  │
   minimize() ───▶│  minimized  │◀─────────────────┘
                  └─────┬───────┘
                        │ restore()
                        ▼
                  ┌─────────────┐    maximize()   ┌─────────────┐
                  │  normal     │ ──────────────▶ │  maximized  │
                  └─────┬───────┘                 └─────┬───────┘
                        │ restore()                     │ restore()
                        └──────────┬────────────────────┘
                                   ▼
                            ┌──────────────┐
                            │   close()    │
                            └──────┬───────┘
                                   ▼
                            bus: window:closed
                            stack reorders (z-index decrement)
```

The `WindowService` is a **logical** layer: it owns the records,
the z-order stack, and the bus events. `WindowRenderer` is the
**visual** layer — a portal-mounted React component that listens
for changes and renders chrome. This separation lets future renderers
(WebGL, canvas, embedded webview) reuse the same service.

Bounds are clamped to the viewport on every `setBounds` call; minimised
windows keep their last bounds so `restore()` returns them to where the
user expected.

---

## 5. Docking architecture

The dock has two views of the same world:

- **Service** (`DockService`) — the single source of truth.
  - `panelRegistry` maps every `DockPanelId` to its descriptor
    (title, owner, icon, zone, order).
  - `zoneRegistry` tracks visibility and size of the four layout
    zones (`left`, `right`, `bottom`, `center`) and the `floating`
    pseudo-zone.
  - `layout()` produces a serialisable snapshot; `applyLayout()`
    is the inverse — used by `LayoutPersistence.restore()`.
- **Component** (`<DockLayout>`) — a CSS-grid container. It reads
  the panel list via `useCore().getServices().get(DOCK_SERVICE_ID)`
  and renders four zones with tabs. Panel bodies come from the
  render-prop seam in `<AppLayout>` — the framework never knows
  about specific panels.

Zone sizing uses CSS custom properties (`--layout-dock-left-width`,
`--layout-dock-right-width`, `--layout-dock-bottom-height`) so the
theme + dock stay decoupled: changing a size token does not touch
the service, only the visual surface.

`applyLayout()` is idempotent and validated: a panel id referenced
by the snapshot but not present in the registry is registered
synthetically from the snapshot fields so the user's saved view
never silently disappears.

---

## 6. Notification flow

```
 caller (info/warning/error/progress)
        │
        ▼
 NotificationService.show({ kind, title, message, source, actions?, ttlMs? })
        │
        ├── assigns NotificationId (branded)
        ├── chooses phase: 'entering' → 'visible' → 'exiting'
        ├── logs to Logger (warning/error funnel straight to console sink)
        ├── publishes notification:shown on the bus
        └── pushes into history (capped)
                       │
                       ▼
            NotificationOverlay (subscribes via useSyncExternalStore)
                       │
                       ▼
            Toast panel at z-index --z-notification
                       │
            user clicks × or ttl expires
                       │
                       ▼
            NotificationService.dismiss(id)
            → phase → 'exiting'
            → bus: notification:dismissed
```

`progress` notifications are long-lived: their `value` can be updated
in place via `update(id, { value, message? })` and the toast reflects
the change without flicker. Actions render as buttons; clicking them
dispatches a registered command via `core.getCommands().execute(id)`.

History is in-memory only by default — the persistence layer treats
notifications as ephemeral and never writes them to disk.

---

## 7. Theme architecture

A theme is a flat `ThemeDefinition`:

```ts
{
  id: 'argus.dark',
  name: 'Mission Dark',
  mode: 'dark',
  tokens: {
    bg: { base, surface, elevated, input, … },
    text: { primary, secondary, tertiary, muted },
    border: { default, strong, subtle },
    accent: { primary, strong, muted },
    status: { ok, warn, error, info },
    …
  }
}
```

`ThemeManager` flattens the token tree to `--color-<group>-<name>`
custom properties and writes them on `document.documentElement`.
Components never reference colors directly; they use the tokens.
This means theme switching is a CSS-only operation — no React re-render
needed.

Built-in themes ship in `themes.ts` (`DARK_THEME`, `LIGHT_THEME`).
Modules may register their own themes via `core.getServices()
.get(THEME_SERVICE_ID).register(themeDef)` at any time.

The persisted layout stores `{ theme: { themeId } }`. On boot,
`LayoutPersistence.restore()` calls `ensureActive(id)` which
falls back to the default theme if the persisted id is missing.

---

## 8. Validation results

- `npx tsc -b --force` — **0 errors**
- `npx oxlint` — **0 warnings**
- `npx vite build` — **succeeded**, 260.6 kB JS / 25.2 kB CSS (gzipped:
  79.3 kB / 4.9 kB)

---

## 9. Roadmap for M3 (Module Integration)

M3 brings the framework's first real occupant. Recommended sequencing:

1. **Module plugin contract** — define `ModulePlugin` (a `Plugin`
   subclass that exposes dock panels, status channels, commands,
   shortcut scopes, and a route entry). Land this in `src/modules/contract.ts`.
2. **Globe module (foundation)** — CesiumJS viewport, sat-tracking
   status channel, satellite-list dock panel, "Track satellite"
   command. This is the test case for every framework subsystem.
3. **Workspace router** — layered above `<AppLayout>`, switching the
   `<DockLayout>`'s panel bodies and the centre viewport by route.
   Should not require shell changes.
4. **Layout editor** — drag-and-drop rearrange of dock panels and
   floating windows. New commands: `argus.dock.toggle`,
   `argus.dock.float`, `argus.dock.reattach`.
5. **Cloud-sync persistence backend** — drop-in `PersistenceBackend`
   that implements `bucket().get/set/remove` against a remote store.
   `LayoutPersistence` needs zero changes.
6. **Settings module** — a docked panel that lists themes, shortcut
   overrides, notification verbosity, plugin enable/disable.
7. **Telemetry surface** — a `DiagnosticsOverlay` listening to
   `core.getDiagnostics()` snapshots; bound to a new
   `argus.diagnostics.toggle` command and a status-bar click target.
8. **Plugin marketplace scaffolding** — `Plugin.loadFromUrl(url)`,
   `Plugin.author`, signed-manifest verification.

Each item above should land as a single PR-sized increment with
its own validation pass before the next begins.