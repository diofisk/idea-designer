// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Headless runner.
//   node dist/cli/run.js --project <path|github url> --idea "..." [--backend claude|codex|opencode] [--model id] [--effort low|medium|high|xhigh|max] [--language English|Italian|...] [--translation-model id] [--context "note"] [--pick N] [--out dir] [--prompts dir] [--fresh] [--hold]
//   --translation-model sets the model for the translation steps (default: the cheap one in catalog.ts; "" uses --model).
//   --hold holds every idea to the seed's conditions and the project's character (prompts/hold.md).
//   Each step runs on the recommended model (RECOMMENDED_STEP_MODEL in catalog.ts); --same-model runs them all on --model.
//   --cards-only stops at the three cards: no design, no handoff (for comparing readings and ideas cheaply).
//   --fresh explores again instead of reusing the reading of an earlier run in --out on the same project and note
//   (any seed, a few changed files at most; a brief written for one seed only for that seed and commit).
//   node dist/cli/run.js --smoke --backend codex [--model id] [--tools]   (--tools: a read-only step that opens a file)
//   node dist/cli/run.js --doctor
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectEngines, smokeEngine } from '../main/backends';
import { DEFAULT_MODEL, DEFAULT_TRANSLATION_MODEL, stepModelFor } from '../main/backends/catalog';
import { withSafeGit } from '../main/gitEnv';
import { findDesignOutcomes } from '../main/outcomes';
import { Pipeline } from '../main/pipeline';
import { dirPrompts } from '../main/prompts';
import { resolveProject } from '../main/project';
import { briefHeadOf, changedSince, exportMarkdown, findPriorWinners, findReturningIdeas, findReusableBrief, projectHead, slugify } from '../main/runs';
import { totalSpend } from '../main/stats';
import type { BackendId, Effort, RunEvent, RunRecord } from '../main/types';
import { EFFORTS, LANGUAGES, OUTCOME_LABEL, TUNED_STEPS } from '../main/types';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return undefined;
  return process.argv[i + 1];
}
const has = (name: string) => process.argv.includes(`--${name}`);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const backend = (arg('backend') ?? 'claude') as BackendId;
const model = arg('model') ?? DEFAULT_MODEL[backend];
const translationModel = (arg('translation-model') ?? DEFAULT_TRANSLATION_MODEL[backend]).trim() || undefined;
const effortArg = arg('effort');
if (effortArg && !EFFORTS.includes(effortArg as Effort)) {
  console.error(`--effort must be one of ${EFFORTS.join(', ')}`);
  process.exit(2);
}
const effort = effortArg as Effort | undefined;
const languageArg = arg('language');
const language = LANGUAGES.find((l) => l.toLowerCase() === languageArg?.toLowerCase());
if (languageArg && !language) {
  console.error(`--language must be one of ${LANGUAGES.join(', ')}`);
  process.exit(2);
}
const commands: Record<BackendId, string> = { claude: 'claude', codex: 'codex', opencode: 'opencode' };
const scratch = path.join(os.tmpdir(), 'idea-designer-cli');

const env: NodeJS.ProcessEnv = withSafeGit();
for (const k of Object.keys(env)) {
  if (k === 'CLAUDECODE' || k === 'CLAUDE_PID' || k === 'CLAUDE_EFFORT' || (k.startsWith('CLAUDE_CODE_') && k !== 'CLAUDE_CODE_OAUTH_TOKEN')) delete env[k];
}
if (backend === 'claude') env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = '1';

if (has('doctor')) {
  const dir = path.join(scratch, 'detect');
  await fs.mkdir(dir, { recursive: true });
  const engines = await detectEngines({ commands, workDir: dir, claudeLogin: process.env.ANTHROPIC_API_KEY ? 'API key in environment' : 'local Claude Code login or none', codexKey: Boolean(process.env.CODEX_API_KEY), opencodeEnv: process.env });
  for (const e of engines) {
    console.log(`${e.label}: ${e.installed ? 'installed' : 'NOT FOUND'}${e.version ? ` · ${e.version}` : ''}${e.login ? ` · ${e.login}` : ''}${e.error ? ` · ${e.error}` : ''}`);
    console.log(`  models (${e.modelsSource}): ${e.models.length}, default group: ${e.models.filter((m) => m.group === 'current').map((m) => m.id).join(', ')}`);
  }
  process.exit(0);
}

