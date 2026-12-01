// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// What the Activity log says. The engines report what they do as tool calls ("Read prompts/judge.md",
// "$ git log --oneline -40"): true, but written for a programmer, and full of paths and file endings that mean
// nothing to most people. This turns each one into a line of plain talk in the seed's voice: what it is doing, with
// enough detail that it does not look random (the name of the thing, the words searched for), and never a path or a
// file ending (2026-11-11, at the author's request). The raw lines still go to the app's log file. Pure text in,
// text out, so it is tested (test/narrate.test.ts). The lines themselves are in the catalogs (`narrate.*`), so the
// seed speaks the app's language.

import { t, type MsgKey } from './i18n';

const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|py|rs|go|java|cs|cpp|cc|c|h|hpp|rb|php|swift|kt|lua|gd|sh|ps1|sql|vue|svelte)$/i;
const NOTES = /\.(md|markdown|txt|rst|adoc)$/i;
const DATA = /\.(json|ya?ml|toml|ini|xml|csv|tsv|lock)$/i;
const PICTURE = /\.(png|jpe?g|gif|webp|svg|bmp|ico)$/i;
const DOCUMENT = /\.(pdf|docx?|odt|rtf|epub)$/i;
const LOOK = /\.(css|scss|less|html?)$/i;

/** One of several ways to say the same thing, so twenty files in a row do not read as a machine. */
const pick = (n: number, options: MsgKey[], vars?: Record<string, string>): string => t(options[n % options.length], vars);

/** The words of a file's name, without its folders or its ending: "src/main/runActions.ts" becomes "run actions". */
function wordsOf(file: string): { name: string; folder: string } {
  const parts = file.replace(/\\/g, '/').split('/').filter(Boolean);
  const base = parts.pop() ?? '';
  const folder = parts.pop() ?? '';
  const human = (s: string): string =>
    s
      .replace(/\.part-?\d+.*$/i, '')
      .replace(/(\.[A-Za-z0-9]{1,8})+$/, '')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[-_.]+/g, ' ')
      .trim()
      .toLowerCase();
  return { name: human(base) || t('narrate.aFile'), folder: human(folder) };
}

function reading(file: string, n: number): string {
  const { name, folder } = wordsOf(file);
  // "index", "main" and the like say nothing alone; the folder they sit in does.
  const what = /^(index|main|mod|init|app|lib)$/.test(name) && folder ? t('narrate.heartOf', { folder }) : t('narrate.named', { name });
  if (PICTURE.test(file)) return pick(n, ['narrate.picture.1', 'narrate.picture.2', 'narrate.picture.3'], { what });
  if (DOCUMENT.test(file)) return pick(n, ['narrate.document.1', 'narrate.document.2', 'narrate.document.3'], { what });
  if (/^readme$/i.test(name)) return pick(n, ['narrate.readme.1', 'narrate.readme.2']);
  if (/^(claude|agents|contributing)$/i.test(name)) return t('narrate.rules');
  if (/^package(-lock)?$/i.test(name) || /^(requirements|cargo|gemfile|go)$/i.test(name)) return t('narrate.parts');
  if (NOTES.test(file)) return pick(n, ['narrate.notes.1', 'narrate.notes.2', 'narrate.notes.3', 'narrate.notes.4'], { what });
  if (DATA.test(file)) return pick(n, ['narrate.data.1', 'narrate.data.2'], { what });
  if (LOOK.test(file)) return pick(n, ['narrate.look.1', 'narrate.look.2'], { what });
  if (CODE.test(file)) return pick(n, ['narrate.code.1', 'narrate.code.2', 'narrate.code.3', 'narrate.code.4', 'narrate.code.5'], { what });
  return pick(n, ['narrate.other.1', 'narrate.other.2'], { what });
}

/** What a listing is after, and the three ways to say it. Whole sentences: "the pictures" is not the same word in every sentence of every language. */
const LISTS = {
  pictures: ['narrate.list.pictures.1', 'narrate.list.pictures.2', 'narrate.list.pictures.3'],
  notes: ['narrate.list.notes.1', 'narrate.list.notes.2', 'narrate.list.notes.3'],
  documents: ['narrate.list.documents.1', 'narrate.list.documents.2', 'narrate.list.documents.3'],
  code: ['narrate.list.code.1', 'narrate.list.code.2', 'narrate.list.code.3'],
  data: ['narrate.list.data.1', 'narrate.list.data.2', 'narrate.list.data.3'],
  anything: ['narrate.list.anything.1', 'narrate.list.anything.2', 'narrate.list.anything.3'],
} satisfies Record<string, MsgKey[]>;

