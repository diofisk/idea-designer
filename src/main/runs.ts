// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { writeFileAtomic } from './fsx';
import { withSafeGit } from './gitEnv';
import { HANDOFF_SAVE } from './handoffKind';
import type { Candidate, HandoffKind, ProjectInfo, ProjectReading, RunRecord, RunSummary } from './types';
import { cardFor, seedBound, setAsideCandidate } from './types';

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'idea'
  );
}

export function designTitle(run: RunRecord): string {
  const m = run.design ? /^#\s+(.+)$/m.exec(run.design) : null;
  if (m) return m[1].trim();
  const w = run.chosenId ? cardFor(run, run.chosenId) : undefined;
  return w?.title ?? run.idea.slice(0, 60);
}

/** One save at a time per file, serialized when the write starts so it always captures the latest state (fsx.ts). */
export function saveRun(dir: string, run: RunRecord): Promise<void> {
  return writeFileAtomic(path.join(dir, `${run.id}.json`), () => JSON.stringify(run, null, 2));
}

export async function loadRun(dir: string, id: string): Promise<RunRecord | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  try {
    const run = JSON.parse(await fs.readFile(path.join(dir, `${id}.json`), 'utf8')) as RunRecord;
    // Any other JSON file in the folder (the CLI's --out can be a project folder with a package.json) is not a run.
    if (!run || typeof run !== 'object' || typeof run.idea !== 'string' || typeof run.project?.path !== 'string') return null;
    // Records written by 0.1.0 predate engines.
    if (!run.backend) run.backend = 'claude';
    if (!run.stats) run.stats = {};
    return run;
  } catch {
    return null;
  }
}

