// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Small helpers every screen uses: the bridge to the main process, element lookup, escaping, formatting, the toast.

import DOMPurify from 'dompurify';
import { t, uiLanguage, type MsgKey } from './i18n';
import { markdownToHtml, PURIFY_CONFIG } from './markdown';
import type { StepStats } from '../main/types';
import type { IdeaApi } from '../preload/api';
import { renderHistory, nextTip } from './home';
import { renderProjects } from './projectsView';
import { renderReading } from './readingCard';

declare global {
  interface Window {
    idea: IdeaApi;
  }
}

export const api = window.idea;

/**
 * A big window, as when it is maximized on a large screen. styles.css lays every screen out wider under this same
 * query, and the paged lists hold more rows while it matches: change both together.
 */
export const bigWindow = window.matchMedia('(min-width: 1800px) and (min-height: 960px)');

export function $<T extends HTMLElement = HTMLElement>(sel: string): T {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`missing element ${sel}`);
  return el;
}

/** A small folder, drawn in the colour of the text around it: the mark of every button that opens the documents. */
export function folderIcon(): string {
  return '<svg class="folder-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M2.5 5.5a2 2 0 0 1 2-2h3.2l1.8 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M2.5 8.5h15" stroke="currentColor" stroke-width="1.6"/></svg>';
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

/** Markdown the app did not write (model output): raw HTML is shown as text, then the result is sanitised. See markdown.ts. */
export function md(s: string): string {
  return DOMPurify.sanitize(markdownToHtml(s), PURIFY_CONFIG);
}

export function money(n: number): string {
  return `$${n.toFixed(2)}`;
}

export function dur(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

export function tokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k tok` : `${n} tok`;
}

export function fmtStats(s: StepStats): string {
  if (s.costUsd > 0) return money(s.costUsd);
  const t = (s.inputTokens ?? 0) + (s.outputTokens ?? 0);
  return t > 0 ? tokens(t) : '';
}

/**
 * The locale dates are written in: the app's language, in the system's own regional habits when the system speaks
 * that language too (English on a British system keeps "18 Nov, 21:44", not the American form).
 */
function dateLocale(): string {
  const system = navigator.language || '';
  return system.split('-')[0].toLowerCase() === uiLanguage().split('-')[0].toLowerCase() ? system : uiLanguage();
}

export function when(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(dateLocale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function errMsg(err: unknown): string {
  const m = err instanceof Error ? err.message : String(err);
  return m.replace(/^Error invoking remote method '[^']+': Error: /, '');
}

let toastTimer: number | undefined;

export function toast(msg: string, kind: 'ok' | 'err' = 'ok', ms = kind === 'err' ? 7000 : 3000): void {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast ${kind === 'err' ? 'err' : ''}`;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.add('hidden'), ms);
}

/**
 * One run works at a time: starting, continuing or resuming another stops the one in progress. Ask first, since the
 * person may be looking at a different run and would never see the other one stop.
 */
export async function okToInterrupt(exceptRunId?: string): Promise<boolean> {
  const busy = await api.busyRun(exceptRunId).catch(() => null);
  if (!busy) return true;
  const seed = busy.idea.length > 90 ? `${busy.idea.slice(0, 90)}…` : busy.idea;
  return confirm(t('interrupt.confirm', { seed }));
}

/**
 * Writes the page's own markup (index.html) in the app's language. `data-i18n` names the message that is an
 * element's content; `data-i18n-title`, `data-i18n-placeholder` and `data-i18n-aria-label` name the one for that
 * attribute. Run again whenever the language changes.
 */
export function applyStaticText(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n as MsgKey;
    if (key.endsWith('Html')) el.innerHTML = t(key);
    else el.textContent = t(key);
  });
  const attributes: [string, string][] = [
    ['i18nTitle', 'title'],
    ['i18nPlaceholder', 'placeholder'],
    ['i18nAriaLabel', 'aria-label'],
  ];
  for (const [data, attribute] of attributes) {
    document.querySelectorAll<HTMLElement>(`[data-${data.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}]`).forEach((el) => el.setAttribute(attribute, t(el.dataset[data] as MsgKey)));
  }
  document.documentElement.lang = uiLanguage();
}

export function showView(name: 'home' | 'project' | 'run'): void {
  $('#view-home').classList.toggle('hidden', name !== 'home');
  $('#view-project').classList.toggle('hidden', name !== 'project');
  $('#view-run').classList.toggle('hidden', name !== 'run');
  // A project and a run have a bar of their own; with the app's bar above it there were two (three with the
  // window's title bar).
  $('#app').classList.toggle('in-run', name !== 'home');
  if (name === 'home') {
    void renderProjects();
    nextTip();
  }
  if (name === 'project') {
    void renderHistory();
    void renderReading();
  }
}
