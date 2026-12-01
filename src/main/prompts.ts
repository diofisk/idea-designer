// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Effort, Starter, StepId } from './types';
import { EFFORTS } from './types';

export type { Effort };

export type StepConfig = {
  id: StepId;
  title: string;
  tools: 'read-only' | 'none';
  systemText?: string;
  maxTurns: number;
  effort: Effort;
  budgetUsd: number;
  timeoutSec: number;
  candidates: number;
  /** How many independent times diverge runs; the judge sees the union and rewards ideas that recur. */
  samples: number;
  /** Keep the prompt's own effort even when the run overrides effort (mechanical steps: translation, PDF reading). */
  fixedEffort?: boolean;
  body: string;
  /**
   * What is wrong with the file's settings block, in words for the person who edited it: the block is missing, or a
   * setting has a value that cannot be used. The step still runs, with the value named in the warning.
   */
  warnings: string[];
};

/**
 * Where the prompt files are read from, by name ("judge.md"). The app reads them from memory: the build puts them
 * into main.js (`memoryPrompts`), so the installed app carries no prompts folder. The CLI and the tests read the
 * folder in the repository (`dirPrompts`).
 */
export type PromptSource = (file: string) => Promise<string>;

export const dirPrompts =
  (dir: string): PromptSource =>
  (file) =>
    fs.readFile(path.join(dir, file), 'utf8');

export const memoryPrompts =
  (files: Record<string, string>): PromptSource =>
  async (file) => {
    const text = files[file];
    if (text === undefined) throw new Error(`The app is missing its ${file} prompt. Install it again.`);
    return text;
  };

export const PROMPT_FILES = ['rubric.md', 'explore.md', 'focus.md', 'diverge.md', 'judge.md', 'expand.md', 'handoff.md', 'handoff_play.md', 'handoff_revision.md', 'handoff_plan.md', 'handoff_protocol.md', 'translate.md', 'translate_cards.md', 'read_pdf.md', 'read_pdf_text.md', 'starters.md', 'hold.md'];

const DEFAULT_TIMEOUT: Record<StepId, number> = { explore: 1200, focus: 600, translate_brief: 600, diverge: 600, judge: 600, translate_cards: 600, expand: 1200, handoff: 300, translate: 600 };

/**
 * The settings block at the top of a prompt file (the lines between two `---`) and the text after it. Forgiving about
 * what editors do to a file: a byte-order mark at the start (PowerShell and Notepad add one), quotes around a value,
 * a ` # note` after it. `found` is false when the file has no block at all.
 */
