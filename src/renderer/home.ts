// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The composer on a project's page (seed, starters, Design it), the list of that project's ideas, and Home's tips.

import type { BackendId, Language, OutcomeState, ProjectInfo, RunSummary, Starter } from '../main/types';
import { BACKEND_LABEL } from '../main/types';
import { buddy, statusBuddy } from './buddy';
import { renderRunWith, setBackend } from './engines';
import { t, tn, quoted, type MsgKey } from './i18n';
import { readingHere } from './readingCard';
import { reconvene } from './runActions';
import { statusLabel } from './runHtml';
import { backFromRun, samePath, saveNote } from './projectsView';
import { openRun } from './runView';
import { openSettings } from './settingsDrawer';
import { state } from './state';
import { api, bigWindow, $, esc, when, errMsg, toast, okToInterrupt, showView } from './ui';

/**
 * What the seed says under Recent, one at a time: a new one each time Home is shown, the next one on a click. Short,
 * friendly, and each one true of the app as it is; change a tip when the thing it describes changes.
 */
const TIPS: MsgKey[] = ['tip.1', 'tip.2', 'tip.3', 'tip.4', 'tip.5', 'tip.6', 'tip.7', 'tip.8', 'tip.9', 'tip.11'];
let tip = Math.floor(Math.random() * TIPS.length);

/** Draws the tip that is up, again: its language may have changed. */
export function renderTip(): void {
  $('#home-tip').innerHTML = `${buddy(1, 'idle', 26)}<span><b>${esc(t('tip.label'))}</b> ${esc(t(TIPS[tip]))}</span>`;
}

export function nextTip(): void {
  tip = (tip + 1) % TIPS.length;
  renderTip();
}

/**
 * How many of a project's ideas one page holds. Few enough that the page never grows into a long scroll: 8, and 12
 * in a big window, where the list has a column of its own.
 */
const historyPageSize = (): number => (bigWindow.matches ? 12 : 8);

/** The row of page buttons under a paged list; empty when everything fits on one page. */
export function pagerHtml(current: number, pages: number, from: number, shown: number, total: number): string {
  if (pages <= 1) return '';
  return `<nav class="pager" aria-label="${esc(t('pager.aria'))}">
      <button class="page-btn" data-page="${current - 1}" ${current === 0 ? 'disabled' : ''} aria-label="${esc(t('pager.newer'))}">‹</button>
      ${pageNumbers(pages, current)
        .map((p) => (p === null ? '<span class="gap">…</span>' : `<button class="page-btn${p === current ? ' on' : ''}" data-page="${p}" ${p === current ? 'aria-current="page"' : ''}>${p + 1}</button>`))
        .join('')}
      <button class="page-btn" data-page="${current + 1}" ${current >= pages - 1 ? 'disabled' : ''} aria-label="${esc(t('pager.older'))}">›</button>
      <span class="count">${esc(t('pager.count', { from: from + 1, to: from + shown, total }))}</span>
    </nav>`;
}

/**
 * The page numbers to offer: all of them when there are few, otherwise the first, the last and the ones around the
 * current page, with a null where numbers are left out.
 */
function pageNumbers(pages: number, current: number): (number | null)[] {
  if (pages <= 9) return Array.from({ length: pages }, (_, i) => i);
  const keep = new Set([0, 1, pages - 2, pages - 1, current - 1, current, current + 1].filter((p) => p >= 0 && p < pages));
  const out: (number | null)[] = [];
  let last = -1;
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - last > 1) out.push(null);
    out.push(p);
    last = p;
  }
  return out;
}

/**
 * What came of each idea's design, as a badge on its row (2026-11-19, so the app shows what the website promises):
 * Built and Probably built in green, Started in blue, Not touched in grey, from the project's git history
 * (outcomes.ts). An idea with several designs shows the furthest one; the evidence is on hover. Drawn after the list,
 * since git takes a moment, and only if the same project is still on screen.
 */
let outcomesCache: { path: string; at: number; data: Awaited<ReturnType<typeof api.projectOutcomes>> } | null = null;

async function addOutcomeBadges(list: HTMLElement, projectPath: string): Promise<void> {
  const project = state.project;
  if (!project) return;
  // Working them out reads the git history (a few seconds on a long one): a page turn within a minute reuses them.
  const fresh = outcomesCache && samePath(outcomesCache.path, projectPath) && Date.now() - outcomesCache.at < 60_000;
  const outcomes = fresh ? outcomesCache!.data : await api.projectOutcomes(project).catch(() => []);
  if (!fresh) outcomesCache = { path: projectPath, at: Date.now(), data: outcomes };
  if (!samePath(state.project?.path ?? '', projectPath)) return;
  const order: OutcomeState[] = ['built', 'likely', 'started', 'untouched'];
  const best = new Map<string, { state: OutcomeState; evidence: string; designs: number }>();
  for (const o of outcomes) {
    if (!order.includes(o.state)) continue;
    const cur = best.get(o.runId);
    if (!cur || order.indexOf(o.state) < order.indexOf(cur.state)) best.set(o.runId, { state: o.state, evidence: o.evidence, designs: (cur?.designs ?? 0) + 1 });
    else cur.designs++;
  }
  list.querySelectorAll<HTMLButtonElement>('.history-item').forEach((b) => {
    const o = best.get(b.dataset.id ?? '');
    if (!o || b.querySelector('.oc-badge')) return;
    b.insertAdjacentHTML('beforeend', `<span class="oc-badge outcome-${o.state}" title="${esc(o.evidence)}">${esc(t(`outcome.${o.state}` satisfies MsgKey))}</span>`);
  });
}

