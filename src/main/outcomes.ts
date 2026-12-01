// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { git, sameProjectRuns, slugify, titleOf } from './runs';
import type { Candidate, DesignOutcome, OutcomeState, ProjectInfo, RunRecord } from './types';
import { cardFor, OUTCOME_LABEL } from './types';

/**
 * What came of earlier designs on a project: each design this app wrote for the folder (any seed) is checked against
 * the project's history since the commit it was designed against. No model reads anything; the state rests only on
 * which of the files the design names changed, and on commit messages that name the design (`Design: <slug>`, which
 * the Claude Code handoff suggests). Diverge and judge read the result so nothing already built is pitched again.
 */

/**
 * A commit that changes more than this many files inside the folder is sweeping (a refactor, a batch commit, an
 * initial import). It never counts toward Probably built: this repository's own commits touched 29, 38 and 39 files,
 * and counting them would mark every earlier design as built.
 */
const SWEEPING_FILES = 20;
/**
 * A file is busy (a shared module everything touches) when it changed in more than this share of the ordinary commits
 * before the design: the last BUSY_WINDOW commits up to the base that touch SWEEPING_FILES files or fewer, and only
 * when there are at least BUSY_MIN_COMMITS of them. Busy files appear in the counts but never decide a state, or every
 * design that names the busy file would look started. Commits made since the design never make a file busy: measured
 * over those, a design built in four focused commits hid itself (its own files "change in most commits").
 */
const BUSY_SHARE = 0.5;
const BUSY_MIN_COMMITS = 4;
const BUSY_WINDOW = 30;
/** Probably built by overlap alone needs at least this many weighed files: one changed file out of one is not a strong overlap. */
const MIN_OVERLAP_FILES = 3;
/** A shorter slug ("idea", "fix-it") matches unrelated commit messages, so it gets no slug test. */
const MIN_SLUG_LENGTH = 10;
/** Only the newest designs are checked; the rest are counted as "and N older". */
const MAX_CHECKED = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The slug a commit names a design by. The handoff's `Design:` suggestion and the search use this one helper. */
export function designSlug(design: string, fallbackTitle: string): string {
  return slugify(titleOf(design, fallbackTitle));
}

/**
 * True when a commit message names the design: `Design: <slug>` (what the handoff suggests, honoured at any length),
 * or the slug on its own when it is long enough not to be an accident. The slug must stand as a whole: "resume-a-run"
 * is not named by "resume-a-run-from-the-brief".
 */
export function namesDesign(message: string, slug: string): boolean {
  if (!slug) return false;
  const m = message.toLowerCase();
  const s = slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (new RegExp(`(?<![a-z])design:\\s*${s}(?![a-z0-9-])`).test(m)) return true;
  return s.length >= MIN_SLUG_LENGTH && new RegExp(`(?<![a-z0-9-])${s}(?![a-z0-9-])`).test(m);
}

const normalise = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** The lines of a `## ` section, up to the next `## ` heading. */
function sectionLines(design: string, heading: string): string[] {
  const lines = design.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading}\\b`, 'i').test(l));
  if (start < 0) return [];
  const out: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (/^##\s/.test(l)) break;
    out.push(l);
  }
  return out;
}

/** `a/{b,c}.ts` → `a/b.ts`, `a/c.ts`; only groups with a comma, so `{{placeholders}}` stay as they are. */
function expandBraces(t: string): string[] {
  const m = /\{([^{}]*,[^{}]*)\}/.exec(t);
  if (!m) return [t];
  return m[1].split(',').flatMap((p) => expandBraces(t.slice(0, m.index) + p.trim() + t.slice(m.index + m[0].length)));
}

/** One raw token as candidate paths: no spaces, no line suffixes, braces expanded, nothing under docs/ideas/. */
function cleanToken(raw: string): string[] {
  let t = raw.trim();
  if (!t || /\s/.test(t)) return [];
  t = t
    .replace(/^\.\//, '')
    .replace(/\(\)$/, '')
    .replace(/(:\d+(-\d+)?|#L\d+(-L?\d+)?)$/, '')
    .replace(/[),.;:]+$/, '');
  return expandBraces(t).filter((x) => x && !x.startsWith('/') && !x.startsWith('docs/ideas/') && !/[\\%<>*?|"'`$]/.test(x));
}

