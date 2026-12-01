// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
//
// The providers OpenCode can use, and the environment variable each one reads its API key from (engines.md). OpenCode
// keeps the whole list, from models.dev, in its own cache (`~/.cache/opencode/models.json`, 324 providers on
// 2026-11-18), each with its `env` names; a key saved in Settings reaches OpenCode as those variables, for the run's
// process only. Without the cache (OpenCode never started), a short list of the common providers stands in.

import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type OpencodeProvider = { id: string; name: string; env: string[] };

/** Shown first in the picker, in this order; the rest follow by name. */
export const POPULAR_PROVIDERS = ['anthropic', 'openai', 'openrouter', 'google', 'groq', 'deepseek', 'mistral', 'xai'];

const FALLBACK: OpencodeProvider[] = [
  { id: 'anthropic', name: 'Anthropic', env: ['ANTHROPIC_API_KEY'] },
  { id: 'openai', name: 'OpenAI', env: ['OPENAI_API_KEY'] },
  { id: 'openrouter', name: 'OpenRouter', env: ['OPENROUTER_API_KEY'] },
  { id: 'google', name: 'Google', env: ['GOOGLE_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY', 'GEMINI_API_KEY'] },
  { id: 'groq', name: 'Groq', env: ['GROQ_API_KEY'] },
  { id: 'deepseek', name: 'DeepSeek', env: ['DEEPSEEK_API_KEY'] },
  { id: 'mistral', name: 'Mistral', env: ['MISTRAL_API_KEY'] },
  { id: 'xai', name: 'xAI', env: ['XAI_API_KEY'] },
];

export const PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const ENV_NAME = /^[A-Z][A-Z0-9_]{1,63}$/;

export function opencodeCacheFile(): string {
  return path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'opencode', 'models.json');
}

/** The providers in models.dev's shape (id to { name, env }), popular ones first; only those with a key variable. */
export function parseProviders(raw: unknown): OpencodeProvider[] {
  if (!raw || typeof raw !== 'object') return [];
  const out: OpencodeProvider[] = [];
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!PROVIDER_ID.test(id) || !v || typeof v !== 'object') continue;
    const p = v as { name?: unknown; env?: unknown };
    const env = Array.isArray(p.env) ? p.env.filter((e): e is string => typeof e === 'string' && ENV_NAME.test(e)) : [];
    if (!env.length) continue;
    out.push({ id, name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 60) : id, env });
  }
  const rank = (id: string) => {
    const i = POPULAR_PROVIDERS.indexOf(id);
    return i === -1 ? POPULAR_PROVIDERS.length : i;
  };
  return out.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
}

let cached: OpencodeProvider[] | null = null;

/** OpenCode's providers, read once per launch; the common ones when its cache is missing or unreadable. */
export async function opencodeProviders(file = opencodeCacheFile()): Promise<OpencodeProvider[]> {
  if (cached) return cached;
  try {
    const list = parseProviders(JSON.parse(await fs.readFile(file, 'utf8')));
    cached = list.length ? list : FALLBACK;
  } catch {
    cached = FALLBACK;
  }
  return cached;
}

/** The variables that carry saved keys to OpenCode: each provider's key under every name the provider reads. */
export function providerEnv(providers: OpencodeProvider[], keys: Record<string, string>): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [id, key] of Object.entries(keys)) {
    const p = providers.find((x) => x.id === id);
    if (p && key) for (const name of p.env) env[name] = key;
  }
  return env;
}
