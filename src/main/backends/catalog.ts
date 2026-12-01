// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Model catalog per engine, plus live discovery where the CLI can tell us itself.
//
// Verified 2026-10-28 on this machine against:
//  - the Claude API model table (claude-opus-5-5 default, claude-fable-5-1 top tier, sonnet/haiku 5.5)
//  - ~/.codex/models_cache.json written by codex-cli 0.164.0 for the signed-in account
//  - `opencode models` from OpenCode 1.18.3
//  - the author's Council project catalog (verified 2026-10-26, including the retired-id map)
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { BackendId, ModelEntry, TunedStep } from '../types';
import { MAIN_MODEL } from '../types';
import { capture } from './process';

export const CATALOG_VERIFIED_ON = '2026-10-28';

export const DEFAULT_MODEL: Record<BackendId, string> = {
  claude: 'claude-opus-5-5',
  codex: 'gpt-6.1-sol',
  opencode: 'opencode/big-pickle',
};

/**
 * The model the translation steps (brief, cards, design) use when the run's language is not English: the cheapest one
 * per engine that still translates reliably (keeps markdown, code names and the field's terms). Translating is simple
 * work, so the main model there only costs more. Settings can change it per engine; '' means the run's own model,
 * which is the OpenCode default because its house models are free anyway.
 */
export const DEFAULT_TRANSLATION_MODEL: Record<BackendId, string> = {
  claude: 'claude-haiku-5-5',
  codex: 'gpt-6-luna',
  opencode: '',
};

/**
 * The model each step uses unless the person chose another in Settings ("Each step"); a step not named uses the main
 * model (2026-11-11, to cut what a run costs). Writing the handoff and looking at the project for one seed are
 * narrower work than reading the project, imagining, judging or designing, so on Claude they run on Sonnet 5.5, half
 * the price of Opus 5.5. On Codex the same split uses OpenAI's own tiers (models_cache.json, 2026-11-11): Luna, "fast
 * and affordable for easier tasks", looks for the seed; Terra, the balanced tier, judges and writes the handoff; Sol
 * keeps the reading, the ideas and the design. OpenCode has none: its house models are free.
 */
export const RECOMMENDED_STEP_MODEL: Record<BackendId, Partial<Record<TunedStep, string>>> = {
  // Reading PDFs is note-taking, done page by page: the cheapest model does it (2026-11-19, after a $31 run).
  claude: { read: 'claude-haiku-5-5', focus: 'claude-sonnet-5-5', handoff: 'claude-sonnet-5-5' },
  codex: { focus: 'gpt-6-luna', judge: 'gpt-6.1-terra', handoff: 'gpt-6.1-terra' },
  opencode: {},
};

/** The model a step runs on: the person's choice, else the recommended one, else the main model. */
export function stepModelFor(backend: BackendId, step: TunedStep, chosen: string | undefined, main: string): string {
  if (chosen === MAIN_MODEL) return main;
  return chosen?.trim() || RECOMMENDED_STEP_MODEL[backend][step] || main;
}

/**
 * What a Claude model costs compared with Claude Opus 5.5 ($4 / $20 per million tokens in and out), from the Claude
 * API price table of 2026-11-03. Settings uses it only for its rough estimates. Codex reports no dollars and the
 * OpenCode house models are free, so they have none.
 */
export const PRICE_FACTOR: Record<string, number> = {
  'claude-opus-5-5': 1,
  opus: 1,
  'claude-fable-5-1': 2.5,
  fable: 2,
  'claude-sonnet-5-5': 0.5,
  sonnet: 0.5,
  'claude-haiku-5-5': 0.025,
  haiku: 0.025,
  'claude-opus-5': 1.25,
  'claude-opus-4-8': 1.25,
  'claude-sonnet-5': 0.5,
};

export const STATIC_MODELS: Record<BackendId, ModelEntry[]> = {
  claude: [
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', group: 'current', note: 'default, best value for this work' },
    { id: 'claude-fable-5-1', label: 'Claude Fable 5.1', group: 'current', note: 'most capable, about 2.5x the price' },
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', group: 'current', note: 'faster, cheaper' },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', group: 'current', note: 'fastest, cheapest' },
    { id: 'claude-opus-5', label: 'Claude Opus 5', group: 'older' },
    { id: 'claude-opus-4-8', label: 'Claude Opus 4.8', group: 'older' },
    { id: 'claude-sonnet-5', label: 'Claude Sonnet 5', group: 'older' },
    { id: 'opus', label: 'opus', group: 'other', note: 'alias, follows the latest Opus' },
    { id: 'sonnet', label: 'sonnet', group: 'other', note: 'alias, follows the latest Sonnet' },
    { id: 'haiku', label: 'haiku', group: 'other', note: 'alias, follows the latest Haiku' },
    { id: 'fable', label: 'fable', group: 'other', note: 'alias, follows the latest Fable' },
  ],
  codex: [
    { id: 'gpt-6.1-sol', label: 'GPT-6.1 Sol', group: 'current', note: 'latest workhorse, OpenAI default' },
    { id: 'gpt-6-astra', label: 'GPT-6 Astra', group: 'current', note: 'frontier, for the most demanding work' },
    { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra', group: 'current' },
    { id: 'gpt-6-sol', label: 'GPT-6 Sol', group: 'current', note: 'previous-generation workhorse' },
    { id: 'gpt-6-luna', label: 'GPT-6 Luna', group: 'current', note: 'fast and affordable' },
    { id: 'gpt-reserve', label: 'GPT Reserve', group: 'current', note: 'fast agentic coding model' },
    { id: 'gpt-5.6-sol', label: 'GPT-5.6 Sol', group: 'older' },
    { id: 'gpt-5.6-terra', label: 'GPT-5.6 Terra', group: 'older' },
    { id: 'gpt-5.6-luna', label: 'GPT-5.6 Luna', group: 'older' },
  ],
  opencode: [
    { id: 'opencode/big-pickle', label: 'Big Pickle', group: 'current', note: 'free, OpenCode house model' },
    { id: 'opencode/beam-free', label: 'Beam', group: 'current', note: 'free, 1M context' },
    { id: 'opencode/deepseek-v4.1-flash-free', label: 'DeepSeek V4.1 Flash', group: 'current', note: 'free' },
    { id: 'opencode/glm-5.3-flash-free', label: 'GLM-5.3 Flash', group: 'current', note: 'free' },
    { id: 'opencode/mimo-v2.6-flash-free', label: 'MiMo V2.6 Flash', group: 'current', note: 'free' },
    { id: 'opencode/flint-40b-free', label: 'Flint 40B', group: 'current', note: 'free' },
    { id: 'opencode/nemotron-3.5-lightning-free', label: 'Nemotron 3.5 Lightning', group: 'current', note: 'free, fast' },
    { id: 'opencode/nemotron-3.5-super-vl-free', label: 'Nemotron 3.5 Super VL', group: 'current', note: 'free, 1M context' },
    { id: 'opencode/nemotron-3-ultra-free', label: 'Nemotron 3 Ultra', group: 'current', note: 'free, sometimes unavailable' },
  ],
};

