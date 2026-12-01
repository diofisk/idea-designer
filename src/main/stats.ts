// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// What a run has spent. `run.stats` holds, per step, the sum of the attempts that finished; the step pills read it,
// so it never holds an attempt that failed. `run.unfinishedSpend` holds the rest: attempts that hit their budget, ran
// out of turns, failed or were stopped. Together they are what the person paid for.
import type { RunRecord, StepStats } from './types';

export const NO_SPEND: StepStats = { costUsd: 0, durationMs: 0, turns: 0 };

export function addStats(a: StepStats, b: StepStats): StepStats {
  return {
    costUsd: a.costUsd + b.costUsd,
    durationMs: a.durationMs + b.durationMs,
    turns: a.turns + b.turns,
    inputTokens: (a.inputTokens ?? 0) + (b.inputTokens ?? 0) || undefined,
    outputTokens: (a.outputTokens ?? 0) + (b.outputTokens ?? 0) || undefined,
  };
}

/** Every piece of spend on a run: each step's finished attempts, then the attempts that did not finish. */
export function runSpend(run: Pick<RunRecord, 'stats' | 'unfinishedSpend'>): StepStats[] {
  return [...Object.values(run.stats), ...(run.unfinishedSpend ? [run.unfinishedSpend] : [])];
}

/** The whole run as one number set, for the header and the CLI's last line. */
export function totalSpend(run: Pick<RunRecord, 'stats' | 'unfinishedSpend'>): StepStats {
  return runSpend(run).reduce(addStats, NO_SPEND);
}
