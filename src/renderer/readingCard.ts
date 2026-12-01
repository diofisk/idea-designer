// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The reading card on a project's page (2026-11-11, the author: "keep the project on the right … the last read + the
// changes done in the project, … a green button if it was approved or else you have the reread button"). It says what
// the next idea will start from: the reading of the whole project, whether the person checked it, and what changed
// since. Nothing it shows costs anything (git and the saved runs, `project:reading`); only Read again starts a step.
// That step works out of sight (2026-11-17, the author: "read it silently and when loaded the user can use the
// prompt"): the person stays on the page, the card says how far the reading is, and Design it waits for it.

import type { ProjectInfo, ProjectReading, RunEvent, RunRecord } from '../main/types';
import { BACKEND_LABEL } from '../main/types';
import { syncGo } from './home';
import { t, tn, quoted } from './i18n';
import { narrate } from './narrate';
import { samePath, saveNote } from './projectsView';
import { openRun } from './runView';
import { state, modelLabel } from './state';
import { api, $, esc, when, errMsg, toast, okToInterrupt } from './ui';

/** The changed files named on the card; the rest are counted. */
const NAMED_FILES = 3;

function fileList(files: string[]): string {
  const names = files.slice(0, NAMED_FILES).map((f) => `<code>${esc(f.split('/').pop())}</code>`);
  const more = files.length - NAMED_FILES;
  return more > 0 ? t('reading.andMoreHtml', { names: names.join(', '), n: more }) : names.join(', ');
}

/** A seed named on the card: its first words, without its closing full stop. */
function short(seed: string): string {
  const s = seed.trim().replace(/[.!?]+$/, '');
  return s.length > 60 ? `${s.slice(0, 60).replace(/\s+\S*$/, '')}…` : s;
}

/** What changed since the reading. Markup: the files are named in <code>. */
function changedLine(r: ProjectReading): string {
  if (!r.changes) return esc(t('reading.noGit'));
  const n = r.changes.files.length;
  if (n === 0) return esc(t('reading.unchanged'));
  return tn('reading.changedHtml', n, { files: fileList(r.changes.files) });
}

/** The badge, the lines under it and the buttons, for each state the reading can be in. */
function cardBody(r: ProjectReading | null): string {
  const title = esc(t('reading.title'));
  const readAgain = (primary: boolean, label = t('reading.readAgain')) =>
    `<button type="button" class="${primary ? 'primary' : 'ghost'} small" id="btn-read-again" title="${esc(t('reading.readAgainTitle'))}">${esc(label)}</button>`;
  const open = (label = t('reading.open'), primary = false) => `<button type="button" class="${primary ? 'primary' : 'ghost'} small" id="btn-open-reading">${esc(label)}</button>`;
  if (!r) {
    return `<div class="reading-top"><h2>${title}</h2></div>
      <p>${esc(t('reading.notRead'))}</p>
      <div class="row wrap">${readAgain(false, t('reading.readNow'))}</div>`;
  }
  const by = esc(t('reading.readBy', { when: when(r.readAt), engine: BACKEND_LABEL[r.backend], model: modelLabel(r.backend, r.model) }));
  const top = (badge: string, cls: 'ok' | 'warn') => `<div class="reading-top"><h2>${title}</h2><span class="reading-badge ${cls}">${esc(badge)}</span></div><p class="reading-by">${by}</p>`;

  if (r.waiting) {
    return `${top(t('status.awaiting_brief'), 'warn')}
      <p>${esc(t('reading.checkOnce'))}</p>
      <div class="row wrap">${open(t('reading.checkIt'), true)}${readAgain(false)}</div>`;
  }
  if (r.reused) {
    const changed = `${changedLine(r)} ${esc(t(r.changes?.files.length ? 'reading.nextReusesFiles' : 'reading.nextReuses'))}`;
    if (r.checked) {
      return `${top(t('reading.badgeChecked'), 'ok')}<p>${changed}</p><div class="row wrap">${open()}${readAgain(false)}</div>`;
    }
    const why = esc(t(state.settings?.reviewBrief ? 'reading.willStop' : 'reading.checkOff'));
    return `${top(t('reading.badgeUnchecked'), 'warn')}<p>${changed} ${why}</p><div class="row wrap">${open()}${readAgain(false)}</div>`;
  }
  // The badge, and the line under it as markup.
  const reason: Record<NonNullable<ProjectReading['why']>, [string, string]> = {
    changed: [t(r.changes ? 'reading.badgeChanged' : 'reading.badgeOld'), `${changedLine(r)} ${esc(t('reading.whyChanged'))}`],
    note: [t('reading.badgeNote'), esc(t('reading.whyNote'))],
    seed: [t('reading.badgeSeed'), esc(t('reading.whySeed', { seed: quoted(short(r.seed ?? '')) }))],
    older: [t('reading.badgeOlder'), esc(t('reading.whyOlder'))],
  };
  const [badge, text] = reason[r.why ?? 'changed'];
  return `${top(badge, 'warn')}<p>${text}</p><div class="row wrap">${readAgain(true)}${open()}</div>`;
}

/** True while the project whose page is open is being read out of sight. */
export function readingHere(): boolean {
  return Boolean(state.reading && state.project && samePath(state.reading.path, state.project.path));
}