/** retired id -> replacement id */
const RETIRED: Record<BackendId, Record<string, string>> = {
  claude: {},
  codex: {
    'gpt-5.5': 'gpt-6.1-sol',
    'gpt-5.5-pro': 'gpt-6-astra',
    'gpt-5.4': 'gpt-6-sol',
    'gpt-5.4-mini': 'gpt-6-sol',
    'gpt-5.3-codex': 'gpt-6.1-sol',
    'gpt-5.3-codex-spark': 'gpt-6.1-sol',
  },
  opencode: {
    'opencode/deepseek-v4-flash-free': 'opencode/deepseek-v4.1-flash-free',
    'opencode/mimo-v2.5-free': 'opencode/mimo-v2.6-flash-free',
    'opencode/mimo-v2-flash-free': 'opencode/mimo-v2.6-flash-free',
    'opencode/glm-5-free': 'opencode/glm-5.3-flash-free',
    'opencode/glm-4.7-free': 'opencode/glm-5.3-flash-free',
    'opencode/nemotron-3-super-free': 'opencode/nemotron-3.5-lightning-free',
    'opencode/grok-code': 'opencode/big-pickle',
  },
};

export const BACKEND_NOTES: Record<BackendId, { note: string; loginHint: string }> = {
  claude: {
    note: 'Runs on the Agent SDK that comes with the app. Uses your Claude sign-in on this computer, or an API key below.',
    loginHint: 'Press "Set up engines…" to install Claude Code and sign in, or add an Anthropic API key below.',
  },
  codex: {
    note: 'Runs Codex read-only with your ChatGPT login or an OpenAI API key. Effort sets its reasoning; it reports tokens, not dollars.',
    loginHint: 'Press "Set up engines…" to install Codex and sign in, or add an OpenAI API key below.',
  },
  opencode: {
    note: 'Runs OpenCode with edits and writes denied. Any model from `opencode models` works; effort is ignored.',
    loginHint: 'Press "Set up engines…" to install OpenCode. The opencode/* models are free; for other providers add a key below, or run `opencode auth login`.',
  },
};

export function migrateModel(backend: BackendId, model: string): string {
  const m = (model || '').trim();
  return RETIRED[backend][m.toLowerCase()] ?? m;
}

/** Codex writes the model list it fetched for the signed-in account; read it instead of guessing. */
export async function discoverCodexModels(): Promise<ModelEntry[] | null> {
  const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  try {
    const j = JSON.parse(await fs.readFile(path.join(home, 'models_cache.json'), 'utf8')) as {
      models?: Array<{ slug?: string; display_name?: string; description?: string }>;
    };
    const list = (j.models ?? []).filter((m) => m.slug && !/review/i.test(m.slug));
    if (!list.length) return null;
    return list.map((m) => ({
      id: m.slug as string,
      label: (m.display_name || m.slug || '').replace(/-/g, ' ').replace(/^GPT (\d)/, 'GPT-$1'),
      group: /older|previous/i.test(m.description || '') ? 'older' : 'current',
      note: m.description?.replace(/\.$/, ''),
    }));
  } catch {
    return null;
  }
}

/**
 * `opencode models` prints one provider/model per line for every provider the user configured; `env` carries the
 * provider keys saved in Settings, so their models are listed too.
 */
export async function discoverOpencodeModels(command: string, cwd: string, env?: NodeJS.ProcessEnv): Promise<ModelEntry[] | null> {
  const r = await capture(command, ['models'], cwd, 90000, env);
  const ids = r.out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^[\w.-]+\/[\w.:-]+$/.test(l));
  if (!ids.length) return null;
  const free = ids.filter((id) => id.startsWith('opencode/'));
  const rest = ids.filter((id) => !id.startsWith('opencode/'));
  const nice = (id: string) => id.split('/')[1].replace(/-free$/, '').replace(/-/g, ' ');
  return [
    ...free.map((id) => ({ id, label: nice(id), group: 'current' as const, note: 'free' })),
    ...rest.map((id) => ({ id, label: id, group: 'other' as const })),
  ];
}
