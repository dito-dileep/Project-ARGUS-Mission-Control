import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@styles/tokens.css';
import '@styles/glass.css';
import '@styles/base.css';
import '@styles/motion.css';

import { installCore, shutdownCore } from '@core/index';
import type { CoreEngine } from '@core/index';
import { bootstrapFramework, buildBuiltInCommands } from '@app/bootstrap';
import { THEME_SERVICE_ID } from '@theme/theme-plugin';
import type { ThemeManager } from '@theme/theme-manager';
import { LayoutPersistence } from '@persistence/layout-persistence';
import { PERSISTENCE_SERVICE_ID } from '@persistence/persistence-plugin';
import type { PersistenceService } from '@persistence/types';
import { asEventName } from '@core/ids';

import App from './App';

// Install the ARGUS core engine before mounting React so that any
// component calling `useCore()` during its first render can resolve
// the singleton.
const core: CoreEngine = installCore();

// --------------------------------------------------------------------------
// Framework bootstrap
// --------------------------------------------------------------------------
// Theme commands run after plugins start (we resolve the ThemeManager
// from the service registry inside each handler), so there's no
// ordering trap with this layer. Built-in commands publish bus events
// that the React shell picks up; nothing here touches React state.

const builtInCommands = buildBuiltInCommands({
  openPalette: () => {
    core.getEventBus().publish(asEventName('palette:opened'), undefined);
  },
  switchTheme: (themeId) => {
    const themes = core.getServices().get<ThemeManager>(THEME_SERVICE_ID);
    themes?.activate(themeId as never);
  },
  cycleTheme: () => {
    const themes = core.getServices().get<ThemeManager>(THEME_SERVICE_ID);
    if (!themes) return;
    const next = themes.getActiveId() === 'argus.dark' ? 'argus.light' : 'argus.dark';
    themes.activate(next as never);
  },
  showAbout: () => {
    core.getEventBus().publish(asEventName('about:open'), undefined);
  },
  toggleNotifications: () => {
    core.getEventBus().publish(asEventName('notification:clear-all'), undefined);
  },
  resetLayout: () => {
    core.getEventBus().publish(asEventName('layout:reset'), undefined);
  },
});

void bootstrapFramework(core, builtInCommands).then(() => {
  // After the framework is up, attempt to restore the saved layout.
  // Persistence is a soft feature: failure here never blocks the UI.
  const persistence = core.getServices().get<PersistenceService>(PERSISTENCE_SERVICE_ID);
  if (persistence) {
    const layout = new LayoutPersistence({
      logger: core.getLogger(),
      persistence,
    });
    layout.restore(core);
  }
});

const container = document.getElementById('root');
if (!container) {
  throw new Error('ARGUS: missing #root container element.');
}

// Gracefully stop plugins and clear the bus on application unload.
window.addEventListener('beforeunload', () => {
  void shutdownCore();
});

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
