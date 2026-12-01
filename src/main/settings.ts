// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { app, safeStorage } from 'electron';
import { existsSync, promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_MODEL, DEFAULT_TRANSLATION_MODEL, migrateModel } from './backends/catalog';
import { fileStamp, writeFileAtomic } from './fsx';
import { normalizeLimits, type Limits } from './limits';
import type { BackendId, Effort, Language, TunedStep, UiLanguage } from './types';
import { BACKEND_IDS, EFFORTS, LANGUAGES, MAIN_MODEL, TUNED_STEPS, UI_LANGUAGES } from './types';

export type Settings = {
  backend: BackendId;
  models: Record<BackendId, string>;
  /** Per engine, the model the translation steps use; '' means the run's own model. Defaults: DEFAULT_TRANSLATION_MODEL. */
  translationModels: Record<BackendId, string>;
  /**
   * Per engine, the model each step uses when the person chose one (a model id, or MAIN_MODEL); a step not named uses
   * the recommended one (RECOMMENDED_STEP_MODEL in catalog.ts). Since 2026-11-11, replacing one effort for every step.
   */
  stepModels: Record<BackendId, Partial<Record<TunedStep, string>>>;
  /** The effort each step uses when the person chose one; a step not named uses its prompt file's. */
  stepEfforts: Partial<Record<TunedStep, Effort>>;
  /** Language of the final design. */
  language: Language;
  /** The language of the app itself. Absent until the first launch that knows about it picks one (main.ts). */
  uiLanguage?: UiLanguage;
  /** Pause after explore so the brief can be checked and edited. */
  reviewBrief: boolean;
  /** Hold every idea to the seed's conditions and the work's pillars (prompts/hold.md). Off by default. */
  holdToSeed: boolean;
  /** Read the PDFs' page pictures as well as their text (a heavy read). Off by default: it costs many times more. */
  pdfImages: boolean;
  /** What each step may spend and take, and how much of the PDFs is read (limits.ts); empty means the defaults. */
  limits: Limits;
  commands: Record<BackendId, string>;
  apiKeyEnc?: string;
  /** The OpenAI API key for Codex, sealed like apiKeyEnc; given to `codex exec` as CODEX_API_KEY (engines.md). */
  codexKeyEnc?: string;
  /** API keys for OpenCode's providers, by provider id, sealed; given to OpenCode as each provider's variables. */
  opencodeKeysEnc?: Record<string, string>;
  lastProject?: string;
  lastIdea?: string;
  lastContext?: string;
  /** The setup wizard finished with an engine ready; until then it opens at launch. */
  setupDone?: boolean;
  /** Legacy single-model field from 0.1.0; migrated into models.claude on load. */
  model?: string;
  /** Legacy: one effort for every step, before "Each step" (2026-11-11). Dropped on load: the recommended setup replaces it. */
  effort?: Effort;
  /** Legacy: the Sounds switch, 2026-11-17 to 2026-11-18, when the sounds were removed. Dropped on load. */
  sounds?: boolean;
};

const noStepModels = (): Settings['stepModels'] => ({ claude: {}, codex: {}, opencode: {} });

const DEFAULT_COMMANDS: Record<BackendId, string> = { claude: 'claude', codex: 'codex', opencode: 'opencode' };

const DEFAULTS: Settings = { backend: 'claude', models: { ...DEFAULT_MODEL }, translationModels: { ...DEFAULT_TRANSLATION_MODEL }, stepModels: noStepModels(), stepEfforts: {}, language: 'English', reviewBrief: true, holdToSeed: false, pdfImages: false, limits: {}, commands: { ...DEFAULT_COMMANDS } };
let cache: Settings | null = null;

