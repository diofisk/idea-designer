// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Setting up the engines from inside the app: the wizard that opens on a first launch, and the Install and Sign in
// buttons it shares with the engine list in Settings. Nothing is installed from here directly: a button asks the
// main process to open a terminal window with the engine's own command, and the states are read again when the
// person comes back. The Windows installer offers the same tools on its own page (build/installer.nsh).

import type { BackendId, SetupAction, SetupStatus } from '../main/types';
import { BACKEND_LABEL } from '../main/types';
import { setLanguage, syncEngineControls } from './engines';
import { chooseLanguage } from './language';
import { t, type MsgKey } from './i18n';
import { state } from './state';
import { api, $, esc, errMsg, toast } from './ui';

let picked: BackendId | null = null;
let checking = false;
let note = '';

const isOpen = (): boolean => !$('#setup').classList.contains('hidden');
const drawerOpen = (): boolean => !$('#drawer').classList.contains('hidden');

function badge(s: SetupStatus): { text: string; cls: string } {
  if (s.ready) return { text: t('badge.ready'), cls: 'ok' };
  if (s.installed) return { text: t('badge.signIn'), cls: 'warn' };
  return { text: t('badge.notInstalled'), cls: '' };
}

/** The Install or Sign in button an engine needs now, with the command it runs; '' when it needs neither. */
export function setupButtons(s: SetupStatus, optional = false): string {
  const engine = BACKEND_LABEL[s.backend];
  const act = (action: SetupAction, text: string, disabled = false): string =>
    `<button type="button" class="ghost small setup-act" data-backend="${s.backend}" data-action="${action}" ${disabled ? 'disabled' : ''}>${esc(text)}</button>`;
  let button = '';
  let runs = '';
  const installRuns = (): string => t('setup.installRunsHtml', { command: `<code>${esc(s.installCommand)}</code>` });
  const signInRuns = (): string => t('setup.signInRunsHtml', { command: `<code>${esc(s.loginCommand)}</code>` });
  if (!s.installed && !(s.ready && !optional)) {
    button = act('install', t('setup.install', { engine }), s.needsNode);
    runs = installRuns();
  } else if (s.installed && s.signedIn === false) {
    button = act('login', t('setup.signInTo', { engine }));
    runs = signInRuns();
  } else if (s.installed && s.signedIn === null && optional) {
    button = act('login', t('setup.signInOther'));
    runs = signInRuns();
  }
  if (!button) return '';
  const node = s.needsNode ? ` ${t('setup.needsNodeHtml', { link: '<a href="https://nodejs.org/en/download">', '/link': '</a>' })}` : '';
  return `<div class="row wrap setup-run">${button}<div class="hint">${runs}${node}</div></div>`;
}

function rowHtml(s: SetupStatus): string {
  const b = badge(s);
  return `
    <div class="setup-row ${s.ready ? 'ready' : ''} ${picked === s.backend ? 'picked' : ''}">
      <div class="setup-head">
        <label class="setup-pick">
          <input type="radio" name="setup-engine" value="${s.backend}" ${s.ready ? '' : 'disabled'} ${picked === s.backend ? 'checked' : ''}>
          <b>${esc(BACKEND_LABEL[s.backend])}</b>${s.backend === 'claude' ? `<span class="tag">${esc(t('setup.recommended'))}</span>` : ''}
        </label>
        <span class="badge ${b.cls}">${esc(b.text)}</span>
      </div>
      <div class="setup-detail">${esc(t(`setup.detail.${s.detailId}` satisfies MsgKey, { engine: BACKEND_LABEL[s.backend] }))}${s.version ? ` <span class="hint">${esc(s.version)}</span>` : ''}</div>
      <div class="hint">${esc(t(`setup.needs.${s.backend}` satisfies MsgKey))}</div>
      ${setupButtons(s, true)}
    </div>`;
}

/** Draws the wizard again, as after a change of language. Nothing happens while it is closed. */
export function renderSetup(): void {
  if (isOpen()) render();
}