function lookingFor(pattern: string, n: number): string {
  const what: keyof typeof LISTS =
    PICTURE.test(pattern) || /png|jpe?g|svg/.test(pattern)
      ? 'pictures'
      : NOTES.test(pattern) || /\bmd\b/.test(pattern)
        ? 'notes'
        : DOCUMENT.test(pattern) || /pdf/.test(pattern)
          ? 'documents'
          : CODE.test(pattern) || /\b(ts|js|py)\b/.test(pattern)
            ? 'code'
            : DATA.test(pattern) || /json/.test(pattern)
              ? 'data'
              : 'anything';
  return pick(n, LISTS[what]);
}

/** A search pattern as a person would say it: the plain words in it. */
function searchWords(pattern: string): string {
  const words = pattern
    .replace(/\\[bBdDsSwW]/g, ' ')
    .replace(/[\\^$.*+?()[\]{}|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return words.length > 48 ? `${words.slice(0, 46)}…` : words;
}

function searching(pattern: string, n: number): string {
  const words = searchWords(pattern);
  if (!words) return pick(n, ['narrate.searchPattern.1', 'narrate.searchPattern.2']);
  return pick(n, ['narrate.search.1', 'narrate.search.2', 'narrate.search.3'], { words });
}

function shell(command: string, n: number): string {
  // "cd somewhere && git log …": the part that says what is being done is the one after the cd.
  const part = command.split(/&&|;/).map((s) => s.trim()).find((s) => s && !/^cd\b/.test(s)) ?? command.trim();
  const first = part.split(/\s+/)[0] ?? '';
  if (first === 'git') {
    const sub = part.split(/\s+/).find((w, i) => i > 0 && !w.startsWith('-')) ?? '';
    const count = /(?:-n\s*|-)(\d{1,4})\b/.exec(part)?.[1];
    if (sub === 'log') return count ? t('narrate.history.last', { count }) : pick(n, ['narrate.history.log.1', 'narrate.history.log.2']);
    if (sub === 'show') return pick(n, ['narrate.history.show.1', 'narrate.history.show.2']);
    if (sub === 'diff') return t('narrate.history.diff');
    if (sub === 'status') return t('narrate.history.status');
    if (sub === 'blame') return t('narrate.history.blame');
    if (sub === 'branch' || sub === 'tag') return t('narrate.history.branch');
    return t('narrate.history.other');
  }
  if (/^(ls|dir|find|tree)$/.test(first)) return pick(n, ['narrate.folders.1', 'narrate.folders.2', 'narrate.folders.3']);
  if (/^(cat|head|tail|less|more)$/.test(first)) return pick(n, ['narrate.skim.1', 'narrate.skim.2']);
  if (/^(grep|rg|ag)$/.test(first)) return pick(n, ['narrate.searchFiles.1', 'narrate.searchFiles.2']);
  if (first === 'wc') return t('narrate.measure');
  if (/^(sort|cut|uniq)$/.test(first)) return t('narrate.sort');
  return pick(n, ['narrate.check.1', 'narrate.check.2']);
}

/**
 * One Activity line as the person reads it. `n` only varies the wording. Tool calls are retold; what the app itself
 * says (info, done) is already prose and stays; an error stays word for word, except a refused command, which is
 * said without the command.
 */
export function narrate(kind: string, text: string, n: number): string {
  if (kind === 'tool') {
    const read = /^Read (.+)$/.exec(text);
    if (read) return reading(read[1], n);
    const glob = /^Glob (\S+)/.exec(text);
    if (glob) return lookingFor(glob[1], n);
    const grep = /^Grep "(.*?)"(?: in .+)?$/.exec(text);
    if (grep) return searching(grep[1], n);
    if (text.startsWith('$ ')) return shell(text.slice(2), n);
    return pick(n, ['narrate.thinking.1', 'narrate.thinking.2']);
  }
  if (kind === 'error' && /^Refused: /.test(text)) return t('narrate.refused');
  if (kind === 'info') {
    const engine = /^(Claude Code|Codex|OpenCode) · (.+)$/.exec(text);
    if (engine) return t('narrate.engine', { engine: engine[1], model: engine[2] });
  }
  return text;
}
