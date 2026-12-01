// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Projects: the list on Home, opening a folder, and the project page, which holds the composer, the note the person
// keeps about the project, and the ideas started on it. A project is a folder (src/main/projects.ts); picking one the
// person already has takes them to it.

import type { ProjectSummary } from '../main/types';
import { buddy, statusBuddy } from './buddy';
import { pagerHtml } from './home';
import { t, tn, quoted } from './i18n';

import { renderReading } from './readingCard';
import { state } from './state';
import { api, bigWindow, $, esc, when, errMsg, toast, showView } from './ui';

/**
 * Projects on one page of Home: few enough that the column beside the composer never scrolls (the author asked for it
 * shorter). 5, and 10 in a big window, where they stand in two columns.
 */
const projectsPageSize = (): number => (bigWindow.matches ? 10 : 5);

/** Two spellings of one folder: slashes either way, any case (the app runs on Windows). */
export function samePath(a: string, b: string): boolean {
  const norm = (p: string): string => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  return norm(a) === norm(b);
}

function cardHtml(p: ProjectSummary): string {
  const plant = p.last ? statusBuddy(p.last.status, 26) : buddy(0, 'idle', 26);
  const count = p.ideas === 0 ? t('projects.noIdeas') : `${tn('projects.ideas', p.ideas)}${p.designed ? ` · ${t('projects.designed', { n: p.designed })}` : ''}`;
  // The folder is on hover: the column beside the composer is narrow.
  return `
    <div class="project-row">
      <button class="project-card" data-path="${esc(p.path)}" title="${esc(p.source)}">
        <span class="pb">${plant}</span>
        <span class="pn">${esc(p.name)}</span>
        <span class="ps">${esc(count)} · ${esc(when(p.touchedAt))}</span>
        <span class="pl">${esc(p.last ? quoted(p.last.title) : t('projects.firstSeed'))}</span>
      </button>
      <button class="history-delete" data-path="${esc(p.path)}" title="${esc(t('projects.removeTitle'))}" aria-label="${esc(t('projects.removeAria'))}">×</button>
    </div>`;
}

/** Home: every project, the one touched last first. */
export async function renderProjects(): Promise<void> {
  const box = $('#projects');
  try {
    state.projects = await api.listProjects();
  } catch (err) {
    box.innerHTML = `<div class="hint err">${esc(errMsg(err))}</div>`;
    return;
  }
  const n = state.projects.length;
  $('#projects-count').textContent = n > 1 ? t('projects.count', { n }) : '';
  if (n === 0) {
    box.innerHTML = `<div class="history-empty">${buddy(0, 'idle', 34)}<span>${esc(t('projects.empty'))}</span></div>`;
    return;
  }
  const size = projectsPageSize();
  const pages = Math.ceil(n / size);
  // A page can vanish under the person when its last project is removed, or when the window grows and pages get longer.
  state.projectsPage = Math.max(0, Math.min(state.projectsPage, pages - 1));
  const from = state.projectsPage * size;
  const visible = state.projects.slice(from, from + size);
  box.innerHTML = visible.map(cardHtml).join('') + pagerHtml(state.projectsPage, pages, from, visible.length, n);
  box.querySelectorAll<HTMLButtonElement>('.page-btn').forEach((b) =>
    b.addEventListener('click', () => {
      state.projectsPage = Number(b.dataset.page) || 0;
      void renderProjects();
    }),
  );
  box.querySelectorAll<HTMLButtonElement>('.project-card').forEach((b) =>
    b.addEventListener('click', () => {
      const p = state.projects.find((x) => samePath(x.path, b.dataset.path ?? ''));
      if (p) showProject(p);
    }),
  );
  box.querySelectorAll<HTMLButtonElement>('.history-delete').forEach((b) =>
    b.addEventListener('click', async () => {
      const p = state.projects.find((x) => samePath(x.path, b.dataset.path ?? ''));
      if (!p) return;
      const ideas = p.ideas ? tn('projects.removeIdeas', p.ideas) : t('projects.removeNoIdeas');
      if (!confirm(t('projects.removeConfirm', { name: p.name, ideas }))) return;
      try {
        await api.deleteProject(p.path);
        if (state.project && samePath(state.project.path, p.path)) state.project = null;
        void renderProjects();
      } catch (err) {
        toast(errMsg(err), 'err');
      }
    }),
  );
}

