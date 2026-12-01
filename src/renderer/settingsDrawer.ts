// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The Settings drawer.

import { BACKEND_LABEL } from '../main/types';
import { syncEngineControls, renderAuth, setModel, setStep, resetSteps, setLanguage } from './engines';
import { t } from './i18n';
import { chooseLanguage } from './language';
import { openSetup } from './setupWizard';
import { state } from './state';
import { api, $, dur, errMsg, toast } from './ui';

function openDrawer(open: boolean): void {
  $('#drawer').classList.toggle('hidden', !open);
  $('#backdrop').classList.toggle('hidden', !open);
}

/** One group of settings at a time: the drawer was a single list eleven fields long. */
function showTab(tab: string): void {
  $('#settings-tabs')
    .querySelectorAll<HTMLButtonElement>('button')
    .forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === tab);
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    });
  $('#drawer')
    .querySelectorAll<HTMLElement>(':scope > [data-tab]')
    .forEach((el) => el.classList.toggle('hidden', el.dataset.tab !== tab));
}

/** Opens Settings on one of its tabs: Home sends people here for the engine, the models and efforts, and the language. */
export function openSettings(tab: string): void {
  showTab(tab);
  openDrawer(true);
}

export function bindSettings(): void {
  showTab('engine');
  $('#settings-tabs').addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-tab]');
    if (b) showTab(b.dataset.tab!);
  });
  // A link in an explanation that names another tab takes the person to that tab and the setting it names.
  $('#drawer').addEventListener('click', (ev) => {
    const link = (ev.target as HTMLElement).closest<HTMLElement>('[data-go-tab]');
    if (!link) return;
    showTab(link.dataset.goTab!);
    const target = link.dataset.goField ? document.getElementById(link.dataset.goField) : null;
    target?.closest('.field')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('#btn-settings').addEventListener('click', () => openDrawer(true));
  $('#btn-settings-run').addEventListener('click', () => openDrawer(true));
  $('#btn-settings-project').addEventListener('click', () => openDrawer(true));
  $('#auth-pill').addEventListener('click', () => openDrawer(true));
  $('#btn-drawer-close').addEventListener('click', () => openDrawer(false));
  $('#btn-show-licence').addEventListener('click', () => void api.openDoc('licence').catch((err) => toast(errMsg(err), 'err')));
  $('#btn-show-source').addEventListener('click', () => void api.openSource());
  $('#btn-show-notices').addEventListener('click', () => void api.openDoc('notices').catch((err) => toast(errMsg(err), 'err')));
  $('#backdrop').addEventListener('click', () => openDrawer(false));
  // The key goes to the engine in use: Claude's Anthropic key, Codex's OpenAI key, or the picked OpenCode provider's.
  $('#btn-apikey-save').addEventListener('click', async () => {
    const s = state.settings;
    if (!s) return;
    const input = $<HTMLInputElement>('#apikey');
    const key = input.value.trim() || null;
    if (s.backend === 'opencode' && !key) return;
    try {
      state.settings = await api.saveSettings(
        s.backend === 'codex' ? { codexKey: key } : s.backend === 'opencode' ? { opencodeKey: { provider: $<HTMLSelectElement>('#apikey-provider').value, key } } : { apiKey: key },
      );
      input.value = '';
      renderAuth();
      toast(t(key ? 'toast.keySaved' : 'toast.keyRemoved'));
    } catch (err) {
      toast(errMsg(err), 'err');
    }
  });
  $('#apikey-saved').addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-remove-key]');
    if (!b) return;
    state.settings = await api.saveSettings({ opencodeKey: { provider: b.dataset.removeKey!, key: null } });
    renderAuth();
    toast(t('toast.keyRemoved'));
  });
  $('#settings-model').addEventListener('change', (ev) => void setModel((ev.target as HTMLSelectElement).value));
  $('#settings-translation-model').addEventListener('change', async (ev) => {
    const s = state.settings;
    if (!s) return;
    state.settings = await api.saveSettings({ translationModels: { [s.backend]: (ev.target as HTMLSelectElement).value } });
    syncEngineControls();
  });
  $('#step-table').addEventListener('change', (ev) => {
    const sel = (ev.target as HTMLElement).closest<HTMLSelectElement>('select');
    if (sel) void setStep(sel);
  });
  $('#btn-steps-reset').addEventListener('click', () => void resetSteps());
  $('#settings-language').addEventListener('change', (ev) => void setLanguage((ev.target as HTMLSelectElement).value).then(syncEngineControls));
  $('#settings-review-brief').addEventListener('change', async (ev) => {
    state.settings = await api.saveSettings({ reviewBrief: (ev.target as HTMLInputElement).checked });
  });
  $('#settings-hold').addEventListener('change', async (ev) => {
    state.settings = await api.saveSettings({ holdToSeed: (ev.target as HTMLInputElement).checked });
  });
  $('#settings-pdf-images').addEventListener('change', async (ev) => {
    state.settings = await api.saveSettings({ pdfImages: (ev.target as HTMLInputElement).checked });
  });
  $('#settings-ui-language').addEventListener('change', (ev) => void chooseLanguage((ev.target as HTMLSelectElement).value));
  $('#btn-custom-model').addEventListener('click', async () => {
    const input = $<HTMLInputElement>('#custom-model');
    await setModel(input.value);
    input.value = '';
  });
  $('#btn-setup').addEventListener('click', () => {
    openDrawer(false);
    openSetup();
  });
  $('#btn-engines-refresh').addEventListener('click', async () => {
    const b = $<HTMLButtonElement>('#btn-engines-refresh');
    b.disabled = true;
    b.textContent = t('settings.refreshing');
    try {
      state.engines = await api.getEngines(true);
      syncEngineControls();
      toast(t('toast.enginesRefreshed'));
    } catch (err) {
      toast(errMsg(err), 'err');
    } finally {
      b.disabled = false;
      b.textContent = t('settings.refreshModels');
    }
  });
  $('#btn-engine-test').addEventListener('click', async () => {
    const s = state.settings;
    if (!s) return;
    const out = $('#engine-test-result');
    const b = $<HTMLButtonElement>('#btn-engine-test');
    b.disabled = true;
    out.className = 'hint';
    out.textContent = t('test.asking', { engine: BACKEND_LABEL[s.backend], model: s.models[s.backend] });
    try {
      const r = await api.smokeEngine({ backend: s.backend, model: s.models[s.backend] });
      out.className = `hint ${r.ok ? 'ok' : 'err'}`;
      out.textContent = r.ok ? t('test.ok', { time: dur(r.ms) }) : t('test.failed', { time: dur(r.ms), error: r.error ?? t('test.unexpected', { text: r.text }) });
    } catch (err) {
      out.className = 'hint err';
      out.textContent = errMsg(err);
    } finally {
      b.disabled = false;
    }
  });
  $('#btn-commands-save').addEventListener('click', async () => {
    state.settings = await api.saveSettings({
      commands: { codex: $<HTMLInputElement>('#cmd-codex').value.trim() || 'codex', opencode: $<HTMLInputElement>('#cmd-opencode').value.trim() || 'opencode' },
    });
    toast(t('toast.commandsSaved'));
  });
}

/** Who wrote the app, at the foot of Settings on every tab, with its licence. The names are not translated; the rest is. */
export const COPYRIGHT_HOLDER = 'Dionis Kolaj';

export function renderAbout(): void {
  const v = state.settings?.appVersion;
  $('#about').textContent = `Idea Designer${v ? ` ${v}` : ''} · ${t('about.free')} · AGPL-3.0 · © 2026 ${COPYRIGHT_HOLDER}`;
}
