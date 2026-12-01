// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import type { BackendId, StepStats } from '../types';
import type { Effort } from '../prompts';

export type StepRequest = {
  step: string;
  prompt: string;
  system: string;
  cwd: string;
  /** Scratch folder for this step: schema files, attachments, last-message captures. */
  workDir: string;
  model: string;
  effort: Effort;
  tools: 'read-only' | 'none';
  maxTurns: number;
  budgetUsd: number;
  timeoutSec: number;
  schema?: object;
  signal: AbortSignal;
  env: NodeJS.ProcessEnv;
  command: string;
  executablePath?: string;
  /** Folders outside cwd the step may read (the PDF parts cache). */
  extraDirs?: string[];
};

export type StepHooks = {
  /** Append streamed text (Claude). */
  onDelta(text: string): void;
  /** Replace the live text with the full text so far (Codex, OpenCode). */
  onLive(text: string): void;
  onActivity(kind: 'tool' | 'info' | 'error', text: string): void;
  log(line: string): void;
};

export type StepOutcome = {
  text: string;
  /** Every assistant text message in order, when the engine exposes them. The last one is not always the answer. */
  messages?: string[];
  structured?: unknown;
  stats: StepStats;
  error?: string;
  errorKind?: 'budget' | 'turns' | 'schema' | 'timeout' | 'cancelled' | 'other';
};

export interface Backend {
  id: BackendId;
  /** True when the CLI validates the final answer against the JSON schema itself. */
  supportsSchema: boolean;
  /** True when the engine cannot be relied on to read the repository itself, so read-only steps get a snapshot in the prompt. */
  needsSnapshot: boolean;
  run(req: StepRequest, hooks: StepHooks): Promise<StepOutcome>;
}