/** The project page: its name, its note in the composer, its ideas beside it. */
export function showProject(p: ProjectSummary): void {
  state.project = p;
  state.historyPage = 0;
  $('#project-name').textContent = p.name;
  $('#project-source').textContent = p.source;
  $('#project-source').title = p.source;
  $<HTMLTextAreaElement>('#context').value = p.note;
  const hint = $('#project-hint');
  hint.className = 'hint';
  hint.textContent = '';
  showView('project');
}

/** Keeps what is in the note box with the project, so it is there for the next idea and the next launch. */
export async function saveNote(): Promise<void> {
  const p = state.project;
  if (!p) return;
  const note = $<HTMLTextAreaElement>('#context').value.trim();
  if (note === p.note) return;
  p.note = note;
  await api.setProjectNote({ path: p.path, name: p.name, source: p.source, kind: p.kind }, note).catch((err) => toast(errMsg(err), 'err'));
}

async function openByInput(): Promise<void> {
  const input = $<HTMLInputElement>('#open-input');
  const hint = $('#open-hint');
  const value = input.value.trim();
  if (!value) {
    hint.className = 'hint err';
    hint.textContent = t('open.choose');
    return;
  }
  const go = $<HTMLButtonElement>('#btn-open');
  go.disabled = true;
  go.textContent = t('open.opening');
  hint.className = 'hint';
  hint.textContent = t('go.locating');
  try {
    const { project, existed } = await api.openProject(value);
    await renderProjects();
    const p = state.projects.find((x) => samePath(x.path, project.path)) ?? { path: project.path, name: project.name, source: project.source, kind: project.kind, note: '', ideas: 0, designed: 0, touchedAt: new Date().toISOString() };
    // The same folder is the same project: no second copy, the person is taken to the one they have.
    if (existed) toast(t('open.existed', { name: p.name }), 'ok', 6000);
    input.value = '';
    hint.className = 'hint';
    hint.textContent = t('home.openHint');
    showProject(p);
  } catch (err) {
    hint.className = 'hint err';
    hint.textContent = errMsg(err);
  } finally {
    go.disabled = false;
    go.textContent = t('home.open');
  }
}

/** Back from a run goes to the project the run belongs to, not all the way Home. */
export async function backFromRun(): Promise<void> {
  const run = state.run;
  if (!run) return showView('home');
  if (state.project && samePath(state.project.path, run.project.path)) return showView('project');
  try {
    state.projects = await api.listProjects();
  } catch {
    return showView('home');
  }
  const p = state.projects.find((x) => samePath(x.path, run.project.path));
  if (p) showProject(p);
  else showView('home');
}

export function bindProjects(): void {
  $('#open-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    void openByInput();
  });
  // Choosing a folder in the dialog is the decision to open it.
  $('#btn-browse').addEventListener('click', async () => {
    const p = await api.pickFolder();
    if (!p) return;
    $<HTMLInputElement>('#open-input').value = p;
    void openByInput();
  });
  $('#btn-project-back').addEventListener('click', () => showView('home'));
  $('#btn-project-docs').addEventListener('click', async () => {
    const p = state.project;
    if (!p) return;
    try {
      if (!(await api.openProjectDocuments({ path: p.path, name: p.name }))) toast(t('docs.none'));
    } catch (err) {
      toast(errMsg(err), 'err');
    }
  });
  // A reading is reused only with the note it was made with, so the card says what a changed note means.
  $('#context').addEventListener('change', () => void saveNote().then(renderReading));
}