function render(): void {
  const rows = $('#setup-rows');
  if (!state.setup) rows.innerHTML = `<div class="hint">${esc(t('setup.looking'))}</div>`;
  else rows.innerHTML = state.setup.map(rowHtml).join('');
  $('#setup-note').textContent = note;
  const check = $<HTMLButtonElement>('#btn-setup-check');
  check.disabled = checking;
  check.textContent = t(checking ? 'setup.checking' : 'setup.checkAgain');
  const ready = Boolean(state.setup?.some((s) => s.backend === picked && s.ready));
  $('#btn-setup-done').textContent = ready ? t('setup.use', { engine: BACKEND_LABEL[picked!] }) : t('setup.skip');
}

/**
 * Reads what is installed and signed in, for the wizard and for the engine list in Settings. `rescan` looks at the
 * machine again; without it the main process answers from its last look.
 */
export async function refreshSetup(rescan: boolean): Promise<void> {
  if (checking) return;
  checking = true;
  if (isOpen()) render();
  try {
    state.setup = await api.setupStatus(rescan);
    // The engine the person uses stays picked while it is ready; otherwise the first ready one.
    const ok = (id: BackendId | null | undefined): boolean => Boolean(state.setup?.some((s) => s.backend === id && s.ready));
    if (!ok(picked)) picked = ok(state.settings?.backend) ? state.settings!.backend : (state.setup.find((s) => s.ready)?.backend ?? null);
  } catch (err) {
    note = errMsg(err);
  } finally {
    checking = false;
    syncEngineControls();
    if (isOpen()) render();
  }
}

/** Opens the terminal for one engine's install or sign-in. */
export async function runSetup(backend: BackendId, action: SetupAction): Promise<void> {
  const opened = t('setup.terminalOpened', { engine: BACKEND_LABEL[backend] });
  try {
    await api.setupRun(backend, action);
    note = opened;
    if (!isOpen()) toast(opened, 'ok', 9000);
  } catch (err) {
    note = errMsg(err);
    if (!isOpen()) toast(note, 'err');
  }
  if (isOpen()) render();
}

async function done(): Promise<void> {
  const ready = state.setup?.find((s) => s.backend === picked && s.ready);
  // Without an engine ready the wizard is only put away: it opens again at the next launch.
  if (ready) {
    state.settings = await api.saveSettings({ backend: ready.backend, setupDone: true });
    syncEngineControls();
  }
  $('#setup').classList.add('hidden');
}

export function openSetup(): void {
  note = '';
  $('#setup').classList.remove('hidden');
  render();
  void refreshSetup(true);
}

export function bindSetup(): void {
  $('#btn-setup-check').addEventListener('click', () => void refreshSetup(true));
  $('#btn-setup-done').addEventListener('click', () => void done());
  // The same buttons live in the wizard's rows and in the engine list of Settings.
  for (const id of ['#setup-rows', '#engines']) {
    $(id).addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('.setup-act');
      if (!b || b.disabled) return;
      ev.preventDefault();
      void runSetup(b.dataset.backend as BackendId, b.dataset.action as SetupAction);
    });
  }
  $('#setup-rows').addEventListener('change', (ev) => {
    const r = ev.target as HTMLInputElement;
    if (r.name !== 'setup-engine') return;
    picked = r.value as BackendId;
    render();
  });
  // The two languages at the top of the wizard: the app's, which changes the window at once, and the results'.
  $('#setup-ui-language').addEventListener('change', (ev) => void chooseLanguage((ev.target as HTMLSelectElement).value));
  $('#setup-language').addEventListener('change', (ev) => void setLanguage((ev.target as HTMLSelectElement).value).then(syncEngineControls));
  // Coming back from the terminal or the browser is the moment something may have changed.
  window.addEventListener('focus', () => {
    if (isOpen() || drawerOpen()) void refreshSetup(true);
  });
}