/**
 * The tokens a design names as files: backticked tokens in `## Hidden mechanism`, and in `## Build plan` up to the
 * first line that starts with "Phase 2" (Phase 2 files would dilute every count). `fromCard` holds path-like words
 * from the card's `leans_on`, which is prose; those name existing material, so they never become planned files.
 */
export function designTokens(design: string, card?: Pick<Candidate, 'leans_on'>): { fromDesign: string[]; fromCard: string[] } {
  const plan: string[] = [];
  for (const l of sectionLines(design, 'Build plan')) {
    if (/^[#*\-\s]*Phase 2/i.test(l)) break;
    plan.push(l);
  }
  const text = [...sectionLines(design, 'Hidden mechanism'), ...plan].join('\n');
  const fromDesign = [...text.matchAll(/`([^`\n]+)`/g)].flatMap((m) => cleanToken(m[1]));
  const fromCard = (Array.isArray(card?.leans_on) ? card.leans_on : [])
    .flatMap((entry) => String(entry).split(/[\s,;]+/))
    .map((w) => w.replace(/^[(["'`]+/, '').replace(/[)\]"'`.:]+$/, ''))
    .filter((w) => w.includes('/') || /\.[A-Za-z0-9]+$/.test(w))
    .flatMap(cleanToken);
  return { fromDesign: [...new Set(fromDesign)], fromCard: [...new Set(fromCard)] };
}

/** Files a design names, relative to the project folder: present at the base, planned and created since, planned and missing. */
export type NamedFiles = { atBase: string[]; created: string[]; missing: string[] };

/** File lists to resolve tokens against, all relative to the project folder. */
export type FileLists = { baseFiles: string[]; nowFiles: string[]; prefix: string };

/** Exact path, or an ending (after a `/`) that matches exactly one file. A repo-top path is tried without the folder's prefix. */
function resolveIn(token: string, files: string[], set: Set<string>, prefix: string): string | undefined {
  const tries = prefix && token.startsWith(prefix) ? [token, token.slice(prefix.length)] : [token];
  for (const t of tries) {
    if (set.has(t)) return t;
    const hits = files.filter((f) => f.endsWith(`/${t}`));
    if (hits.length === 1) return hits[0];
  }
  return undefined;
}

/** A token that reads as a new file's path: folder segments and a file name with an extension. */
const PLANNED_PATH = /^[\w.@+-]+(\/[\w.@+-]+)*\/[\w@+-][\w.@+-]*\.[A-Za-z0-9]+$/;

/**
 * Resolves a design's tokens against the project as it was at the base commit and as it is now. A token without `/`
 * that resolves nowhere is dropped (`run.id`, `choose()`); one with `/` absent at the base is a planned file, created
 * when it exists now and missing when it does not.
 */
export function designFiles(design: string, card: Pick<Candidate, 'leans_on'> | undefined, lists: FileLists): NamedFiles {
  const { fromDesign, fromCard } = designTokens(design, card);
  const baseSet = new Set(lists.baseFiles);
  const nowSet = new Set(lists.nowFiles);
  const atBase = new Set<string>();
  const created = new Set<string>();
  const missing = new Set<string>();
  const add = (token: string, mayBePlanned: boolean) => {
    const hit = resolveIn(token, lists.baseFiles, baseSet, lists.prefix);
    if (hit) {
      if (!hit.startsWith('docs/ideas/')) atBase.add(hit);
      return;
    }
    if (!mayBePlanned || !token.includes('/')) return;
    const t = lists.prefix && token.startsWith(lists.prefix) ? token.slice(lists.prefix.length) : token;
    if (!PLANNED_PATH.test(t)) return;
    const now = resolveIn(t, lists.nowFiles, nowSet, '');
    if (now && !baseSet.has(now)) created.add(now);
    else if (!now) missing.add(t);
  };
  for (const t of fromDesign) add(t, true);
  for (const t of fromCard) add(t, false);
  for (const f of created) missing.delete(f);
  return { atBase: [...atBase], created: [...created], missing: [...missing] };
}

