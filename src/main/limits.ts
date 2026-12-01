// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
//
// The limits a person can set in Settings (2026-11-19, the author, after a PDF part stopped at its $1.5 budget: "can we
// add this value and other meaning values in the settings, with our default value"): what each step may spend per call
// and how long it may take, and how much of a project's PDFs the reading pass reads. The defaults are the prompt
// files' own (their `budgetUsd` and `timeoutSec`), which are built into the app, and the constants below; a value
// left empty keeps the default. Free of Electron, so the pipeline, the CLI and the tests share it.

import type { StepConfig } from './prompts';
import { TUNED_STEPS, type TunedStep } from './types';

/** Translating covers the three translation steps; the rest are the tuned steps. */
export type LimitStep = TunedStep | 'translate';
export const LIMIT_STEPS: LimitStep[] = [...TUNED_STEPS, 'translate'];

export type Limits = {
  /** Dollars one call of the step may spend (Claude only: the other engines report no dollars). */
  budget?: Partial<Record<LimitStep, number>>;
  /** Seconds one call of the step may take, at its own effort. */
  timeout?: Partial<Record<LimitStep, number>>;
  /** Pages the PDF reading pass reads, at most, across the project. */
  pdfMaxPages?: number;
  /** PDF reading sessions at once. */
  pdfParallel?: number;
};

export const PDF_MAX_PAGES = 1000;
export const PDF_PARALLEL = 3;

const RANGE = { budget: [0.05, 100], timeout: [60, 4 * 3600], pdfMaxPages: [10, 50_000], pdfParallel: [1, 8] } as const;
const within = (v: unknown, [lo, hi]: readonly [number, number]): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined;

/** Only values the app can use: a step it knows, a number in range. Anything else is dropped, so it means "default". */
export function normalizeLimits(raw: unknown): Limits {
  if (!raw || typeof raw !== 'object') return {};
  const r = raw as Record<string, unknown>;
  const out: Limits = {};
  for (const kind of ['budget', 'timeout'] as const) {
    const src = r[kind];
    if (!src || typeof src !== 'object') continue;
    const map: Partial<Record<LimitStep, number>> = {};
    for (const step of LIMIT_STEPS) {
      const v = within((src as Record<string, unknown>)[step], RANGE[kind]);
      if (v !== undefined) map[step] = kind === 'timeout' ? Math.round(v) : Math.round(v * 100) / 100;
    }
    if (Object.keys(map).length) out[kind] = map;
  }
  const pages = within(r.pdfMaxPages, RANGE.pdfMaxPages);
  if (pages !== undefined) out.pdfMaxPages = Math.round(pages);
  const parallel = within(r.pdfParallel, RANGE.pdfParallel);
  if (parallel !== undefined) out.pdfParallel = Math.round(parallel);
  return out;
}

/** The step's settings with the person's limits in place of the prompt file's, where they set one. */
export function withLimits(step: StepConfig, key: LimitStep | undefined, limits: Limits | undefined): StepConfig {
  if (!key || !limits) return step;
  return { ...step, budgetUsd: limits.budget?.[key] ?? step.budgetUsd, timeoutSec: limits.timeout?.[key] ?? step.timeoutSec };
}