export async function renderHistory(): Promise<void> {
  const list = $('#history');
  const project = state.project;
  if (!project) return;
  // A run that only read the project is not an idea; the reading card beside the list stands for it.
  const runs = (await api.listRuns()).filter((r) => samePath(r.project.path, project.path) && !r.readingOnly);
  if (runs.length === 0) {
    list.innerHTML = `<div class="history-empty">${buddy(0, 'idle', 34)}<span>${esc(t('history.empty'))}</span></div>`;
    return;
  }
  const size = historyPageSize();
  const pages = Math.ceil(runs.length / size);
  // A page can vanish under the person when its last run is deleted, or when the window grows and pages get longer.
  state.historyPage = Math.max(0, Math.min(state.historyPage, pages - 1));
  const from = state.historyPage * size;
  const visible = runs.slice(from, from + size);
  const pager = pagerHtml(state.historyPage, pages, from, visible.length, runs.length);
  list.innerHTML =
    visible
      .map(
        (r: RunSummary) => `
      <div class="history-row">
        <button class="history-item" data-id="${esc(r.id)}">
          <span class="hb">${statusBuddy(r.status)}</span>
          <span class="t">${esc(r.title ?? r.idea)}</span>
          <span class="s"><span class="st">${esc(statusLabel(r.status))}</span> · ${esc(when(r.createdAt))} · ${esc(BACKEND_LABEL[r.backend ?? 'claude'])}${r.title ? ` · ${esc(quoted(r.idea))}` : ''}</span>
        </button>
        <button class="history-delete" data-id="${esc(r.id)}" data-idea="${esc(r.title ?? r.idea)}" title="${esc(t('history.delete'))}" aria-label="${esc(t('history.delete'))}">×</button>
      </div>`,
      )
      .join('') + pager;
  list.querySelectorAll<HTMLButtonElement>('.page-btn').forEach((b) =>
    b.addEventListener('click', () => {
      state.historyPage = Number(b.dataset.page) || 0;
      void renderHistory();
    }),
  );
  void addOutcomeBadges(list, project.path);
  list.querySelectorAll<HTMLButtonElement>('.history-delete').forEach((b) =>
    b.addEventListener('click', async () => {
      const id = b.dataset.id ?? '';
      const name = (b.dataset.idea ?? '').slice(0, 120);
      if (!confirm(t('history.deleteConfirm', { name }))) return;
      try {
        await api.deleteRun(id);
        state.briefEdits.delete(id);
        if (state.run?.id === id) state.run = null;
        void renderHistory();
      } catch (err) {
        toast(errMsg(err), 'err');
      }
    }),
  );
  list.querySelectorAll<HTMLButtonElement>('.history-item').forEach((b) =>
    b.addEventListener('click', async () => {
      const loaded = await api.loadRun(b.dataset.id ?? '');
      if (!loaded) return toast(t('history.loadFailed'), 'err');
      // Live when a pipeline in this session still holds it: a run left for Home and reopened keeps its Stop button.
      openRun(loaded.run, loaded.live);
    }),
  );
}

/** True while submit() is locating the project and starting the run. */
let preparing = false;

/**
 * Design it waits while this project is being read out of sight (readingCard.ts): an idea started now would stop the
 * reading. The seed box stays open, so the seed can be written meanwhile.
 */
export function syncGo(): void {
  const go = $<HTMLButtonElement>('#btn-go');
  const reading = readingHere();
  go.disabled = preparing || reading;
  go.textContent = preparing ? t('go.preparing') : reading ? t('go.reading') : t('project.designIt');
  renderRunWith();
}