export async function listRuns(dir: string): Promise<RunSummary[]> {
  let names: string[] = [];
  try {
    names = (await fs.readdir(dir)).filter((n) => n.endsWith('.json'));
  } catch {
    return [];
  }
  const out: RunSummary[] = [];
  for (const n of names) {
    const run = await loadRun(dir, n.replace(/\.json$/, ''));
    if (!run) continue;
    out.push({
      id: run.id,
      createdAt: run.createdAt,
      idea: run.idea,
      status: run.status,
      project: run.project,
      backend: run.backend,
      model: run.model,
      readingOnly: run.readingOnly,
      title: run.design ? designTitle(run) : undefined,
    });
  }
  // Every run, newest first. The window shows the newest and offers the rest: a cap here once left runs on disk
  // that nothing could reach.
  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/** A read-only git call in `dir`; undefined when it fails (no git, not a repository, bad revision). */
export function git(dir: string, args: string[]): Promise<string | undefined> {
  return new Promise((resolve) => {
    // --no-optional-locks: status must not refresh the project's index, since the project is never written to.
    execFile('git', ['--no-optional-locks', '-C', dir, ...args], { windowsHide: true, timeout: 10000, maxBuffer: 32 * 1024 * 1024, env: withSafeGit() }, (err, stdout) =>
      resolve(err ? undefined : stdout),
    );
  });
}

/** Past this many uncommitted files the state is not fingerprinted; the brief then lasts a day, as without git. */
const MAX_DIRTY_FILES = 5000;

/**
 * A fingerprint of the project's state for brief reuse: its commit, plus the uncommitted and untracked files under the
 * folder (path, size and modified time) when there are any. HEAD alone missed uncommitted work, and a folder inside a
 * larger repo (a monorepo package, a home-directory dotfiles repo) whose files are untracked. Undefined when the
 * folder is not in a git checkout, git is not installed, or there are too many changes to fingerprint.
 */
export async function projectHead(dir: string): Promise<string | undefined> {
  const sha = (await git(dir, ['rev-parse', 'HEAD']))?.trim();
  if (!sha || !/^[0-9a-f]{40}$/.test(sha)) return undefined;
  const top = (await git(dir, ['rev-parse', '--show-toplevel']))?.trim();
  // Porcelain paths are relative to the repo top, and `-- .` keeps the list to this folder. docs/ideas is left out:
  // it holds what this app's own Save writes, and counting it made every Save end the reuse of the brief it came from.
  const status = await git(dir, ['status', '--porcelain', '-z', '-uall', '--', '.', ':(exclude,icase)docs/ideas']);
  if (!top || status === undefined) return undefined;
  const entries = status.split('\0').filter(Boolean);
  if (!entries.length) return sha;
  if (entries.length > MAX_DIRTY_FILES) return undefined;
  const h = createHash('sha256');
  for (const e of entries) {
    h.update(`${e}\0`);
    // "XY path"; the extra entry after a rename (the old path) has no status and simply fails to stat.
    const st = e.length > 3 && e[2] === ' ' ? await fs.stat(path.join(top, e.slice(3))).catch(() => null) : null;
    h.update(st ? `${st.size}:${st.mtimeMs}\0` : '-\0');
  }
  return `${sha}+${h.digest('hex').slice(0, 16)}`;
}

const normalise = (s: string | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * True when two paths name the same folder. Windows does not tell `C:\Games\Foo` from `c:\games\foo\`, so neither
 * does this: a path typed in another case once lost the project its brief, its earlier picks and its outcomes.
 */
export function sameProjectPath(a: string, b: string): boolean {
  const norm = (p: string) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  return norm(a) === norm(b);
}

/** How long a brief of a project without git history is trusted before exploring again. */
const UNTRACKED_BRIEF_TTL_MS = 24 * 60 * 60 * 1000;

/** Saved runs on the same project folder, any seed, newest first. */
export async function* sameProjectRuns(dir: string, project: ProjectInfo): AsyncGenerator<RunRecord> {
  let names: string[] = [];
  try {
    names = (await fs.readdir(dir)).filter((n) => n.endsWith('.json'));
  } catch {
    return;
  }
  for (const n of names.sort().reverse()) {
    const run = await loadRun(dir, n.replace(/\.json$/, ''));
    if (!run) continue;
    if (!sameProjectPath(run.project.path, project.path)) continue;
    yield run;
  }
}

/** Saved runs of the same seed on the same project folder with the same note, newest first. */
async function* sameSeedRuns(dir: string, project: ProjectInfo, idea: string, context: string | undefined): AsyncGenerator<RunRecord> {
  for await (const run of sameProjectRuns(dir, project)) {
    if (normalise(run.idea) !== normalise(idea) || normalise(run.context) !== normalise(context)) continue;
    yield run;
  }
}

/** The project's state when a run's reading was made (runs before 2026-11-11 have only `projectHead`). */
export const briefHeadOf = (run: RunRecord): string | undefined => run.briefHead ?? run.projectHead;

/** `docs/ideas` holds what this app's own Save writes, so it never counts as a change to the project. */
const NOT_THE_APPS = ['--', '.', ':(exclude,icase)docs/ideas'];

/**
 * The files under the folder that differ from the commit in `state` (a `projectHead`): changed, added or deleted since,
 * committed or not, plus untracked ones; and how many files the folder has. Undefined when git cannot say (no git, a
 * commit that is gone, a shallow clone).
 */
export async function changedSince(dir: string, state: string): Promise<{ files: string[]; total: number } | undefined> {
  const sha = state.split('+')[0];
  if (!/^[0-9a-f]{40}$/.test(sha)) return undefined;
  const diff = await git(dir, ['diff', '--relative', '--name-only', sha, ...NOT_THE_APPS]);
  const untracked = await git(dir, ['ls-files', '--others', '--exclude-standard', ...NOT_THE_APPS]);
  const tracked = await git(dir, ['ls-files', ...NOT_THE_APPS]);
  if (diff === undefined || untracked === undefined || tracked === undefined) return undefined;
  const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const files = [...new Set([...lines(diff), ...lines(untracked)])];
  return { files, total: lines(tracked).length + lines(untracked).length };
}

/**
 * How many changed files a reading survives: a few files of a small project, at most twelve of a large one. Past
 * that the next idea reads the whole project again, so small updates cannot pile up into a stale reading: the changes
 * are always counted from the reading, never from the last run that reused it.
 */
export function smallChange(changed: number, total: number): boolean {
  return changed <= Math.min(12, Math.max(3, Math.round(total * 0.2)));
}

/**
 * The newest earlier run whose brief still describes this project: same folder and note, and the same state of the
 * project, or (for a reading of the whole project) a state only a few files away. Exploring is the biggest source of
 * run-to-run variance (it reads different files each time) and about half of what a run costs, so reusing the brief
 * keeps the idea space stable and saves the longest step. A brief the person corrected or checked at the checkpoint
 * wins over an untouched one, including a correction made to a brief that was itself reused. Without git the match is
 * accepted only for a day.
 *
 * Since 2026-11-11 explore reads the whole project and serves every seed. A brief written for one seed (it carries its
 * own "Relevant to the seed" section; `seedBound`) is still reused, but only for that seed (`idea`; null asks for a
 * reading of the whole project) and only in the same state.
 */
export async function findReusableBrief(
  dir: string,
  project: ProjectInfo,
  idea: string | null,
  context: string | undefined,
  head: string | undefined,
): Promise<RunRecord | null> {
  const now = Date.now();
  const changes = new Map<string, Promise<{ files: string[]; total: number } | undefined>>();
  // Newest first, and the first brief that qualifies wins. An edited brief is found before the brief it corrected
  // (it is the newer run), and a newer exploration the person asked for ("Explore again") is found before an older
  // edited brief, which used to win every later run and made Explore again never stick.
  for await (const run of sameProjectRuns(dir, project)) {
    if (normalise(run.context) !== normalise(context)) continue;
    // A reused brief adds nothing over its source unless the person corrected or checked it in that run.
    if (!run.brief || (run.briefFrom && !run.briefEdited && !run.briefChecked)) continue;
    // A brief written before the app read PDFs page by page never saw their pages; explore again instead.
    if (project.pdfCount && !run.pdfsRead) continue;
    // Briefs from before 2026-11-08 lack the Vocabulary section the later steps now write with; explore again.
    if (!/^## Vocabulary/m.test(run.brief)) continue;
    const forOneSeed = seedBound(run.brief);
    if (forOneSeed && (idea === null || normalise(run.idea) !== normalise(idea))) continue;
    const at = briefHeadOf(run);
    if (head) {
      if (at === head) return run;
      if (forOneSeed || !at) continue;
      const sha = at.split('+')[0];
      let p = changes.get(sha);
      if (!p) changes.set(sha, (p = changedSince(project.path, sha)));
      const c = await p;
      if (c && smallChange(c.files.length, c.total)) return run;
    } else if (!at && now - Date.parse(run.createdAt) <= UNTRACKED_BRIEF_TTL_MS) {
      return run;
    }
  }
  return null;
}

/** How far back a reused reading is followed to find when it was really made. */
const MAX_REUSE_CHAIN = 6;

/**
 * What a project's page says about its reading: the reading the next idea would start from, or else the newest one
 * and why the next idea reads the project again (a lot changed, the note changed, or it was read the older way, for
 * one seed). Null when the project was never read. No model is involved: git and the saved runs only.
 */
export async function projectReading(dir: string, project: ProjectInfo, note: string, head: string | undefined): Promise<ProjectReading | null> {
  const reusable = await findReusableBrief(dir, project, null, note || undefined, head);
  let run = reusable;
  if (!run) {
    for await (const r of sameProjectRuns(dir, project)) {
      if (r.brief && !(r.briefFrom && !r.briefEdited && !r.briefChecked)) {
        run = r;
        break;
      }
    }
  }
  if (!run) return null;
  // A reused reading was made when its source was.
  let origin = run;
  for (let i = 0; i < MAX_REUSE_CHAIN && origin.briefFrom; i++) {
    const from = await loadRun(dir, origin.briefFrom);
    if (!from) break;
    origin = from;
  }
  const at = briefHeadOf(run);
  let changes: ProjectReading['changes'] = null;
  if (head && at) changes = at === head ? { files: [], total: 0 } : ((await changedSince(project.path, at)) ?? null);
  let why: ProjectReading['why'];
  if (!reusable) {
    if (seedBound(run.brief)) why = 'seed';
    else if (normalise(run.context) !== normalise(note)) why = 'note';
    else if ((project.pdfCount && !run.pdfsRead) || !/^## Vocabulary/m.test(run.brief ?? '')) why = 'older';
    else why = 'changed';
  }
  return {
    runId: run.id,
    readAt: origin.createdAt,
    backend: origin.backend,
    model: origin.model,
    checked: Boolean(run.briefChecked || run.briefEdited),
    waiting: run.status === 'awaiting_brief',
    reused: Boolean(reusable),
    why,
    seed: seedBound(run.brief) ? run.idea : undefined,
    changes,
  };
}

/** How many earlier runs' winners the judge is shown. */
const PRIOR_RUNS = 2;

/**
 * The winners of the newest earlier runs of this seed on this project, as candidates for the judge.
 * Each run's judge picks from a fresh sample, so two runs of one seed can disagree for no better reason than
 * the draw. Showing the earlier picks makes the new judge beat them or confirm them, and a pick that survives
 * two separate runs is marked as recurring. `sample` 0 tells the judge where they came from.
 */
export async function findPriorWinners(dir: string, project: ProjectInfo, idea: string, context: string | undefined): Promise<Candidate[]> {
  const out: Candidate[] = [];
  const seen = new Set<string>();
  let runsUsed = 0;
  for await (const run of sameSeedRuns(dir, project, idea, context)) {
    if (!run.verdict?.winners.length) continue;
    for (const w of run.verdict.winners) {
      const key = normalise(w.title);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: `p${out.length + 1}`,
        title: w.title,
        surface: w.surface,
        use: w.use,
        payoff: w.payoff,
        mechanism: w.mechanism,
        leans_on: Array.isArray(w.leans_on) ? w.leans_on : [],
        delight_moment: w.delight_moment,
        why_it_fits: w.why_it_fits ?? '',
        risk: w.risk ?? '',
        sample: 0,
        priorRun: run.id,
      });
    }
    if (++runsUsed >= PRIOR_RUNS) break;
  }
  return out;
}

/** How many earlier runs with a verdict are searched for set-aside ideas, and how many ideas come back at most. */
const RETURNING_RUNS = 20;
const RETURNING_MAX = 3;

/**
 * Ideas earlier runs on this folder set aside, under any seed, whose reason may have lapsed because the project has
 * changed since. No model reads anything here: it only decides which ideas are worth the judge's second look, and the
 * judge then tests each old reason against the fresh brief (Pipeline.returningBlock). At most three come back.
 *
 * The newest rejection of an idea decides for it. It is retired when the judge left its `blocker` empty (the reason
 * was about the idea itself: taste, fit, a twin, beaten on merit), skipped when the project is in the same state as
 * when it was set aside, and never returned when it has since won or been designed. Entries from before `blocker`
 * existed come back only on evidence: a file the idea leans on has changed since.
 */
export async function findReturningIdeas(dir: string, project: ProjectInfo, head: string | undefined, priorWinners: Candidate[]): Promise<Candidate[]> {
  const runs: RunRecord[] = [];
  for await (const run of sameProjectRuns(dir, project)) {
    if (!run.verdict) continue;
    runs.push(run);
    if (runs.length >= RETURNING_RUNS) break;
  }
  if (!runs.length) return [];

  // Ideas that already had their day: every winner of those runs, the earlier winners already in the pool, and every
  // card that was designed (a set-aside idea designed anyway included).
  const excluded = new Set(priorWinners.map((w) => normalise(w.title)));
  for (const run of runs) {
    for (const w of Array.isArray(run.verdict?.winners) ? run.verdict.winners : []) excluded.add(normalise(w.title));
    for (const id of [run.chosenId, ...(run.moreDesigns ?? []).map((d) => d.cardId)]) {
      const card = id ? cardFor(run, id) : undefined;
      if (card) excluded.add(normalise(card.title));
    }
  }

  // The files changed between an old commit and now, once per commit; undefined when git cannot say.
  const diffs = new Map<string, Promise<string[] | undefined>>();
  const changedSince = (sha: string): Promise<string[] | undefined> => {
    let p = diffs.get(sha);
    if (!p) {
      p = git(project.path, ['diff', '--name-only', sha, 'HEAD']).then((out) => out?.split(/\r?\n/).map((l) => path.posix.basename(l.trim())).filter(Boolean));
      diffs.set(sha, p);
    }
    return p;
  };

  type Found = { candidate: Candidate; run: RunRecord; reason: string; blocker: string; changed: number; order: number };
  const found: Found[] = [];
  const decided = new Set<string>();
  for (const run of runs) {
    for (const r of Array.isArray(run.verdict?.rejected) ? run.verdict.rejected : []) {
      const c = setAsideCandidate(run, r);
      if (!c) continue;
      const key = normalise(c.title);
      if (decided.has(key)) continue;
      decided.add(key);
      if (excluded.has(key)) continue;
      const legacy = typeof r.blocker !== 'string';
      const blocker = legacy ? '' : (r.blocker as string).trim();
      if (!legacy && !blocker) continue;
      // Nothing has changed since it was set aside, so nothing can have made the reason false.
      if (head && run.projectHead && head === run.projectHead) continue;
      let changed: number | undefined;
      const oldSha = run.projectHead?.split('+')[0];
      if (head && oldSha && /^[0-9a-f]{40}$/.test(oldSha)) {
        const files = await changedSince(oldSha);
        if (files) changed = (Array.isArray(c.leans_on) ? c.leans_on : []).filter((l) => files.some((f) => String(l).includes(f))).length;
      }
      if (legacy) {
        // An earlier winner that later lost was beaten on merit; and without a stated blocker only a changed file counts.
        if (c.sample === 0 || !changed) continue;
      }
      found.push({ candidate: c, run, reason: r.reason, blocker, changed: changed ?? 0, order: found.length });
    }
  }

  return found
    .sort((a, b) => Number(Boolean(b.blocker)) - Number(Boolean(a.blocker)) || b.changed - a.changed || a.order - b.order)
    .slice(0, RETURNING_MAX)
    .map((f, i) => {
      const { priorRun: _priorRun, ...rest } = f.candidate;
      return {
        ...rest,
        id: `r${i + 1}`,
        sample: 0,
        setAside: { runId: f.run.id, on: f.run.createdAt.slice(0, 10), idea: f.run.idea, reason: f.reason, ...(f.blocker ? { blocker: f.blocker } : {}) },
      };
    });
}

/**
 * For the judge, when the pool holds ideas that earlier runs set aside: each one's old reason, and the rule for
 * bringing it back. A reason about the project's state can expire; a reason about taste or fit never does. Empty
 * when no such idea is in the pool.
 */
export function returningBlock(returning: Candidate[]): string {
  if (!returning.length) return '';
  const lines = returning.map((c) => {
    const s = c.setAside!;
    return `- ${c.id} "${c.title}": set aside on ${s.on} under the seed "${s.idea}". Reason then: "${s.reason}"${s.blocker ? ` What it was waiting for: "${s.blocker}"` : ''}`;
  });
  return [
    '',
    '<returning_ideas>',
    'These candidates carry `setAside`: an earlier run on this project set each one aside, under the seed named, and the project has changed since. They are not earlier winners of this seed.',
    '',
    ...lines,
    '',
    "Each old reason is a claim about the project's state. Test it against the brief and the earlier outcomes above.",
    '- Such an idea may be one of the three only if the brief or the outcomes show the claim is now false. Its `now_true` then says so in one sentence that quotes or names the line of the brief, or the outcome, that settles it.',
    '- If the claim still holds, or nothing shows it has changed, the idea goes in `rejected` with a new `reason`, and a `blocker` saying what still blocks it.',
    '- It competes on the rubric like any other candidate once its reason has lapsed: a lapsed reason makes it eligible, not a winner.',
    "- When this run holds ideas to the seed, it must still meet this seed's conditions.",
    'Write `now_true` as an empty string on every winner that does not carry `setAside`.',
    '</returning_ideas>',
    '',
  ].join('\n');
}

/**
 * Runs cut off mid-step by a previous session are marked interrupted, so history is honest; Resume continues them from
 * their last finished step. Runs waiting on the person (at the brief or the cards) were not cut off: they stay waiting
 * and continue in place when reopened.
 */
export async function reconcileRuns(dir: string): Promise<void> {
  let names: string[] = [];
  try {
    names = (await fs.readdir(dir)).filter((n) => n.endsWith('.json'));
  } catch {
    return;
  }
  for (const n of names) {
    const run = await loadRun(dir, n.replace(/\.json$/, ''));
    if (!run) continue;
    if (run.status === 'running' || run.status === 'preparing') {
      run.status = 'cancelled';
      run.step = null;
      run.error = 'Interrupted when the app closed.';
      run.updatedAt = new Date().toISOString();
      // One record that cannot be rewritten (locked, read-only) must not stop the others, or the launch.
      await saveRun(dir, run).catch(() => {});
    }
  }
}

/** One design and its handoff, as the documents and Export need them: the run's first design, or one of `run.moreDesigns`. */
export type DesignFiles = { design?: string; designTranslated?: string; handoff?: string; handoffKind?: HandoffKind };

// ---------- documents (2026-11-18) ----------
// What a run produced, as files a person opens: Documents\Idea Designer\<project>\<date> <title>\. It replaced Save,
// which wrote into the project's docs/ideas: the author wanted nothing in the project, and a button that opens the
// files instead. The folder is the app's own; the project is never written.

/** A name Windows accepts for a folder, readable as it is: the title with its spaces, without the characters Windows refuses. */
export function folderName(s: string): string {
  const clean = s
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '')
    .trim();
  return !clean || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean) ? 'Idea' : clean;
}

/** In each project's documents folder: the project folder it stands for, so two projects of the same name get two folders. */
const PROJECT_MARK = '.idea-designer-project';

/**
 * The documents folder of a project, under `root`: its name, or its name with (2), (3)… when that name belongs to
 * another folder of the same name, or to a folder the person made there. `create` false only looks: null when the
 * project has none yet.
 */
export async function projectDocumentsDir(root: string, project: { path: string; name: string }, create: boolean): Promise<string | null> {
  const base = folderName(project.name);
  for (let i = 1; i < 100; i++) {
    const dir = path.join(root, i === 1 ? base : `${base} (${i})`);
    const mark = await fs.readFile(path.join(dir, PROJECT_MARK), 'utf8').catch(() => null);
    if (mark !== null) {
      if (sameProjectPath(mark.trim(), project.path)) return dir;
      continue;
    }
    if (await fs.stat(dir).then(() => true, () => false)) continue;
    if (!create) return null;
    await fs.mkdir(dir, { recursive: true });
    const markPath = path.join(dir, PROJECT_MARK);
    await fs.writeFile(markPath, project.path, 'utf8');
    // Hidden, so the folder shows only the person's documents.
    if (process.platform === 'win32') execFile('attrib', ['+h', markPath], () => {});
    return dir;
  }
  throw new Error(`Too many folders named ${base} in ${root}.`);
}

/** The file each kind of handoff is written to: "Coding prompt.md", "Playtest packet.md"… */
const handoffFile = (kind: HandoffKind | undefined): string => `${HANDOFF_SAVE[kind ?? 'code'].heading}.md`;

/** Every file name the documents use, so a file of an earlier version (another kind of handoff) does not linger. */
// "Claude Code handoff.md" is the code prompt's name before 2026-11-19 ("Coding prompt.md" now), cleared like the others.
const OWN_FILES = ['Design.md', 'Design (English).md', 'Brief.md', 'Brief (English).md', 'Cards.md', 'Claude Code handoff.md', ...Object.keys(HANDOFF_SAVE).map((k) => handoffFile(k as HandoffKind))];

/** Writes one folder's files; files the app writes there and has nothing for now are removed, nothing else is touched. */
async function writeFolder(dir: string, files: Record<string, string | undefined>): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
  for (const name of OWN_FILES) if (!files[name]?.trim()) await fs.rm(path.join(dir, name), { force: true });
  for (const [name, text] of Object.entries(files)) if (text?.trim()) await fs.writeFile(path.join(dir, name), `${text.trim()}\n`, 'utf8');
}

/** A design's own files: the design as the person reads it, the English original beside a translation, the handoff. */
function designFiles(d: DesignFiles): Record<string, string | undefined> {
  return {
    'Design.md': d.designTranslated ?? d.design,
    'Design (English).md': d.designTranslated ? d.design : undefined,
    [handoffFile(d.handoffKind)]: d.handoff,
  };
}

/**
 * Writes a run's documents under `root` and returns their folder: the brief (with the look for this seed), the cards
 * (`cards`, written by the window, which has them in the person's language), the design and its handoff, and each
 * other design of the run in a folder of its own inside. Written again on every press, so they follow the run.
 */
export async function writeDocuments(root: string, run: RunRecord, cards?: string): Promise<string> {
  if (!run.design) throw new Error('There is no design yet.');
  const projectDir = (await projectDocumentsDir(root, run.project, true))!;
  let dir = run.documentsDir && sameProjectPath(path.dirname(run.documentsDir), projectDir) ? run.documentsDir : '';
  if (!dir) {
    const base = folderName(`${run.createdAt.slice(0, 10)} ${titleOf(run.designTranslated ?? run.design, designTitle(run))}`);
    dir = path.join(projectDir, base);
    for (let i = 2; await fs.stat(dir).then(() => true, () => false); i++) dir = path.join(projectDir, `${base} (${i})`);
  }
  const join = (a?: string, b?: string) => [a?.trim(), b?.trim()].filter(Boolean).join('\n\n');
  const translated = Boolean(run.briefTranslated);
  await writeFolder(dir, {
    ...designFiles(run),
    'Brief.md': translated ? join(run.briefTranslated, run.seedFocusTranslated ?? run.seedFocus) : join(run.brief, run.seedFocus),
    'Brief (English).md': translated ? join(run.brief, run.seedFocus) : undefined,
    'Cards.md': cards,
  });
  const taken = new Set<string>();
  for (const entry of run.moreDesigns ?? []) {
    if (!entry.design) continue;
    let name = folderName(titleOf(entry.designTranslated ?? entry.design, cardFor(run, entry.cardId)?.title ?? entry.cardId));
    if (taken.has(name.toLowerCase())) name = folderName(`${name} ${entry.cardId}`);
    taken.add(name.toLowerCase());
    await writeFolder(path.join(dir, name), designFiles(entry));
  }
  return dir;
}

/** The title of a design: its `# ` line, else the fallback (the card's title). */
export function titleOf(design: string | undefined, fallback: string): string {
  const m = design ? /^#\s+(.+)$/m.exec(design) : null;
  return m ? m[1].trim() : fallback;
}

/** One file with the design followed by the handoff, for exporting anywhere. */
export function exportMarkdown(run: RunRecord): string {
  return exportMarkdownFor(run);
}

/** `english` exports the English original of a translated design: what the person sees with the switch on English. */
export function exportMarkdownFor(d: DesignFiles, english = false): string {
  const parts = [((english ? d.design : (d.designTranslated ?? d.design)) ?? '').trim()];
  if (d.handoff) parts.push('', '---', '', `## ${HANDOFF_SAVE[d.handoffKind ?? 'code'].heading}`, '', d.handoff.trim());
  return `${parts.join('\n')}\n`;
}