type Commit = { sha: string; date: string; subject: string; files: Set<string> };
/** `messages`: every commit since the base with its whole message, newest first, whatever folder it touched. */
type BaseInfo = { baseFiles: string[]; commits: Commit[]; busy: Set<string>; messages: { sha: string; date: string; text: string }[] };
type GitContext = { dir: string; prefix: string; nowFiles: string[]; dirty: Set<string>; bases: Map<string, Promise<BaseInfo | null>> };

const nulList = (s: string | undefined) => (s ?? '').split('\0').filter(Boolean);

async function gitContext(dir: string): Promise<GitContext | null> {
  const head = (await git(dir, ['rev-parse', 'HEAD']))?.trim();
  if (!head || !/^[0-9a-f]{40}$/.test(head)) return null;
  const prefix = (await git(dir, ['rev-parse', '--show-prefix']))?.trim() ?? '';
  const nowFiles = nulList(await git(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']));
  // Porcelain paths are relative to the repo top, as in projectHead(); the folder's prefix makes them folder-relative.
  const entries = nulList(await git(dir, ['status', '--porcelain', '-z', '-uall', '--', '.']));
  const dirty = new Set<string>();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.length < 4 || e[2] !== ' ') continue;
    const p = e.slice(3);
    dirty.add(prefix && p.startsWith(prefix) ? p.slice(prefix.length) : p);
    // A rename or copy is followed by its old path, which has no status of its own.
    if (/[RC]/.test(e.slice(0, 2))) i++;
  }
  return { dir, prefix, nowFiles, dirty, bases: new Map() };
}

function baseInfo(ctx: GitContext, base: string): Promise<BaseInfo | null> {
  let p = ctx.bases.get(base);
  if (!p) {
    p = (async () => {
      // --no-renames: a renamed file shows as its old path deleted and its new path added, so it counts as changed.
      const fileLog = ['-c', 'core.quotePath=false', 'log', '--relative', '--no-renames', '--name-only', '--format=%x1e%h%x1f%aI%x1f%s'];
      const tree = await git(ctx.dir, ['ls-tree', '-r', '-z', '--name-only', base]);
      const log = await git(ctx.dir, [...fileLog, `${base}..HEAD`, '--', '.']);
      // Messages come from their own call: bodies would read as file names in the log above, and a commit that names
      // the design may touch nothing in this folder.
      const said = await git(ctx.dir, ['log', '--format=%x1e%h%x1f%as%x1f%B', `${base}..HEAD`]);
      const before = await git(ctx.dir, [...fileLog, '-n', String(BUSY_WINDOW * 2), base, '--', '.']);
      if (tree === undefined || log === undefined || said === undefined) return null;
      const parse = (text: string): Commit[] =>
        text
          .split('\x1e')
          .slice(1)
          .map((chunk) => {
            const [first, ...rest] = chunk.split(/\r?\n/);
            const [sha, date, subject] = first.split('\x1f');
            return { sha, date, subject: subject ?? '', files: new Set(rest.map((l) => l.trim()).filter(Boolean)) };
          });
      const commits = parse(log);
      const messages = said
        .split('\x1e')
        .slice(1)
        .map((chunk) => {
          const [sha, date, ...text] = chunk.split('\x1f');
          return { sha, date, text: text.join('\x1f').trim() };
        });
      const busy = new Set<string>();
      const earlier = parse(before ?? '')
        .filter((c) => c.files.size > 0 && c.files.size <= SWEEPING_FILES)
        .slice(0, BUSY_WINDOW);
      if (earlier.length >= BUSY_MIN_COMMITS) {
        const counts = new Map<string, number>();
        for (const c of earlier) for (const f of c.files) counts.set(f, (counts.get(f) ?? 0) + 1);
        for (const [f, n] of counts) if (n > BUSY_SHARE * earlier.length) busy.add(f);
      }
      return { baseFiles: nulList(tree), commits, busy, messages };
    })();
    ctx.bases.set(base, p);
  }
  return p;
}

