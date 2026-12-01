// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The Limits window, opened from Settings (Each run): what each step may spend per call and how long it may take, and
// how much of the PDFs is read (limits.ts says why). An empty field keeps the default, which shows in grey.

import { LIMIT_STEPS, type LimitStep, type Limits } from '../main/limits';
import { t, type MsgKey } from './i18n';
import { state } from './state';
import { api, $, esc, errMsg, toast } from './ui';

const stepLabel = (step: LimitStep): string => t(step === 'translate' ? 'limits.translate' : (`tuned.${step}` satisfies MsgKey));
const minutes = (sec: number): string => String(Math.round((sec / 60) * 10) / 10);
const isOpen = (): boolean => !$('#limits').classList.contains('hidden');

function render(): void {
  const s = state.settings;
  if (!s) return;
  const d = s.limitDefaults;
  const l = s.limits;
  const num = (attrs: string, value: number | undefined, placeholder: string, label: string) =>
    `<input type="number" ${attrs} value="${value === undefined ? '' : esc(String(value))}" placeholder="${esc(placeholder)}" aria-label="${esc(label)}">`;
  const rows = LIMIT_STEPS.filter((step) => step !== 'read' || s.backend === 'claude')
    .map((step) => {
      const name = stepLabel(step);
      return `<span class="limits-step">${esc(name)}</span>
        ${num(`data-budget="${step}" min="0.05" max="100" step="0.1"`, l.budget?.[step], d ? String(d.budget[step]) : '', `${t('limits.budget')}: ${name}`)}
        ${num(`data-time="${step}" min="1" max="240" step="1"`, l.timeout?.[step] === undefined ? undefined : Number(minutes(l.timeout[step]!)), d ? minutes(d.timeout[step]) : '', `${t('limits.time')}: ${name}`)}`;
    })
    .join('');
  $('#limits-table').innerHTML = `
    <div class="limits-grid">
      <span class="hint">${esc(t('limits.step'))}</span><span class="hint">${esc(t('limits.budget'))}</span><span class="hint">${esc(t('limits.time'))}</span>
      ${rows}
    </div>
    <div class="limits-pdf">
      <label><span>${esc(t('limits.pdfPages'))}</span>${num('id="limit-pages" min="10" max="50000" step="10"', l.pdfMaxPages, d ? String(d.pdfMaxPages) : '', t('limits.pdfPages'))}</label>
      <label><span>${esc(t('limits.pdfParallel'))}</span>${num('id="limit-parallel" min="1" max="8" step="1"', l.pdfParallel, d ? String(d.pdfParallel) : '', t('limits.pdfParallel'))}</label>
    </div>`;
}

/** What the fields say; an empty or unusable one is left out, so it keeps its default (main checks the ranges too). */
function collect(): Limits {
  const value = (el: HTMLInputElement | null): number | undefined => {
    const v = el?.value.trim() ? Number(el.value) : NaN;
    return Number.isFinite(v) && v > 0 ? v : undefined;
  };
  const out: Limits = { budget: {}, timeout: {} };
  $('#limits-table')
    .querySelectorAll<HTMLInputElement>('input[data-budget]')
    .forEach((el) => {
      const v = value(el);
      if (v !== undefined) out.budget![el.dataset.budget as LimitStep] = v;
    });
  $('#limits-table')
    .querySelectorAll<HTMLInputElement>('input[data-time]')
    .forEach((el) => {
      const v = value(el);
      if (v !== undefined) out.timeout![el.dataset.time as LimitStep] = Math.round(v * 60);
    });
  const pages = value(document.querySelector<HTMLInputElement>('#limit-pages'));
  const parallel = value(document.querySelector<HTMLInputElement>('#limit-parallel'));
  if (pages !== undefined) out.pdfMaxPages = Math.round(pages);
  if (parallel !== undefined) out.pdfParallel = Math.round(parallel);
  return out;
}

export function openLimits(): void {
  render();
  $('#limits').classList.remove('hidden');
}

/** Draws the window again, as after a change of language; nothing while it is closed. */
export function renderLimits(): void {
  if (isOpen()) render();
}

function close(): void {
  $('#limits').classList.add('hidden');
}

async function save(limits: Limits, message: MsgKey): Promise<void> {
  try {
    state.settings = await api.saveSettings({ limits });
    close();
    toast(t(message));
  } catch (err) {
    toast(errMsg(err), 'err');
  }
}

export function bindLimits(): void {
  $('#btn-limits').addEventListener('click', openLimits);
  $('#btn-limits-cancel').addEventListener('click', close);
  $('#btn-limits-save').addEventListener('click', () => void save(collect(), 'toast.limitsSaved'));
  $('#btn-limits-reset').addEventListener('click', () => void save({}, 'toast.limitsReset'));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && isOpen()) close();
  });
}