if (has('smoke')) {
  const dir = path.join(scratch, 'smoke');
  await fs.mkdir(dir, { recursive: true });
  // --tools: a read-only step that has to open a file, so the read-only rules of the engine are exercised too.
  const r = await smokeEngine(backend, { model, env, command: commands[backend], workDir: dir, cwd: dir }, has('tools'));
  console.log(`${backend} / ${model}${has('tools') ? ' (read-only tools)' : ''}: ${r.ok ? 'OK' : 'FAILED'} in ${(r.ms / 1000).toFixed(1)}s${r.error ? ` (${r.error})` : ''}${r.text ? ` reply="${r.text}"` : ''}`);
  process.exit(r.ok ? 0 : 1);
}

const projectInput = arg('project');
const idea = arg('idea');
if (!projectInput || !idea) {
  console.error('usage: run.js --project <path|github url> --idea "seed idea" [--backend claude|codex|opencode] [--model id] [--effort low|medium|high|xhigh|max] [--language English|Italian|...] [--context "note"] [--pick N] [--out dir] [--prompts dir] [--fresh] [--hold]');
  process.exit(2);
}

const pick = Number(arg('pick') ?? '1');
const outDir = arg('out') ?? scratch;
let live = '';

function onEvent(e: RunEvent): void {
  switch (e.type) {
    case 'status':
      process.stdout.write(`\n== ${e.status}${e.step ? ` / ${e.step}` : ''} ==\n`);
      break;
    case 'activity':
      process.stdout.write(`  [${e.kind}] ${e.text}\n`);
      break;
    case 'delta':
      live += e.text;
      break;
    case 'live':
      live = e.text;
      break;
    case 'step_done': {
      const tok = (e.stats.inputTokens ?? 0) + (e.stats.outputTokens ?? 0);
      process.stdout.write(`  done ${e.step}: $${e.stats.costUsd.toFixed(3)}, ${(e.stats.durationMs / 1000).toFixed(0)}s, ${e.stats.turns} turns${tok ? `, ${tok} tokens` : ''}\n`);
      break;
    }
    case 'verdict':
      e.verdict.winners.forEach((w, i) => {
        const tags = [w.recurs ? 'came up more than once' : '', w.setAside ? 'set aside in an earlier run' : '', w.sample === 0 && !w.setAside ? 'chosen in an earlier run' : ''].filter(Boolean);
        process.stdout.write(`  ${i + 1}. ${w.title}${tags.length ? ` (${tags.join(', ')})` : ''} — ${w.surface}\n${w.use ? `     ${w.use}\n` : ''}`);
      });
      break;
    case 'error':
      process.stdout.write(`  ERROR ${e.message}\n`);
      break;
    default:
      break;
  }
}