const daysText = (n: number) => (n <= 0 ? 'the same day' : n === 1 ? '1 day' : `${n} days`);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** When a design was written and the project's commit at that moment, as far as the record knows. */
type DesignedAt = { head?: string; time: string };

/**
 * The commit a design is measured from: the one recorded when it was written, as long as it still exists and today's
 * history descends from it. After an amend, a rebase or a squash it does not, and counting from it would sweep in work
 * from before the design; then, and for records that never stored one, it is the newest commit written before the
 * design's time. "Written" is the author date, which an amend or a rebase keeps: by commit date the rewritten commits
 * would all look newer than the design and count as work done since.
 */
async function baseCommit(ctx: GitContext, at: DesignedAt): Promise<string | undefined> {
  if (at.head && /^[0-9a-f]{40}$/.test(at.head)) {
    const exists = (await git(ctx.dir, ['cat-file', '-e', `${at.head}^{commit}`])) !== undefined;
    // --is-ancestor prints nothing: success is an empty string, failure is undefined.
    if (exists && (await git(ctx.dir, ['merge-base', '--is-ancestor', at.head, 'HEAD'])) !== undefined) return at.head;
  }
  const designed = Date.parse(at.time);
  const log = (await git(ctx.dir, ['log', '-n', '2000', '--format=%H%x1f%aI', 'HEAD'])) ?? '';
  for (const line of log.split(/\r?\n/)) {
    const [sha, written] = line.split('\x1f');
    if (sha && Date.parse(written) <= designed) return sha;
  }
  return undefined;
}

