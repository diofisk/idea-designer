// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The language of the app, chosen in the setup wizard and in the head of Settings (2026-11-18). Changing it redraws
// the window where it stands: nothing is reloaded, so an open run, a half-written note and the Activity log stay
// (lines already in the log keep the language they were said in).

import { UI_LANGUAGES, type UiLanguage } from '../main/types';
import { syncEngineControls } from './engines';
import { renderHistory, renderStarters, renderTip, syncGo } from './home';
import { setUiLanguage } from './i18n';
import { renderLimits } from './limitsDialog';
import { renderProjects } from './projectsView';
import { renderReading } from './readingCard';
import { renderRun } from './runView';
import { renderAbout } from './settingsDrawer';
import { renderSetup } from './setupWizard';
import { state } from './state';
import { api, $, applyStaticText } from './ui';

const shown = (view: string): boolean => !$(view).classList.contains('hidden');

/**
 * Puts the window in a language: the page's own markup, then everything drawn from code. `redraw` false leaves the
 * screen in view alone, for the first call at launch, before any screen is shown.
 */
export function showLanguage(code: UiLanguage, redraw = true): void {
  setUiLanguage(code);
  applyStaticText();
  syncEngineControls();
  syncGo();
  renderTip();
  renderSetup();
  renderAbout();
  renderLimits();
  void renderStarters();
  if (!redraw) return;
  if (shown('#view-home')) void renderProjects();
  if (shown('#view-project')) {
    void renderHistory();
    void renderReading();
  }
  if (shown('#view-run')) renderRun();
}

/** The person picked a language: it is saved, and the window changes at once. */
export async function chooseLanguage(code: string): Promise<void> {
  if (!UI_LANGUAGES.includes(code as UiLanguage)) return;
  state.settings = await api.saveSettings({ uiLanguage: code as UiLanguage });
  showLanguage(state.settings.uiLanguage);
}