const project = await resolveProject(projectInput, path.join(scratch, 'clones'), (l) => process.stdout.write(`  ${l}\n`));
const head = await projectHead(project.path);
if (project.pdfCount && backend !== 'claude') {
  process.stderr.write(`warning: the project has ${project.pdfCount} PDF file(s); only the claude backend can read them, so ${backend} will skip them.
`);
}
const earlier = has('fresh') ? null : await findReusableBrief(outDir, project, idea, arg('context'), head);
const readAt = earlier ? briefHeadOf(earlier) : undefined;
const briefChanges = head && readAt && readAt !== head ? (await changedSince(project.path, readAt))?.files : undefined;
const sameSeed = Boolean(earlier?.seedFocus) && earlier!.idea.trim().toLowerCase() === idea.trim().toLowerCase() && !briefChanges?.length;
if (earlier) process.stdout.write(`  reusing the reading of ${earlier.id} (${briefChanges?.length ? `${briefChanges.length} files changed since` : `same ${head ? 'state' : 'day'}`}); pass --fresh to explore again\n`);
const priorWinners = has('fresh') ? [] : await findPriorWinners(outDir, project, idea, arg('context'));
if (priorWinners.length) process.stdout.write(`  judging against ${priorWinners.length} winners of earlier runs of this seed\n`);
const returningIdeas = has('fresh') ? [] : await findReturningIdeas(outDir, project, head, priorWinners);
if (returningIdeas.length) process.stdout.write(`  bringing back ${returningIdeas.length} ideas set aside in earlier runs\n`);
// Computed from the history as it is now, so --fresh does not skip it. The archive is --out, so it sees CLI runs only.
const outcomes = await findDesignOutcomes(outDir, project);
if (outcomes.outcomes.length) process.stdout.write('  what came of earlier designs here:\n');
for (const o of outcomes.outcomes) process.stdout.write(`  ${OUTCOME_LABEL[o.state]} · "${o.title}" · ${o.evidence}\n`);
if (outcomes.older) process.stdout.write(`  and ${outcomes.older} older\n`);
const now = new Date().toISOString();
const run: RunRecord = {
  // Project slug and a random tag: two CLI runs started in the same second once shared a work dir and an output file.
  id: `cli-${now.replace(/[-:.TZ]/g, '').slice(0, 14)}-${slugify(project.name).slice(0, 20)}-${Math.random().toString(36).slice(2, 6)}`,
  createdAt: now,
  updatedAt: now,
  idea,
  context: arg('context'),
  backend,
  model,
  effort,
  language,
  translationModel,
  project,
  status: 'running',
  step: null,
  stats: {},
  brief: earlier?.brief,
  briefEdited: earlier?.briefEdited,
  briefChecked: earlier?.briefChecked,
  briefHead: readAt,
  briefChanges: briefChanges?.length ? briefChanges : undefined,
  seedFocus: sameSeed ? earlier?.seedFocus : undefined,
  pdfsRead: earlier?.pdfsRead,
  briefFrom: earlier?.id,
  projectHead: head,
  priorWinners: priorWinners.length ? priorWinners : undefined,
  returningIdeas: returningIdeas.length ? returningIdeas : undefined,
  earlierOutcomes: outcomes.outcomes.length ? outcomes.outcomes : undefined,
  earlierOutcomesOlder: outcomes.older > 0 ? outcomes.older : undefined,
  holdToSeed: has('hold') || undefined,
  // The recommended model per step, as in the app; --same-model runs every step on --model.
  stepModels: has('same-model') ? undefined : recommendedStepModels(),
};

function recommendedStepModels(): RunRecord['stepModels'] {
  const out: NonNullable<RunRecord['stepModels']> = {};
  for (const step of TUNED_STEPS) {
    const m = stepModelFor(backend, step, undefined, model);
    if (m !== model) out[step] = m;
  }
  return Object.keys(out).length ? out : undefined;
}
const pipeline = new Pipeline(
  { prompts: dirPrompts(arg('prompts') ? path.resolve(arg('prompts')!) : path.join(root, 'prompts')), workDir: path.join(scratch, 'work', run.id), cacheDir: path.join(scratch, 'pdf-cache'), env, commands, emit: onEvent, log: (l) => process.stderr.write(`${l}\n`) },
  run,
);
await pipeline.start();
if (run.status === 'awaiting_choice' && run.verdict && !has('cards-only')) {
  const chosen = run.verdict.winners[Math.min(Math.max(pick, 1), run.verdict.winners.length) - 1];
  process.stdout.write(`\nChoosing ${chosen.title}\n`);
  await pipeline.choose(chosen.id);
}
await fs.mkdir(outDir, { recursive: true });
const base = path.join(outDir, `${run.id}-${slugify(idea)}`);
await fs.writeFile(`${base}.json`, JSON.stringify(run, null, 2), 'utf8');
if (run.design) await fs.writeFile(`${base}.md`, exportMarkdown(run), 'utf8');
process.stdout.write(`\nStatus: ${run.status}${run.error ? ` (${run.error})` : ''}\nSaved to ${base}.*\n`);
process.stdout.write(`Total cost: $${totalSpend(run).costUsd.toFixed(2)}${run.unfinishedSpend?.costUsd ? ` (of which $${run.unfinishedSpend.costUsd.toFixed(2)} on attempts that did not finish)` : ''}\n`);
void live;
process.exit(run.status === 'done' || (has('cards-only') && run.status === 'awaiting_choice') ? 0 : 1);