export function parseFrontmatter(src: string): { meta: Record<string, string>; body: string; found: boolean } {
  const text = src.replace(/^\uFEFF/, '');
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: {}, body: text, found: false };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i <= 0) continue;
    let value = line
      .slice(i + 1)
      .replace(/\s+#.*$/, '')
      .trim();
    const quoted = /^(["'])(.*)\1$/.exec(value);
    if (quoted) value = quoted[2].trim();
    meta[line.slice(0, i).trim()] = value;
  }
  return { meta, body: text.slice(m[0].length), found: true };
}

/** `file` names a prompt that runs as part of step `id` (read_pdf runs inside explore). */
export async function loadStep(prompts: PromptSource, id: StepId, file: string = id): Promise<StepConfig> {
  const src = await prompts(`${file}.md`);
  const { meta, body, found } = parseFrontmatter(src);
  const name = `prompts/${file}.md`;
  const warnings: string[] = [];
  // A setting that is absent takes its default quietly; one that is there but cannot be used is said out loud, since
  // a typo once turned a read-only step into one with no tools and ten turns without a word.
  const num = (key: string, fallback: number): number => {
    const raw = meta[key];
    if (raw === undefined) return fallback;
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return n;
    warnings.push(`${name}: ${key} is "${raw}", which is not a number above zero. Using ${fallback}.`);
    return fallback;
  };
  if (!found) warnings.push(`${name} has no settings block at its top (the lines between two ---), so the step runs with defaults: no tools, 10 turns. Restore the block.`);
  let tools: StepConfig['tools'] = 'none';
  if (meta.tools === 'read-only' || meta.tools === 'none') tools = meta.tools;
  else if (meta.tools !== undefined) warnings.push(`${name}: tools is "${meta.tools}", which is neither read-only nor none. Using none, so the step cannot read files.`);
  let effort: Effort = 'high';
  if (EFFORTS.includes(meta.effort as Effort)) effort = meta.effort as Effort;
  else if (meta.effort !== undefined) warnings.push(`${name}: effort is "${meta.effort}", which is not one of ${EFFORTS.join(', ')}. Using high.`);
  return {
    id,
    title: meta.title ?? id,
    tools,
    systemText: meta.systemText,
    maxTurns: num('maxTurns', 10),
    effort,
    budgetUsd: num('budgetUsd', 3),
    timeoutSec: num('timeoutSec', DEFAULT_TIMEOUT[id]),
    candidates: num('candidates', 6),
    samples: Math.min(4, Math.round(num('samples', 1))),
    body: body.trim(),
    warnings,
  };
}

export async function loadRubric(prompts: PromptSource): Promise<string> {
  return (await prompts('rubric.md')).trim();
}

/**
 * The composer's starter seeds from `starters.md`: each `## ` heading is a label, the text under it the seed.
 * Text before the first heading is a note for whoever edits the file. None when it cannot be read.
 */
export async function loadStarters(prompts: PromptSource): Promise<Starter[]> {
  try {
    return parseStarters(await prompts('starters.md'));
  } catch {
    return [];
  }
}

/**
 * `# ` opens a group, `## ` starts a starter, a `> ` line right under it is its short description, and the rest is the
 * seed. A file without groups or descriptions (the format before 2026-11-09) still works: everything lands ungrouped.
 */
export function parseStarters(src: string): Starter[] {
  const starters: Starter[] = [];
  let group: string | undefined;
  let current: { label: string; hint?: string; lines: string[] } | null = null;
  const flush = () => {
    const text = current?.lines.join('\n').trim();
    if (current?.label && text) starters.push({ label: current.label, text, group, hint: current.hint });
    current = null;
  };
  for (const line of src.split(/\r?\n/)) {
    const h2 = /^##\s+(.+)$/.exec(line);
    const h1 = h2 ? null : /^#\s+(.+)$/.exec(line);
    if (h1) {
      flush();
      group = h1[1].trim();
    } else if (h2) {
      flush();
      current = { label: h2[1].trim(), lines: [] };
    } else if (current) {
      const quote = /^>\s?(.*)$/.exec(line);
      if (quote && !current.hint && current.lines.every((l) => !l.trim())) current.hint = quote[1].trim();
      else current.lines.push(line);
    }
  }
  flush();
  return starters;
}

/** The `## ` sections of a prompt file, keyed by lower-cased heading. Text before the first heading is a note for editors. */
function sections(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of src.split(/^## /m).slice(1)) {
    const nl = part.indexOf('\n');
    const head = (nl < 0 ? part : part.slice(0, nl)).trim().toLowerCase();
    const text = (nl < 0 ? '' : part.slice(nl + 1)).trim();
    if (head && text) out[head] = text;
  }
  return out;
}

/**
 * The "Hold ideas to the seed" rules from `hold.md`, one block per step, as `{{hold_block}}` text.
 * Only runs with `holdToSeed` load it; for the rest the placeholder renders empty.
 */
export async function loadHold(prompts: PromptSource): Promise<{ diverge: string; judge: string }> {
  const s = sections(await prompts('hold.md'));
  const block = (text: string | undefined) => (text ? `\n${text}\n` : '');
  return { diverge: block(s.diverge), judge: block(s.judge) };
}

/** Replaces {{name}} placeholders. Unknown placeholders are left as they are. */
export function render(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, key: string) => (key in vars ? vars[key] : whole));
}