/** The card while the project is being read: what it is doing now, a way to watch it, and Stop. */
function readingNowHtml(reading: NonNullable<typeof state.reading>): string {
  const off = reading.runId ? '' : ' disabled';
  return `<div class="reading-top"><h2>${esc(t('reading.title'))}</h2><span class="reading-badge work"><span class="spinner"></span>${esc(t('reading.badgeNow'))}</span></div>
    <p>${t('reading.nowHtml')}</p>
    <p class="reading-now" id="reading-now">${esc(reading.line)}</p>
    <div class="row wrap">
      <button type="button" class="ghost small" id="btn-reading-watch" title="${esc(t('reading.watchTitle'))}"${off}>${esc(t('reading.watch'))}</button>
      <button type="button" class="ghost small" id="btn-reading-stop" title="${esc(t('reading.stopTitle'))}"${off}>${esc(t('common.stop'))}</button>
    </div>`;
}

async function openReading(runId: string): Promise<void> {
  const loaded = await api.loadRun(runId);
  if (!loaded) return toast(t('reading.loadFailed'), 'err');
  openRun(loaded.run, loaded.live);
}

/** Which reading the card is about, so a late answer for another project is dropped. */
let drawn = '';

export async function renderReading(): Promise<void> {
  const p = state.project;
  const box = $('#reading');
  if (!p) return;
  syncGo();
  const key = p.path;
  drawn = key;
  const reading = state.reading;
  if (reading && readingHere()) {
    box.className = 'reading-card';
    box.innerHTML = readingNowHtml(reading);
    document.getElementById('btn-reading-watch')?.addEventListener('click', () => void openReading(reading.runId));
    document.getElementById('btn-reading-stop')?.addEventListener('click', (ev) => {
      (ev.target as HTMLButtonElement).disabled = true;
      api.cancelRun(reading.runId).catch((err) => toast(errMsg(err), 'err'));
    });
    return;
  }
  const note = $<HTMLTextAreaElement>('#context').value.trim();
  let r: ProjectReading | null;
  try {
    r = await api.projectReading({ path: p.path, name: p.name, source: p.source, kind: p.kind }, note);
  } catch (err) {
    if (drawn === key && !readingHere()) box.innerHTML = `<div class="hint err">${esc(errMsg(err))}</div>`;
    return;
  }
  // A reading that started while this answer was on its way keeps the card.
  if (drawn !== key || readingHere()) return;
  const failed = state.readingFailed && samePath(state.readingFailed.path, p.path) ? state.readingFailed : null;
  const failedHtml = failed
    ? `<p class="hint err">${esc(t('reading.lastFailed', { message: failed.message }))}</p><div class="row wrap"><button type="button" class="ghost small" id="btn-reading-failed">${esc(t('reading.seeWhat'))}</button></div>`
    : '';
  box.innerHTML = cardBody(r) + failedHtml;
  box.className = `reading-card${r?.reused && r.checked && !r.waiting ? ' good' : ''}`;
  document.getElementById('btn-open-reading')?.addEventListener('click', () => {
    if (r) void openReading(r.runId);
  });
  document.getElementById('btn-reading-failed')?.addEventListener('click', () => {
    if (failed) void openReading(failed.runId);
  });
  document.getElementById('btn-read-again')?.addEventListener('click', (ev) => void readAgain(ev.target as HTMLButtonElement));
}

async function readAgain(button: HTMLButtonElement): Promise<void> {
  const p = state.project;
  if (!p || state.busy) return;
  if (!(await okToInterrupt())) return;
  state.busy = true;
  button.disabled = true;
  button.textContent = t('reading.starting');
  try {
    const project: ProjectInfo = await api.resolveProject(p.source);
    await saveNote();
    // Set before the call: the 'started' event arrives before it returns, and must find a reading expected here.
    state.reading = { runId: '', path: project.path, line: '' };
    state.readingFailed = null;
    await api.readProject({ project, note: $<HTMLTextAreaElement>('#context').value.trim() });
  } catch (err) {
    state.reading = null;
    toast(errMsg(err), 'err');
    void renderReading();
  } finally {
    state.busy = false;
  }
}

/** The reading asked for on a project's page has started: the window stays where it is and the card takes over. */
export function readingStarted(run: RunRecord): void {
  if (!state.reading) return;
  state.reading.runId = run.id;
  void renderReading();
}

/** Counts the lines said, only so the narrator varies its wording. */
let said = 0;

/** What the reading out of sight reports: its newest line goes on the card, and its end gives the page back. */
export function onReadingEvent(e: Exclude<RunEvent, { type: 'started' }>): void {
  const reading = state.reading;
  if (!reading) return;
  if (e.type === 'activity' && e.kind === 'tool') {
    reading.line = narrate(e.kind, e.text, said++);
    const now = document.getElementById('reading-now');
    if (now) now.textContent = reading.line;
    return;
  }
  if (e.type === 'error') {
    reading.error = e.message;
    return;
  }
  if (e.type !== 'status' || e.status === 'running' || e.status === 'preparing') return;
  state.reading = null;
  // A reading the person went to watch ends on the run screen, which says so itself.
  const watched = state.run?.id === e.runId;
  const onRunScreen = watched && !$('#view-run').classList.contains('hidden');
  if (e.status === 'failed') {
    state.readingFailed = { runId: e.runId, path: reading.path, message: reading.error ?? t('reading.failedDefault') };
    if (!watched) toast(t('reading.failedToast', { message: state.readingFailed.message }), 'err');
  } else if (e.status !== 'cancelled' && !onRunScreen) {
    toast(t('reading.doneToast'));
  }
  void renderReading();
}