async function submit(): Promise<void> {
  if (state.busy || !state.settings) return;
  if (readingHere()) return toast(t('go.stillReading'));
  // Ideas are started on the project whose page is open.
  const projectInput = state.project?.source ?? '';
  const idea = $<HTMLTextAreaElement>('#idea').value.trim();
  // What a run uses is chosen in Settings; Home only says what it is.
  let backend: BackendId = state.settings.backend;
  const model = state.settings.models[backend];
  const language: Language = state.settings.language;
  const context = $<HTMLTextAreaElement>('#context').value.trim();
  const hint = $('#project-hint');
  if (!projectInput) {
    hint.textContent = t('go.openFirst');
    hint.className = 'hint err';
    return;
  }
  if (!idea) {
    toast(t('go.typeSeed'), 'err');
    $('#idea').focus();
    return;
  }
  state.busy = true;
  preparing = true;
  syncGo();
  hint.className = 'hint';
  hint.textContent = t('go.locating');
  try {
    const project: ProjectInfo = await api.resolveProject(projectInput);
    hint.className = 'hint ok';
    hint.textContent = t(project.kind === 'github' ? 'go.cloned' : 'go.found', { name: project.name, path: project.path });
    let runModel = model;
    if (project.pdfCount && backend !== 'claude') {
      if (confirm(tn('go.pdfConfirm', project.pdfCount))) {
        await setBackend('claude');
        backend = 'claude';
        runModel = state.settings.models.claude;
      }
    }
    if (!(await okToInterrupt())) return;
    await saveNote();
    // Each step's model and effort come from Settings in main ("Each step").
    await api.startRun({ project, idea, context, backend, model: runModel, language });
  } catch (err) {
    hint.className = 'hint err';
    hint.textContent = errMsg(err);
  } finally {
    state.busy = false;
    preparing = false;
    syncGo();
  }
}

let starters: Starter[] = [];

/**
 * Shows the starter whose text is in the seed box. Once the person edits the text into their own, the menu goes back
 * to "Start from…", so it never claims a seed that is no longer there.
 */
function syncStarterActive(): void {
  const current = $<HTMLTextAreaElement>('#idea').value.trim();
  const i = starters.findIndex((s) => s.text === current);
  $<HTMLSelectElement>('#starter-select').value = i < 0 ? '' : String(i);
}

export async function renderStarters(): Promise<void> {
  const box = $('#starters');
  try {
    starters = await api.listStarters();
  } catch {
    starters = [];
  }
  box.classList.toggle('hidden', starters.length === 0);
  // Grouped in file order; a starter without a group (the older flat file) goes in an unlabelled block.
  const groups: { name?: string; items: number[] }[] = [];
  starters.forEach((s, i) => {
    let g = groups.find((x) => x.name === s.group);
    if (!g) groups.push((g = { name: s.group, items: [] }));
    g.items.push(i);
  });
  const option = (i: number) => {
    const s = starters[i];
    return `<option value="${i}" title="${esc(s.text)}">${esc(s.label)}${s.hint ? ` · ${esc(s.hint)}` : ''}</option>`;
  };
  $('#starter-select').innerHTML =
    `<option value="">${esc(t('project.starterPlaceholder'))}</option>` +
    groups.map((g) => (g.name ? `<optgroup label="${esc(g.name)}">${g.items.map(option).join('')}</optgroup>` : g.items.map(option).join(''))).join('');
  syncStarterActive();
}

function pickStarter(value: string): void {
  const s = starters[Number(value)];
  if (value === '' || !s) return syncStarterActive();
  const idea = $<HTMLTextAreaElement>('#idea');
  idea.value = s.text;
  idea.rows = Math.min(6, Math.max(3, Math.ceil(s.text.length / 90)));
  idea.focus();
  idea.setSelectionRange(idea.value.length, idea.value.length);
  syncStarterActive();
}

export function bindHome(): void {
  $('#idea').addEventListener('input', syncStarterActive);
  $('#starter-select').addEventListener('change', (ev) => pickStarter((ev.target as HTMLSelectElement).value));
  $('#form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    void submit();
  });
  $('#idea').addEventListener('keydown', (ev) => {
    const k = ev as KeyboardEvent;
    if (k.key === 'Enter' && (k.ctrlKey || k.metaKey)) {
      ev.preventDefault();
      void submit();
    }
  });
  $('#btn-context-file').addEventListener('click', async () => {
    try {
      const f = await api.pickContextFile();
      if (!f) return;
      const box = $<HTMLTextAreaElement>('#context');
      // Text already in the box stays; the file is added below it.
      box.value = box.value.trim() ? `${box.value.trim()}\n\n${f.text}` : f.text;
      box.rows = Math.min(14, Math.max(4, box.value.split('\n').length));
      void saveNote();
      toast(t(f.truncated ? 'note.loadedCut' : 'note.loaded', { name: f.name }), f.truncated ? 'err' : 'ok');
    } catch (err) {
      toast(errMsg(err), 'err');
    }
  });
  $('#run-with').addEventListener('click', (ev) => {
    const link = (ev.target as HTMLElement).closest<HTMLElement>('[data-settings-tab]');
    if (link) openSettings(link.dataset.settingsTab!);
  });
  $('#home-tip').addEventListener('click', nextTip);
  // Progress while a folder is located or a repository is fetched: said wherever the person is waiting for it.
  api.onProjectProgress((line) => {
    for (const id of ['#project-hint', '#open-hint']) {
      const hint = $(id);
      hint.className = 'hint';
      hint.textContent = line;
    }
  });
  $('#btn-home').addEventListener('click', () => showView('home'));
  $('#btn-back').addEventListener('click', () => void backFromRun());
  $('#btn-cancel').addEventListener('click', async () => {
    if (state.run && state.active) await api.cancelRun(state.run.id);
  });
  $('#btn-reconvene').addEventListener('click', () => {
    if (state.run) void reconvene(state.run);
  });
}
