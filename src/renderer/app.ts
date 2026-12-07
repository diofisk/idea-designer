// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Entry point of the window.

import { buddy } from './buddy';
import { syncEngineControls } from './engines';
import { renderHistory, bindHome } from './home';
import { showLanguage } from './language';
import { bindLimits } from './limitsDialog';
import { bindProjects, renderProjects, showProject } from './projectsView';
import { renderReading } from './readingCard';
import { bindLiveSelection, onRunEvent, openRun, toggleActivity } from './runView';
import { bindSeedPlay, demoSeed } from './seedPlay';
import { bindSettings } from './settingsDrawer';
import { bindSetup, openSetup, refreshSetup } from './setupWizard';
import { state } from './state';
import { api, bigWindow, $, toast, showView } from './ui';

async function init(): Promise<void> {
  state.settings = await api.getSettings();
  if (state.settings.lastIdea) $<HTMLTextAreaElement>('#idea').value = state.settings.lastIdea;
  // Nothing on the page has text until this: its own markup, the settings controls, the starters.
  showLanguage(state.settings.uiLanguage, false);
  bindHome();
  bindSettings();
  bindSetup();
  bindProjects();
  bindLimits();
  // For the self-check flags in main.ts (--open-run): opens a run without going through the lists.
  (window as unknown as { ideaSelfCheck: unknown }).ideaSelfCheck = {
    openRun: async (id: string) => {
      const loaded = await api.loadRun(id);
      if (loaded) openRun(loaded.run, loaded.live);
    },
    openProject: async (name: string) => {
      await renderProjects();
      const p = state.projects.find((x) => x.name === name);
      if (p) showProject(p);
    },
    // --demo-reading: the open project's page as it looks while the project is read out of sight; nothing runs.
    demoReading: () => {
      if (!state.project) return;
      state.reading = { runId: 'demo', path: state.project.path, line: 'Having a look at the rules of play.' };
      void renderReading();
    },
    // --demo-seed: the toy under the open run, the seed in mid-air over the page; nothing runs.
    demoSeed: () => demoSeed($('#wait-play')),
  };
  $('#btn-activity').addEventListener('click', toggleActivity);
  // The seed, wherever it is always the same one: in the top bar, as a seed on Home, as a sprout in the wizard.
  $('#brand-buddy').innerHTML = buddy(2, 'idle', 22);
  $('#hero-buddy').innerHTML = buddy(0, 'idle', 60);
  $('#setup-buddy').innerHTML = buddy(1, 'idle', 26);
  bindSeedPlay();
  bindLiveSelection();
  // The paged lists hold more in a big window: when the window becomes one, or stops being one, the list in view is redrawn.
  bigWindow.addEventListener('change', () => {
    if (!$('#view-home').classList.contains('hidden')) void renderProjects();
    if (!$('#view-project').classList.contains('hidden')) void renderHistory();
  });
  if (state.settings.needsSetup) openSetup();
  api.onRunEvent(onRunEvent);
  api.onEnginesUpdated((engines) => {
    state.engines = engines;
    syncEngineControls();
    void refreshSetup(false);
  });
  showView('home');
  void api
    .startupNotices()
    .then((notices) => {
      if (notices.length) toast(notices.join('\n\n'), 'err', 20000);
    })
    .catch(() => {});
  void api
    .getEngines(false)
    .then((engines) => {
      state.engines = engines;
      syncEngineControls();
      return refreshSetup(false);
    })
    .catch(() => {});
}

void init();