/** The state and evidence of one design in a git project. */
async function checkDesign(ctx: GitContext, at: DesignedAt, design: string, card: Winner | undefined, fallbackTitle: string): Promise<{ state: OutcomeState; evidence: string }> {
  const base = await baseCommit(ctx, at);
  if (!base) return { state: 'unknown', evidence: 'There was no commit yet when it was designed, or the history from then is gone.' };
  const info = await baseInfo(ctx, base);
  if (!info) return { state: 'unknown', evidence: "The project's history could not be read." };

  const named = designFiles(design, card, { baseFiles: info.baseFiles, nowFiles: ctx.nowFiles, prefix: ctx.prefix });
  // A planned path that is on disk but not in git's list (ignored build output) was never a file to create.
  const reallyMissing: string[] = [];
  for (const f of named.missing) if (!(await fs.stat(path.join(ctx.dir, f)).catch(() => null))) reallyMissing.push(f);
  named.missing = reallyMissing;
  const planned = [...named.created, ...named.missing];
  const all = [...named.atBase, ...planned];
  if (!all.length) return { state: 'unknown', evidence: 'It names no files that could be found in the project.' };

  const { commits, busy } = info;
  const ordinary = commits.filter((c) => c.files.size <= SWEEPING_FILES);
  const inCommits = (f: string) => commits.some((c) => c.files.has(f));
  const inOrdinary = (f: string) => ordinary.some((c) => c.files.has(f));
  const inDirty = (f: string) => ctx.dirty.has(f);
  const changed = all.filter((f) => inCommits(f) || inDirty(f));
  const weighed = all.filter((f) => !busy.has(f));

  // Built: a commit message names the design. The oldest such commit is the one that built it.
  const slug = designSlug(design, fallbackTitle);
  const naming = info.messages.filter((c) => namesDesign(c.text, slug));
  const namedBy = naming.length ? { sha: naming[naming.length - 1].sha, date: naming[naming.length - 1].date } : undefined;

  let state: OutcomeState;
  const plannedOk = planned.length > 0 && planned.every((f) => !busy.has(f) && inOrdinary(f));
  const others = weighed.filter((f) => !planned.includes(f));
  // A design that planned new files and has none of them is not built, however many of its other files changed since.
  const noneCreated = planned.length > 0 && named.created.length === 0;
  if (namedBy) state = 'built';
  else if (plannedOk && others.filter(inOrdinary).length * 2 >= others.length) state = 'likely';
  else if (!noneCreated && weighed.length >= MIN_OVERLAP_FILES && weighed.filter(inOrdinary).length * 3 >= weighed.length * 2) state = 'likely';
  else if (named.created.some((f) => !busy.has(f)) || weighed.some((f) => inCommits(f) || inDirty(f))) state = 'started';
  else if (changed.length) state = 'unknown';
  else state = 'untouched';

  // The evidence: who named it, the counts, where the changes came from, and when.
  const parts: string[] = [];
  if (namedBy) parts.push(`commit ${namedBy.sha} (${namedBy.date}) names it; `);
  else if (state === 'unknown') parts.push('only files that change in most commits were touched, which says nothing about this design; ');
  parts.push(`${changed.length} of ${all.length} ${plural(all.length, 'file', 'files')} changed`);
  const touching = commits.filter((c) => all.some((f) => c.files.has(f)));
  if (changed.length) {
    if (!touching.length) parts.push(' only in uncommitted work');
    else if (!changed.some(inOrdinary)) {
      const big = touching.filter((c) => c.files.size > SWEEPING_FILES);
      parts.push(
        big.length === 1
          ? ` only inside a ${big[0].files.size}-file commit (${big[0].sha})`
          : ` only inside ${big.length} large commits (${big.map((c) => `${c.files.size} files`).join(', ')})`,
      );
    }
    const first = touching[touching.length - 1];
    if (first) {
      const days = Math.floor((Date.parse(first.date) - Date.parse(at.time)) / DAY_MS);
      parts.push(days <= 0 ? ', the first the same day as the design' : `, the first ${daysText(days)} after the design`);
    }
  } else {
    parts.push(' since it was designed');
  }
  const busyNamed = all.filter((f) => busy.has(f)).length;
  if (busyNamed) parts.push(`; ${busyNamed} of them change in most commits and were not weighed`);
  if (planned.length === 1) parts.push(`; the new file it planned ${named.created.length ? 'exists' : 'does not exist yet'}`);
  else if (planned.length) parts.push(`; ${named.created.length} of the ${planned.length} new files it planned ${plural(named.created.length, 'exists', 'exist')}`);
  return { state, evidence: `${capital(parts.join(''))}.` };
}

/** Without git: tokens by exact path only, Started when a named file was modified after the design. Never higher. */
async function checkWithoutGit(dir: string, at: DesignedAt, design: string, card: Winner | undefined): Promise<{ state: OutcomeState; evidence: string }> {
  const { fromDesign, fromCard } = designTokens(design, card);
  const since = Date.parse(at.time);
  let found = 0;
  let after = 0;
  for (const t of new Set([...fromDesign, ...fromCard])) {
    const st = await fs.stat(path.join(dir, t)).catch(() => null);
    if (!st?.isFile()) continue;
    found++;
    if (st.mtimeMs > since) after++;
  }
  if (!found) return { state: 'unknown', evidence: 'It names no files that could be found in the project.' };
  return {
    state: after ? 'started' : 'untouched',
    evidence: `${after} of ${found} ${plural(found, 'file', 'files')} modified after the design, by file dates (the project has no git history).`,
  };
}

type Winner = NonNullable<ReturnType<typeof cardFor>>;

/**
 * Every design earlier runs wrote for this project folder (first designs and extras, any seed), newest first, one per
 * title, checked against the project's history. Only the newest ten are checked; `older` counts the rest. A GitHub
 * project (a fresh clone each time) gets nothing. Never throws: any error gives an empty result, and never fails a run.
 */