function file(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

function normalize(raw: Partial<Settings>): Settings {
  const s: Settings = {
    ...DEFAULTS,
    ...raw,
    models: { ...DEFAULT_MODEL, ...(raw.models ?? {}) },
    translationModels: { ...DEFAULT_TRANSLATION_MODEL, ...(raw.translationModels ?? {}) },
    commands: { ...DEFAULT_COMMANDS, ...(raw.commands ?? {}) },
  };
  if (raw.model && !raw.models) s.models.claude = raw.model;
  delete s.model;
  if (!BACKEND_IDS.includes(s.backend)) s.backend = 'claude';
  // One effort for every step overrode the tuned value of each; the author asked for the recommended setup instead.
  delete s.effort;
  delete s.sounds;
  const models = raw.stepModels && typeof raw.stepModels === 'object' ? raw.stepModels : noStepModels();
  s.stepModels = noStepModels();
  for (const id of BACKEND_IDS) {
    for (const step of TUNED_STEPS) {
      const m = models[id]?.[step];
      if (typeof m === 'string' && m.trim()) s.stepModels[id][step] = m === MAIN_MODEL ? m : migrateModel(id, m);
    }
  }
  const efforts = raw.stepEfforts && typeof raw.stepEfforts === 'object' ? raw.stepEfforts : {};
  s.stepEfforts = {};
  for (const step of TUNED_STEPS) if (EFFORTS.includes(efforts[step] as Effort)) s.stepEfforts[step] = efforts[step];
  if (!LANGUAGES.includes(s.language)) s.language = 'English';
  if (s.uiLanguage !== undefined && !UI_LANGUAGES.includes(s.uiLanguage)) delete s.uiLanguage;
  if (typeof s.reviewBrief !== 'boolean') s.reviewBrief = true;
  if (typeof s.holdToSeed !== 'boolean') s.holdToSeed = false;
  if (typeof s.pdfImages !== 'boolean') s.pdfImages = false;
  s.limits = normalizeLimits(raw.limits);
  for (const id of BACKEND_IDS) {
    s.models[id] = migrateModel(id, s.models[id] || DEFAULT_MODEL[id]) || DEFAULT_MODEL[id];
    // '' is a real choice (the run's own model), so only a missing value takes the default.
    const t = s.translationModels[id];
    s.translationModels[id] = typeof t === 'string' ? migrateModel(id, t) : DEFAULT_TRANSLATION_MODEL[id];
    if (!s.commands[id]?.trim()) s.commands[id] = DEFAULT_COMMANDS[id];
  }
  return s;
}

let loading: Promise<Settings> | null = null;
/** Set when settings.json could not be parsed: where the damaged file was kept. Read once, by the window. */
let keptBroken: string | null = null;

/** The path of a damaged settings file that was set aside at this launch, reported once; null otherwise. */
export function takeSettingsNotice(): string | null {
  const kept = keptBroken;
  keptBroken = null;
  return kept;
}

/**
 * A missing file is a first run. A file that exists but cannot be parsed (cut short by a crash or a power loss) is
 * kept beside it as `settings.broken-<stamp>.json` before defaults take over: the next save would otherwise write
 * defaults over it, and the saved API key, commands and models would be gone without a word.
 */
export function loadSettings(): Promise<Settings> {
  if (cache) return Promise.resolve(cache);
  loading ??= (async () => {
    let text: string | null = null;
    try {
      text = await fs.readFile(file(), 'utf8');
    } catch {
      // no settings yet
    }
    let raw: Partial<Settings> = {};
    if (text !== null) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
        raw = parsed as Partial<Settings>;
      } catch {
        const kept = path.join(path.dirname(file()), `settings.broken-${fileStamp()}.json`);
        await fs.writeFile(kept, text, 'utf8').catch(() => {});
        keptBroken = kept;
      }
    }
    cache = normalize(raw);
    return cache;
  })();
  return loading;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await loadSettings();
  cache = normalize({
    ...current,
    ...patch,
    models: { ...current.models, ...(patch.models ?? {}) },
    translationModels: { ...current.translationModels, ...(patch.translationModels ?? {}) },
    commands: { ...current.commands, ...(patch.commands ?? {}) },
  });
  await writeFileAtomic(file(), JSON.stringify(cache, null, 2));
  return cache;
}

/** A secret as settings.json keeps it: encrypted for this Windows user when the system allows it. */
function sealSecret(text: string): string {
  return safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(text).toString('base64') : 'raw:' + Buffer.from(text, 'utf8').toString('base64');
}

function openSecret(sealed: unknown): string | null {
  if (typeof sealed !== 'string') return null;
  try {
    if (sealed.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(sealed.slice(4), 'base64'));
    if (sealed.startsWith('raw:')) return Buffer.from(sealed.slice(4), 'base64').toString('utf8');
  } catch {
    return null;
  }
  return null;
}

export async function setApiKey(key: string | null): Promise<void> {
  const trimmed = key?.trim() ?? '';
  await saveSettings({ apiKeyEnc: trimmed ? sealSecret(trimmed) : undefined });
}

export async function getApiKey(): Promise<string | null> {
  return openSecret((await loadSettings()).apiKeyEnc);
}

/** The OpenAI API key for Codex; an empty one removes it. */
export async function setCodexKey(key: string | null): Promise<void> {
  const trimmed = key?.trim() ?? '';
  await saveSettings({ codexKeyEnc: trimmed ? sealSecret(trimmed) : undefined });
}

export async function getCodexKey(): Promise<string | null> {
  return openSecret((await loadSettings()).codexKeyEnc);
}

/** One OpenCode provider's API key; an empty one removes it. */
export async function setOpencodeKey(provider: string, key: string | null): Promise<void> {
  const next = { ...((await loadSettings()).opencodeKeysEnc ?? {}) };
  const trimmed = key?.trim() ?? '';
  if (trimmed) next[provider] = sealSecret(trimmed);
  else delete next[provider];
  await saveSettings({ opencodeKeysEnc: next });
}

/** The saved OpenCode keys, provider id to key; one that cannot be decrypted is left out. */
export async function getOpencodeKeys(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const saved = (await loadSettings()).opencodeKeysEnc;
  if (saved && typeof saved === 'object') {
    for (const [id, sealed] of Object.entries(saved)) {
      const key = openSecret(sealed);
      if (key) out[id] = key;
    }
  }
  return out;
}

/** True when the Claude Code CLI on this machine has a stored login. */
export function hasLocalLogin(): boolean {
  const dir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  return existsSync(path.join(dir, '.credentials.json'));
}