export async function findDesignOutcomes(runsDir: string, project: ProjectInfo): Promise<{ outcomes: DesignOutcome[]; older: number }> {
  const empty = { outcomes: [] as DesignOutcome[], older: 0 };
  if (project.kind === 'github') return empty;
  try {
    if (!(await fs.stat(project.path).catch(() => null))?.isDirectory()) return empty;
    type Item = { run: RunRecord; cardId: string; design: string; designTranslated?: string; savedPaths?: string[]; card?: Winner; title: string; at: DesignedAt };
    const items: Item[] = [];
    const seen = new Set<string>();
    for await (const run of sameProjectRuns(runsDir, project)) {
      // Extras were designed after the run's first design, so they come first.
      // Where each design is measured from. Records from before designedAt/designedHead existed: a first design
      // falls back to the brief's commit, unless the run was reconvened (it inherited an older run's commit); an
      // extra, designed some time after the run began, to the last time the run changed.
      const first: DesignedAt = { head: run.designedHead ?? (run.reconvenedFrom ? undefined : run.projectHead?.split('+')[0]), time: run.designedAt ?? run.createdAt };
      const entries = [
        ...[...(run.moreDesigns ?? [])]
          .reverse()
          .filter((e) => e.design)
          .map((e) => ({ cardId: e.cardId, design: e.design!, designTranslated: e.designTranslated, savedPaths: e.savedPaths, at: { head: e.designedHead, time: e.designedAt ?? run.updatedAt ?? run.createdAt } })),
        ...(run.design ? [{ cardId: run.chosenId ?? '', design: run.design, designTranslated: run.designTranslated, savedPaths: run.savedPaths, at: first }] : []),
      ];
      for (const e of entries) {
        const card = e.cardId ? cardFor(run, e.cardId) : undefined;
        const title = titleOf(e.design, card?.title ?? run.idea.slice(0, 60));
        const key = normalise(title);
        if (seen.has(key)) continue;
        seen.add(key);
        items.push({ run, ...e, card, title });
      }
    }
    if (!items.length) return empty;
    const checked = items.slice(0, MAX_CHECKED);
    const ctx = await gitContext(project.path);
    const outcomes: DesignOutcome[] = [];
    for (const it of checked) {
      const { state, evidence } = ctx ? await checkDesign(ctx, it.at, it.design, it.card, it.title) : await checkWithoutGit(project.path, it.at, it.design, it.card);
      const shownTitle = it.designTranslated ? titleOf(it.designTranslated, '') || undefined : undefined;
      const savedPath = it.savedPaths?.[0];
      outcomes.push({
        runId: it.run.id,
        cardId: it.cardId,
        title: it.title,
        shownTitle: shownTitle && shownTitle !== it.title ? shownTitle : undefined,
        designedOn: it.at.time.slice(0, 10),
        state,
        evidence,
        savedPath,
        savedFileGone: savedPath && !(await fs.stat(savedPath).catch(() => null)) ? true : undefined,
      });
    }
    return { outcomes, older: items.length - checked.length };
  } catch {
    return empty;
  }
}

/** The block diverge and judge read, `{{outcomes_block}}`; empty when nothing was designed here before. */
export function outcomesBlock(outcomes: DesignOutcome[]): string {
  if (!outcomes.length) return '';
  const lines = outcomes.map((o) => `- ${OUTCOME_LABEL[o.state]}: "${o.title}" (designed ${o.designedOn}). ${o.evidence}`);
  return `
<earlier_outcomes>
This app designed these for this project before, in earlier runs with any seed. Each was checked against the project's history since it was designed: the state rests only on which of its files changed and on commit messages that name it, so read it as evidence, not as fact.

${lines.join('\n')}

- Never pitch a Built design again as if it were new.
- Probably built is a guess from which files changed, and other work touches the same files. Check it against the brief: if the brief shows the idea in the project, treat it as Built; if it does not, the idea may be pitched, and the candidate says in why_it_fits that the history suggests it may already exist.
- A Started design may seed a candidate that finishes it; that candidate says so in why_it_fits ("Finishes ...").
- Extending a Built design is allowed; the candidate says which design it extends.
- Not touched is neither approval nor rejection: the author may simply not have got to it.
</earlier_outcomes>
`;
}
