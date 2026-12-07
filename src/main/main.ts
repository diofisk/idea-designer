// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, shell, type IpcMainInvokeEvent } from 'electron';
import { existsSync, promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectEngines, smokeEngine } from './backends';
import { capture, lastLine } from './backends/process';
import { resolveLaunch } from './backends/spawn';
import { DEFAULT_TRANSLATION_MODEL, PRICE_FACTOR, RECOMMENDED_STEP_MODEL, stepModelFor } from './backends/catalog';
import { withSafeGit } from './gitEnv';
import { HANDOFF_KINDS } from './handoffKind';
import { Pipeline } from './pipeline';
import { loadStarters, loadStep, memoryPrompts, type PromptSource } from './prompts';
import { LIMIT_STEPS, normalizeLimits, PDF_MAX_PAGES, PDF_PARALLEL, type LimitStep } from './limits';
import { CONTEXT_FILE_EXTENSIONS, readContextFile } from './contextFile';
import { findPdfs } from './documents';
import { resolveProject } from './project';
import { forgetProject, listProjects, rememberProject, setProjectNote } from './projects';
import { findDesignOutcomes } from './outcomes';
import { briefHeadOf, changedSince, designTitle, exportMarkdownFor, findPriorWinners, findReturningIdeas, findReusableBrief, listRuns, loadRun, projectDocumentsDir, projectHead, projectReading, reconcileRuns, sameProjectPath, saveRun, slugify, titleOf, writeDocuments } from './runs';
import { getApiKey, getCodexKey, getOpencodeKeys, hasLocalLogin, loadSettings, saveSettings, setApiKey, setCodexKey, setOpencodeKey, takeSettingsNotice } from './settings';
import { opencodeProviders, PROVIDER_ID, providerEnv } from './backends/opencodeProviders';
import { openTerminal, setupStatuses, setupStep, type SetupFacts } from './setup';
import type { BackendId, Effort, EngineInfo, HandoffKind, Language, MoreDesign, ProjectInfo, RunEvent, RunRecord, SettingsPatch, SettingsView, SetupAction, TunedStep, UiLanguage } from './types';
import { BACKEND_IDS, cardFor, EFFORTS, LANGUAGES, matchUiLanguage, READING_IDEA, SETUP_ACTIONS, TUNED_STEPS, UI_LANGUAGES } from './types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- dev flags (used for automated checks) ----------
function flag(name: string): string | null {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return null;
  const i = hit.indexOf('=');
  return i === -1 ? 'true' : hit.slice(i + 1);
}
const DEV = flag('dev') !== null;
const AUTO = {
  enabled: flag('auto') !== null,
  project: flag('project'),
  idea: flag('idea'),
  shots: flag('shots'),
  backend: flag('backend') as BackendId | null,
  model: flag('model'),
  effort: flag('effort') as Effort | null,
  language: flag('language') as Language | null,
  context: flag('context'),
};

// A covered or background window stops painting, so --auto screenshots would show stale frames.
if (AUTO.enabled) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

// ---------- paths ----------
const userData = () => app.getPath('userData');
/** Where Open documents writes what the runs produced: a folder people find, never inside a project (runs.ts). */
const documentsRoot = () => path.join(app.getPath('documents'), 'Idea Designer');
const runsDir = () => path.join(userData(), 'runs');
const clonesDir = () => path.join(userData(), 'clones');
const workDir = () => path.join(userData(), 'work');
const projectsFile = () => path.join(userData(), 'projects.json');
const logFile = () => path.join(userData(), 'idea-designer.log');

function log(line: string): void {
  const text = `${new Date().toISOString()} ${line}\n`;
  if (DEV) process.stdout.write(text);
  fs.appendFile(logFile(), text).catch(() => {});
}

/**
 * The Claude Code binary that ships with the app. Packed in app.asar, the app keeps it unpacked beside the archive
 * (`asarUnpack` in package.json), since a program inside the archive cannot be started.
 */
function sdkExecutable(): string | undefined {
  if (process.platform !== 'win32') return undefined;
  const appDir = app.getAppPath().replace(/app\.asar$/, 'app.asar.unpacked');
  const p = path.join(appDir, 'node_modules', '@anthropic-ai', 'claude-agent-sdk-win32-x64', 'claude.exe');
  return existsSync(p) ? p : undefined;
}

// The prompt files, put into this file by the build (scripts/build.mjs): the installed app carries no prompts folder.
// To change a prompt, edit prompts/ and build.
declare const __PROMPTS__: Record<string, string>;
const appPrompts: PromptSource = memoryPrompts(__PROMPTS__);
/** Where the source is published, for the link at the foot of Settings (the AGPL asks that people can find it). */
const SOURCE_URL = 'https://github.com/diofisk/idea-designer';

const STRIP_ENV = new Set([
  'CLAUDECODE',
  'CLAUDE_CODE_SESSION_ID',
  'CLAUDE_CODE_CHILD_SESSION',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_CODE_EXECPATH',
  'CLAUDE_CODE_MESSAGING_SOCKET',
  'CLAUDE_CODE_MESSAGING_TOKEN',
  'CLAUDE_CODE_SESSION_ATTENDED',
  'CLAUDE_CODE_SSE_PORT',
  'CLAUDE_CODE_EFFORT_LEVEL',
  'CLAUDE_PID',
  'CLAUDE_EFFORT',
]);

async function buildEnv(backend: BackendId): Promise<NodeJS.ProcessEnv> {
  const env: NodeJS.ProcessEnv = {};
  // withSafeGit: the agents run git in the target project too, and its config must not start a program (gitEnv.ts).
  for (const [k, v] of Object.entries(withSafeGit())) if (!STRIP_ENV.has(k)) env[k] = v;
  if (backend === 'claude') {
    const key = await getApiKey();
    if (key) env.ANTHROPIC_API_KEY = key;
    env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = '1';
  }
  // Keys saved in Settings for the other engines go to that engine's process only (engines.md): Codex reads an OpenAI
  // key from CODEX_API_KEY in `codex exec`, OpenCode each provider's key from that provider's own variables.
  if (backend === 'codex') {
    const key = await getCodexKey();
    if (key) env.CODEX_API_KEY = key;
  }
  if (backend === 'opencode') Object.assign(env, await opencodeKeyEnv());
  return env;
}

/** The variables that carry the OpenCode provider keys saved in Settings. */
async function opencodeKeyEnv(): Promise<Record<string, string>> {
  const keys = await getOpencodeKeys();
  return Object.keys(keys).length ? providerEnv(await opencodeProviders(), keys) : {};
}

/** An ANTHROPIC_API_KEY in the environment the app was started from. buildEnv() passes it on to the engine. */
const hasEnvKey = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

/**
 * Which credentials the Claude engine will use, in the order it uses them. A key in the environment outranks the
 * Claude Code login (checked 2026-11-10 with a deliberately invalid one: the call failed with "Invalid API key" while
 * the login was fine), so it bills that key; the label once said "Claude Code login" all the same.
 */
async function claudeLoginLabel(): Promise<string> {
  if (await getApiKey()) return 'API key saved in Settings';
  if (hasEnvKey()) return 'API key from the environment (ANTHROPIC_API_KEY), used instead of the Claude Code login';
  if (hasLocalLogin()) return 'Claude Code login on this machine';
  return 'no credentials found';
}

// ---------- window ----------
let win: BrowserWindow | null = null;
const rendererIndex = () => path.join(__dirname, '..', 'renderer', 'index.html');

/** True when an IPC call comes from the app's own page, in the top frame of the app's own window. */
function fromApp(e: IpcMainInvokeEvent): boolean {
  try {
    if (!win || e.sender !== win.webContents) return false;
    const frame = e.senderFrame;
    if (!frame || frame.parent !== null) return false;
    // The frame's URL is in canonical form (%20 for the space in the install folder), so compare paths, not strings.
    return fileURLToPath(new URL(frame.url)).toLowerCase() === rendererIndex().toLowerCase();
  } catch {
    return false;
  }
}

/** ipcMain.handle for the bridge: every call is refused unless it comes from the app's own page. */
function handle<A extends unknown[], R>(channel: string, fn: (e: IpcMainInvokeEvent, ...args: A) => R): void {
  ipcMain.handle(channel, (e, ...args) => {
    if (!fromApp(e)) {
      log(`refused ${channel}: not from the app's own page`);
      throw new Error('Refused: this call did not come from the Idea Designer window.');
    }
    return fn(e, ...(args as A));
  });
}

function createWindow(): BrowserWindow {
  // --size=2560x1392 (self-checks): the window at another size, to look at a layout without resizing by hand.
  const size = /^(\d{3,5})x(\d{3,5})$/.exec(flag('size') ?? '');
  const w = new BrowserWindow({
    width: size ? Number(size[1]) : 1320,
    height: size ? Number(size[2]) : 860,
    minWidth: 980,
    minHeight: 640,
    title: 'Idea Designer',
    backgroundColor: '#121317',
    autoHideMenuBar: true,
    icon: path.join(app.getAppPath(), 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: !AUTO.enabled,
      // The installed app has no developer tools: they opened the whole window, and its bridge, to anyone.
      devTools: !app.isPackaged,
    },
  });
  w.loadFile(rendererIndex());
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  // The window never leaves the app's own page. A link in a brief or a design (model output, steered by whatever the
  // project contains) would otherwise load a website or a local HTML file here, with the whole bridge attached.
  w.webContents.on('will-navigate', (e, url) => {
    e.preventDefault();
    if (/^https?:/i.test(url)) void shell.openExternal(url);
  });
  w.webContents.on('will-attach-webview', (e) => e.preventDefault());
  return w;
}

function send(e: RunEvent): void {
  win?.webContents.send('run:event', e);
}

// ---------- engines ----------
let engines: EngineInfo[] | null = null;
let detecting: Promise<EngineInfo[]> | null = null;

async function getEngines(refresh = false): Promise<EngineInfo[]> {
  if (engines && !refresh) return engines;
  if (!detecting) {
    detecting = (async () => {
      const s = await loadSettings();
      const found = await detectEngines({
        commands: s.commands,
        workDir: path.join(workDir(), 'detect'),
        claudeLogin: await claudeLoginLabel(),
        codexKey: Boolean(s.codexKeyEnc),
        opencodeEnv: { ...process.env, ...(await opencodeKeyEnv()) },
      });
      engines = found;
      detecting = null;
      win?.webContents.send('engine:updated', found);
      return found;
    })();
  }
  return detecting;
}

// ---------- setup wizard ----------
/** Where a CLI of the person's own is, or '' when it is not on this machine. */
function cliPath(command: string): string {
  try {
    return resolveLaunch(command).resolved;
  } catch {
    return '';
  }
}

/** What the wizard's states and commands are built from (setup.ts). Call after getEngines(), which clears the path cache. */
async function setupFacts(): Promise<SetupFacts> {
  const s = await loadSettings();
  const cli = { claude: cliPath('claude'), codex: cliPath(s.commands.codex), opencode: cliPath(s.commands.opencode) };
  let claudeVersion = '';
  if (cli.claude) {
    const v = await capture('claude', ['--version'], os.homedir(), 15000);
    if (!v.error && v.code === 0) claudeVersion = lastLine(v.out);
  }
  const hasNode = Boolean(cliPath('npm')) || existsSync(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'npm.cmd'));
  return { cli, claudeVersion, claudeLogin: hasLocalLogin(), hasApiKey: Boolean(s.apiKeyEnc), hasEnvKey: hasEnvKey(), hasCodexKey: Boolean(s.codexKeyEnc), hasNode };
}

/** The environment a setup terminal gets: the app's own, without the variables of a Claude Code session it was started from. */
function terminalEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) if (!STRIP_ENV.has(k)) env[k] = v;
  return env;
}

// ---------- runs ----------
const runs = new Map<string, Pipeline>();

/**
 * The effort each tuned step's prompt file sets: what "recommended" means in Settings. A file that cannot be read
 * says high.
 */
async function promptEfforts(): Promise<Record<TunedStep, Effort>> {
  const out = {} as Record<TunedStep, Effort>;
  for (const step of TUNED_STEPS) out[step] = await limitStepConfig(appPrompts, step).then((c) => c.effort, () => 'high' as Effort);
  return out;
}

/**
 * The prompt file a step's recommended effort and default limits come from: reading the PDFs is `read_pdf_text.md`
 * (or `read_pdf.md` when their pictures are read too), translating is `translate.md`, the others their own file.
 */
function limitStepConfig(prompts: PromptSource, step: LimitStep, images = false) {
  if (step === 'read') return loadStep(prompts, 'explore', images ? 'read_pdf' : 'read_pdf_text');
  return loadStep(prompts, step === 'translate' ? 'translate' : step);
}

/** The limits Settings shows in grey: the prompt files' budgets and time limits, and the PDF defaults. */
async function limitDefaults(images: boolean): Promise<SettingsView['limitDefaults']> {
  const budget = {} as Record<LimitStep, number>;
  const timeout = {} as Record<LimitStep, number>;
  for (const step of LIMIT_STEPS) {
    const c = await limitStepConfig(appPrompts, step, images).catch(() => null);
    if (!c) return null;
    budget[step] = c.budgetUsd;
    timeout[step] = c.timeoutSec;
  }
  return { budget, timeout, pdfMaxPages: PDF_MAX_PAGES, pdfParallel: PDF_PARALLEL };
}

/**
 * The language of the app. A profile that has none saved gets one once: the system's language on a first launch, and
 * English on a profile that was already in use (2026-11-18: the app was English only until then, and should not
 * change language under someone on an update). `--ui-language=<tag>` shows a self-check in that language.
 */
async function uiLanguage(s: Awaited<ReturnType<typeof loadSettings>>): Promise<UiLanguage> {
  const shown = flag('ui-language');
  if (SELF_CHECK && shown) return matchUiLanguage(shown);
  if (s.uiLanguage) return s.uiLanguage;
  const picked = !s.setupDone && !s.lastProject ? matchUiLanguage(app.getLocale()) : 'en';
  if (!SELF_CHECK) await saveSettings({ uiLanguage: picked });
  return picked;
}

async function settingsView(): Promise<SettingsView> {
  const s = await loadSettings();
  return {
    backend: s.backend,
    models: s.models,
    translationModels: s.translationModels,
    translationDefaults: DEFAULT_TRANSLATION_MODEL,
    stepModels: s.stepModels,
    stepEfforts: s.stepEfforts,
    stepDefaults: { models: RECOMMENDED_STEP_MODEL, efforts: await promptEfforts() },
    priceFactor: PRICE_FACTOR,
    language: s.language,
    uiLanguage: await uiLanguage(s),
    reviewBrief: s.reviewBrief,
    holdToSeed: s.holdToSeed,
    pdfImages: s.pdfImages,
    limits: s.limits,
    limitDefaults: await limitDefaults(s.pdfImages),
    commands: s.commands,
    hasApiKey: Boolean(s.apiKeyEnc),
    hasEnvKey: hasEnvKey(),
    hasLocalLogin: hasLocalLogin(),
    hasCodexKey: Boolean(s.codexKeyEnc),
    opencodeKeys: Object.keys(s.opencodeKeysEnc ?? {}),
    // Someone who has already started a run on this profile set things up before the wizard existed.
    needsSetup: !s.setupDone && !s.lastProject,
    appVersion: app.getVersion(),
    lastProject: s.lastProject,
    lastIdea: s.lastIdea,
    lastContext: s.lastContext,
  };
}

/** The steps of a new run that use a model other than the run's main one, from Settings and the recommendations. */
function runStepModels(backend: BackendId, main: string, chosen: Partial<Record<TunedStep, string>>): Partial<Record<TunedStep, string>> | undefined {
  const out: Partial<Record<TunedStep, string>> = {};
  for (const step of TUNED_STEPS) {
    const m = stepModelFor(backend, step, chosen[step], main);
    if (m !== main) out[step] = m;
  }
  return Object.keys(out).length ? out : undefined;
}

async function createRun(
  seed: Partial<RunRecord> & { idea: string; project: ProjectInfo; forceExplore?: boolean; readingOnly?: boolean },
  backend?: BackendId,
  model?: string,
  effort?: Effort | null,
  language?: Language,
): Promise<RunRecord> {
  for (const p of runs.values()) if (p.run.status === 'running') p.cancel();
  const s = await loadSettings();
  const chosenBackend = backend && BACKEND_IDS.includes(backend) ? backend : s.backend;
  // One effort for the whole run only when asked for by name (the self-check flags, a run explored again); otherwise each
  // step takes what Settings chose for it, or what its prompt file recommends.
  const chosenEffort = effort && EFFORTS.includes(effort) ? effort : undefined;
  const chosenLanguage = language && LANGUAGES.includes(language) ? language : s.language;
  const head = seed.projectHead ?? (await projectHead(seed.project.path));
  // What came of earlier designs here, from the project's history as it is now: never copied from the seed, so a
  // Reconvene or Explore again checks afresh. Resume and revived waiting runs keep what was stored at the start.
  const outcomes = await findDesignOutcomes(runsDir(), seed.project);
  log(`checked ${outcomes.outcomes.length} earlier designs`);

  // A fresh run on a project this app already read reuses that reading instead of exploring again: for any seed since
  // 2026-11-11, and across a few changed files, which the focus pass then looks at (findReusableBrief).
  let briefFrom = seed.briefFrom;
  let briefChanges: string[] | undefined;
  const note = seed.context?.trim() || undefined;
  if (!seed.brief && !seed.forceExplore) {
    const earlier = await findReusableBrief(runsDir(), seed.project, seed.idea, note, head);
    if (earlier) {
      const at = briefHeadOf(earlier);
      if (head && at && at !== head) briefChanges = (await changedSince(seed.project.path, at))?.files;
      // The seed section belongs to one seed: it comes along only for the same one.
      const sameSeed = earlier.idea.trim().toLowerCase() === seed.idea.trim().toLowerCase() && earlier.seedFocus && !briefChanges?.length;
      seed = {
        ...seed,
        brief: earlier.brief,
        briefTranslated: earlier.briefTranslated,
        briefEdited: earlier.briefEdited,
        briefChecked: earlier.briefChecked,
        briefHead: at,
        pdfsRead: earlier.pdfsRead,
        language: earlier.language,
        seedFocus: sameSeed ? earlier.seedFocus : undefined,
        seedFocusTranslated: sameSeed ? earlier.seedFocusTranslated : undefined,
      };
      briefFrom = earlier.id;
      log(`reusing the brief of run ${earlier.id} (${briefChanges?.length ? `${briefChanges.length} files changed since` : `same ${head ? 'state' : 'day'}`})`);
    }
  }
  // Earlier picks for this seed go to the judge too, so the new pick has to beat or confirm them. A reconvene keeps its
  // own cards, and a run that only reads the project has no judge.
  const priorWinners = seed.candidates?.length || seed.readingOnly ? undefined : await findPriorWinners(runsDir(), seed.project, seed.idea, note);
  if (priorWinners?.length) log(`judging against ${priorWinners.length} winners of earlier runs of this seed`);
  // Ideas earlier runs set aside, under any seed, whose reason may have lapsed since. A reconvene keeps its own cards.
  const returningIdeas = seed.candidates?.length || seed.readingOnly ? undefined : await findReturningIdeas(runsDir(), seed.project, head, priorWinners ?? []);
  if (returningIdeas?.length) log(`bringing back ${returningIdeas.length} ideas set aside in earlier runs`);
  const now = new Date().toISOString();
  const run: RunRecord = {
    id: `${now.replace(/[-:.TZ]/g, '').slice(0, 14)}-${slugify(seed.idea).slice(0, 24)}`,
    createdAt: now,
    updatedAt: now,
    idea: seed.idea.trim(),
    context: seed.context?.trim() || undefined,
    backend: chosenBackend,
    model: (model ?? s.models[chosenBackend]).trim(),
    effort: chosenEffort,
    stepModels: runStepModels(chosenBackend, (model ?? s.models[chosenBackend]).trim(), s.stepModels[chosenBackend]),
    stepEfforts: Object.keys(s.stepEfforts).length ? { ...s.stepEfforts } : undefined,
    language: chosenLanguage,
    // Kept on the run like the model, so a resumed or revived run translates with what it started with.
    translationModel: s.translationModels[chosenBackend]?.trim() || undefined,
    project: seed.project,
    status: 'running',
    step: null,
    stats: {},
    brief: seed.brief,
    briefEdited: seed.briefEdited,
    briefChecked: seed.briefChecked,
    briefHead: seed.briefHead,
    briefChanges: briefChanges?.length ? briefChanges : undefined,
    seedFocus: seed.seedFocus,
    readingOnly: seed.readingOnly || undefined,
    // A carried-over brief keeps its record of having read the PDFs, so a correction to it can be reused in turn.
    pdfsRead: seed.pdfsRead,
    candidates: seed.candidates,
    verdict: seed.verdict,
    // Translations carry over only when the reconvened run reads in the same language.
    briefTranslated: seed.language === chosenLanguage ? seed.briefTranslated : undefined,
    seedFocusTranslated: seed.language === chosenLanguage ? seed.seedFocusTranslated : undefined,
    verdictTranslated: seed.language === chosenLanguage ? seed.verdictTranslated : undefined,
    reconvenedFrom: seed.reconvenedFrom,
    briefFrom,
    projectHead: head,
    priorWinners: priorWinners?.length ? priorWinners : undefined,
    returningIdeas: returningIdeas?.length ? returningIdeas : undefined,
    earlierOutcomes: outcomes.outcomes.length ? outcomes.outcomes : undefined,
    earlierOutcomesOlder: outcomes.older > 0 ? outcomes.older : undefined,
    // The self-check flag --hold turns it on for that run, whatever Settings say.
    holdToSeed: s.holdToSeed || (AUTO.enabled && flag('hold') !== null) || undefined,
    // Kept on the run, so a Resume reads the rest of the PDFs the same way.
    pdfImages: s.pdfImages || undefined,
  };
  if (!run.readingOnly) await saveSettings({ lastProject: seed.project.source, lastIdea: run.idea, lastContext: run.context ?? '' });
  // A run started from the self-check flags makes its project too; a list that cannot be written never stops a run.
  await rememberProject(projectsFile(), seed.project, []).catch((err) => log(`projects list not updated: ${errText(err)}`));

  const pipeline = await makePipeline(run);
  send({ type: 'started', run });
  await saveRun(runsDir(), run);
  void pipeline.start();
  return run;
}

/**
 * The pipeline for a run, registered in `runs`: a new run, or one going on (resumed, revived from history, another
 * design).
 */
async function makePipeline(run: RunRecord): Promise<Pipeline> {
  const s = await loadSettings();
  const pipeline = new Pipeline(
    {
      prompts: appPrompts,
      workDir: path.join(workDir(), run.id),
      cacheDir: path.join(app.getPath('userData'), 'pdf-cache'),
      env: await buildEnv(run.backend),
      commands: s.commands,
      executablePath: sdkExecutable(),
      log,
      pauseAfterBrief: s.reviewBrief,
      limits: s.limits,
      emit: (e) => {
        send(e);
        if (e.type !== 'delta' && e.type !== 'live' && e.type !== 'activity') saveRun(runsDir(), run).catch((err) => log(`save failed: ${err}`));
        if (AUTO.enabled) autoDrive(e, run).catch((err) => log(`auto failed: ${err}`));
      },
    },
    run,
  );
  runs.set(run.id, pipeline);
  return pipeline;
}

/** Rewrites a finished run's handoff as another kind (Claude Code prompt, playtest packet, revision brief). */
async function rehandoff(runId: string, kind: HandoffKind): Promise<void> {
  if (!HANDOFF_KINDS.includes(kind)) throw new Error(`Unknown handoff kind ${kind}.`);
  const run = runs.get(runId)?.run ?? (await loadRun(runsDir(), runId));
  if (!run) throw new Error('Run not found.');
  if (run.status !== 'done' || !run.design) throw new Error('Only a finished design can get a different handoff.');
  if (!existsSync(run.project.path)) throw new Error(`The project folder ${run.project.path} no longer exists.`);
  // One run at a time, as in createRun. A fresh pipeline each time: a cancelled one cannot run again.
  for (const other of runs.values()) if (other.run !== run && other.run.status === 'running') other.cancel();
  const pipeline = await makePipeline(run);
  void pipeline.rehandoff(kind);
}

/** An extra design of the run, for Save and Export; it must already have its design. */
function extraDesign(run: RunRecord, cardId: string): MoreDesign {
  const entry = run.moreDesigns?.find((d) => d.cardId === cardId);
  if (!entry?.design) throw new Error('That card has no design yet.');
  return entry;
}

/** Designs another of a finished run's cards in the same run (Pipeline.designAnother), on a fresh pipeline like rehandoff. */
async function designAnother(runId: string, cardId: string): Promise<void> {
  const run = runs.get(runId)?.run ?? (await loadRun(runsDir(), runId));
  if (!run) throw new Error('Run not found.');
  if (run.status !== 'done' || !run.design || !run.handoff) throw new Error('Finish the first design before designing another card.');
  if (!cardFor(run, cardId)) throw new Error(`Unknown card ${cardId}.`);
  if (cardId === run.chosenId) throw new Error('That card is already designed above.');
  if (!existsSync(run.project.path)) throw new Error(`The project folder ${run.project.path} no longer exists.`);
  for (const other of runs.values()) if (other.run !== run && other.run.status === 'running') other.cancel();
  const pipeline = await makePipeline(run);
  void pipeline.designAnother(cardId);
}

/** Revivals in progress, so a double click cannot build two pipelines over two copies of one record. */
const reviving = new Map<string, Promise<Pipeline>>();

/**
 * The pipeline of a run waiting on the person (at the brief or the cards). Waiting runs survive a restart, so one
 * reopened from history is revived from its saved record, with the engine, model, effort, language and Hold setting
 * it started with (they live on the record, not in today's Settings).
 */
async function waitingPipeline(runId: string, status: 'awaiting_brief' | 'awaiting_choice'): Promise<Pipeline> {
  const held = runs.get(runId);
  if (held && !held.cancelled) {
    if (held.run.status !== status) throw new Error(status === 'awaiting_brief' ? 'This run is not waiting on its brief.' : 'This run is not waiting for a choice.');
    return held;
  }
  const pending = reviving.get(runId);
  if (pending) return pending;
  const revive = (async () => {
    const run = await loadRun(runsDir(), runId);
    if (!run) throw new Error('Run not found.');
    if (run.status !== status) throw new Error(status === 'awaiting_brief' ? 'This run is not waiting on its brief.' : 'This run is not waiting for a choice.');
    if (!existsSync(run.project.path)) throw new Error(`The project folder ${run.project.path} no longer exists.`);
    log(`reviving waiting run ${runId}`);
    return makePipeline(run);
  })();
  reviving.set(runId, revive);
  try {
    return await revive;
  } finally {
    reviving.delete(runId);
  }
}

/** Continues a stopped, failed or interrupted run from its last finished step (Pipeline.resume). */
async function resume(runId: string): Promise<void> {
  const run = runs.get(runId)?.run ?? (await loadRun(runsDir(), runId));
  if (!run) throw new Error('Run not found.');
  if (run.status !== 'cancelled' && run.status !== 'failed') throw new Error('Only a stopped or failed run can be resumed.');
  if (!existsSync(run.project.path)) throw new Error(`The project folder ${run.project.path} no longer exists.`);
  // One run at a time, as in createRun. A fresh pipeline: the one that was stopped cannot run again.
  for (const other of runs.values()) if (other.run !== run && other.run.status === 'running') other.cancel();
  const pipeline = await makePipeline(run);
  void pipeline.resume();
}

async function reconvene(fromId: string): Promise<RunRecord> {
  const from = runs.get(fromId)?.run ?? (await loadRun(runsDir(), fromId));
  if (!from) throw new Error('Run not found.');
  if (!from.brief) throw new Error('That run stopped before it wrote a project brief, so there is nothing to reconvene from.');
  if (from.readingOnly) throw new Error('That run only read the project. Plant a seed on the project page; it starts from this reading.');
  if (!existsSync(from.project.path)) throw new Error(`The project folder ${from.project.path} no longer exists.`);
  return createRun({
    idea: from.idea,
    context: from.context,
    project: from.project,
    brief: from.brief,
    briefEdited: from.briefEdited,
    briefChecked: from.briefChecked,
    briefHead: from.briefHead,
    seedFocus: from.seedFocus,
    seedFocusTranslated: from.seedFocusTranslated,
    pdfsRead: from.pdfsRead,
    candidates: from.candidates,
    verdict: from.verdict,
    briefTranslated: from.briefTranslated,
    verdictTranslated: from.verdictTranslated,
    language: from.language,
    reconvenedFrom: from.id,
    projectHead: from.projectHead,
  });
}

/** Drop a reused brief and explore the project again, as a new run with the same seed. */
async function reexplore(fromId: string): Promise<RunRecord> {
  const from = runs.get(fromId)?.run ?? (await loadRun(runsDir(), fromId));
  if (!from) throw new Error('Run not found.');
  if (!existsSync(from.project.path)) throw new Error(`The project folder ${from.project.path} no longer exists.`);
  runs.get(fromId)?.cancel();
  // A run parked at a checkpoint has no step to throw the cancellation, so close it out here, whether or not it is
  // held in memory (waiting runs survive a restart, so one reopened from history usually is not).
  if (from.status === 'awaiting_brief' || from.status === 'awaiting_choice') {
    from.status = 'cancelled';
    from.step = null;
    from.error = 'Replaced by a run that explores the project again.';
    send({ type: 'status', runId: from.id, status: 'cancelled', step: null });
    await saveRun(runsDir(), from);
  }
  return createRun({ idea: from.idea, context: from.context, project: from.project, forceExplore: true }, from.backend, from.model, from.effort ?? null, from.language);
}

// ---------- automated check mode ----------
async function shot(name: string): Promise<void> {
  if (!AUTO.shots || !win) return;
  for (let attempt = 1; attempt <= 4; attempt++) {
    await new Promise((r) => setTimeout(r, 1200));
    try {
      const img = await win.webContents.capturePage();
      await fs.mkdir(AUTO.shots, { recursive: true });
      await fs.writeFile(path.join(AUTO.shots, name), img.toPNG());
      log(`screenshot ${name}`);
      return;
    } catch (err) {
      log(`screenshot ${name} attempt ${attempt} failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

let autoReconvened = false;
async function autoDrive(e: RunEvent, run: RunRecord): Promise<void> {
  if (e.type === 'status' && e.status === 'awaiting_brief') {
    await shot('1b-brief.png');
    void runs.get(run.id)?.continueWithBrief();
    return;
  }
  if (e.type === 'verdict') {
    await shot(run.reconvenedFrom ? '4-reconvened.png' : '2-candidates.png');
    // First pass takes the top card; a reconvened pass takes the second one.
    const pick = e.verdict.winners[run.reconvenedFrom ? 1 : 0] ?? e.verdict.winners[0];
    if (pick) void runs.get(run.id)?.choose(pick.id);
  }
  if (e.type === 'status' && (e.status === 'done' || e.status === 'failed' || e.status === 'cancelled')) {
    await shot(run.reconvenedFrom ? `5-${e.status}.png` : `3-${e.status}.png`);
    log(`auto run ended: ${e.status}${run.error ? ` (${run.error})` : ''}${run.reconvenedFrom ? ' (reconvened)' : ''}`);
    if (e.status === 'done' && flag('auto-reconvene') && !autoReconvened) {
      autoReconvened = true;
      log('auto: reconvening');
      await reconvene(run.id);
      return;
    }
    setTimeout(() => app.quit(), 500);
  }
}

/** Removes one run for good: its pipeline if one holds it, its record and its work folder. */
async function removeRun(id: string): Promise<void> {
  const held = runs.get(id);
  if (held && held.run.status === 'running' && !held.cancelled) throw new Error('This run is still working. Stop it first, then delete it.');
  // A run waiting at the brief or the cards holds a pipeline too; end it so nothing saves the record back.
  held?.cancel();
  runs.delete(id);
  await fs.rm(path.join(runsDir(), `${id}.json`), { force: true });
  await fs.rm(path.join(workDir(), id), { recursive: true, force: true }).catch(() => {});
  log(`deleted run ${id}`);
}

// ---------- ipc ----------
function registerIpc(): void {
  handle('settings:get', () => settingsView());
  handle('settings:set', async (_e, patch: SettingsPatch) => {
    if (patch.apiKey !== undefined) await setApiKey(patch.apiKey);
    if (patch.codexKey !== undefined) await setCodexKey(patch.codexKey);
    if (patch.opencodeKey) {
      const { provider, key } = patch.opencodeKey;
      if (typeof provider !== 'string' || !PROVIDER_ID.test(provider)) throw new Error('Unknown provider.');
      await setOpencodeKey(provider, typeof key === 'string' ? key.slice(0, 500) : null);
    }
    const rest: Parameters<typeof saveSettings>[0] = {};
    if (patch.backend) rest.backend = patch.backend;
    if (patch.models) rest.models = patch.models as Record<BackendId, string>;
    if (patch.translationModels) rest.translationModels = patch.translationModels as Record<BackendId, string>;
    const current = await loadSettings();
    if (patch.stepModels || patch.resetSteps) {
      const next = Object.fromEntries(BACKEND_IDS.map((id) => [id, { ...current.stepModels[id] }])) as Record<BackendId, Partial<Record<TunedStep, string>>>;
      if (patch.resetSteps && BACKEND_IDS.includes(patch.resetSteps)) next[patch.resetSteps] = {};
      for (const [id, steps] of Object.entries(patch.stepModels ?? {}) as [BackendId, Partial<Record<TunedStep, string>>][]) {
        if (!BACKEND_IDS.includes(id)) continue;
        for (const [step, m] of Object.entries(steps ?? {}) as [TunedStep, string][]) {
          if (!TUNED_STEPS.includes(step)) continue;
          if (typeof m === 'string' && m.trim()) next[id][step] = m.trim();
          else delete next[id][step];
        }
      }
      rest.stepModels = next;
    }
    if (patch.stepEfforts || patch.resetSteps) {
      const next: Partial<Record<TunedStep, Effort>> = patch.resetSteps ? {} : { ...current.stepEfforts };
      for (const [step, e] of Object.entries(patch.stepEfforts ?? {}) as [TunedStep, Effort | null][]) {
        if (!TUNED_STEPS.includes(step)) continue;
        if (e && EFFORTS.includes(e)) next[step] = e;
        else delete next[step];
      }
      rest.stepEfforts = next;
    }
    if (patch.language && LANGUAGES.includes(patch.language)) rest.language = patch.language;
    if (patch.uiLanguage && UI_LANGUAGES.includes(patch.uiLanguage)) rest.uiLanguage = patch.uiLanguage;
    if (typeof patch.reviewBrief === 'boolean') rest.reviewBrief = patch.reviewBrief;
    if (typeof patch.holdToSeed === 'boolean') rest.holdToSeed = patch.holdToSeed;
    if (typeof patch.pdfImages === 'boolean') rest.pdfImages = patch.pdfImages;
    if (patch.limits) rest.limits = normalizeLimits(patch.limits);
    if (patch.lastContext !== undefined) rest.lastContext = patch.lastContext;
    if (patch.commands) rest.commands = patch.commands as Record<BackendId, string>;
    if (patch.lastProject !== undefined) rest.lastProject = patch.lastProject;
    if (patch.lastIdea !== undefined) rest.lastIdea = patch.lastIdea;
    if (patch.setupDone === true) rest.setupDone = true;
    if (Object.keys(rest).length) await saveSettings(rest);
    if (patch.commands || patch.apiKey !== undefined || patch.codexKey !== undefined || patch.opencodeKey) void getEngines(true);
    return settingsView();
  });
  handle('engine:list', (_e, refresh: boolean) => getEngines(Boolean(refresh)));
  // OpenCode's providers, for the key picker in Settings: names and ids only, never a key.
  handle('opencode:providers', async () => (await opencodeProviders()).map(({ id, name }) => ({ id, name })));
  handle('setup:status', async (_e, refresh: boolean) => {
    // --setup-clean shows the wizard as a computer with nothing installed would see it. Only the display changes:
    // its Install buttons still run the real installers.
    if (flag('setup-clean')) return setupStatuses([], { cli: { claude: '', codex: '', opencode: '' }, claudeVersion: '', claudeLogin: false, hasApiKey: false, hasEnvKey: false, hasCodexKey: false, hasNode: false });
    return setupStatuses(await getEngines(Boolean(refresh)), await setupFacts());
  });
  // The renderer names an engine and a step, never a command: the commands are the fixed ones in setup.ts.
  handle('setup:run', async (_e, p: { backend: BackendId; action: SetupAction }) => {
    if (!p || !BACKEND_IDS.includes(p.backend) || !SETUP_ACTIONS.includes(p.action)) throw new Error('Unknown setup step.');
    const step = setupStep(p.backend, p.action, await setupFacts());
    await openTerminal(step, terminalEnv());
    log(`setup: ${p.action} ${p.backend}: ${step.command}`);
    return { command: step.command };
  });
  handle('engine:smoke', async (_e, p: { backend: BackendId; model: string }) => {
    const s = await loadSettings();
    const dir = path.join(workDir(), 'smoke');
    await fs.mkdir(dir, { recursive: true });
    return smokeEngine(p.backend, {
      model: p.model,
      env: await buildEnv(p.backend),
      command: s.commands[p.backend],
      executablePath: p.backend === 'claude' ? sdkExecutable() : undefined,
      workDir: dir,
      cwd: dir,
    });
  });
  handle('project:pick', async () => {
    if (!win) return null;
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'], title: 'Choose a project folder' });
    return r.canceled || r.filePaths.length === 0 ? null : r.filePaths[0];
  });
  handle('context:pick', async () => {
    if (!win) return null;
    const r = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      title: 'Load what it should know from a file',
      filters: [{ name: 'Text or Word document', extensions: CONTEXT_FILE_EXTENSIONS }],
    });
    return r.canceled || r.filePaths.length === 0 ? null : readContextFile(r.filePaths[0]);
  });
  handle('project:resolve', (_e, input: string) =>
    resolveProject(input, clonesDir(), (line) => win?.webContents.send('project:progress', line)),
  );
  // Projects are folders (projects.ts). Opening one the person already has says so, and the window goes to it.
  handle('project:list', async () => listProjects(projectsFile(), await listRuns(runsDir())));
  handle('project:open', async (_e, input: string) => {
    const project = await resolveProject(String(input ?? ''), clonesDir(), (line) => win?.webContents.send('project:progress', line));
    const { existed } = await rememberProject(projectsFile(), project, await listRuns(runsDir()));
    return { project, existed };
  });
  handle('project:note', async (_e, p: { project: Pick<ProjectInfo, 'path' | 'name' | 'source' | 'kind'>; note: string }) => {
    const at = p?.project;
    if (!at || typeof at.path !== 'string' || !at.path.trim() || typeof at.name !== 'string') throw new Error('Project not found.');
    const kind = at.kind === 'github' ? 'github' : 'local';
    await setProjectNote(projectsFile(), { path: at.path, name: at.name, source: String(at.source ?? at.path), kind }, String(p.note ?? '').slice(0, 40000));
  });
  // Removes a project from the app: its runs and its note. The folder itself is never touched.
  handle('project:delete', async (_e, projectPath: string) => {
    if (typeof projectPath !== 'string' || !projectPath.trim()) throw new Error('Project not found.');
    const mine = (await listRuns(runsDir())).filter((r) => sameProjectPath(r.project.path, projectPath));
    const busy = mine.some((r) => {
      const held = runs.get(r.id);
      return held && held.run.status === 'running' && !held.cancelled;
    });
    if (busy) throw new Error('An idea in this project is still working. Stop it first, then remove the project.');
    for (const r of mine) await removeRun(r.id);
    await forgetProject(projectsFile(), projectPath);
    log(`removed project ${projectPath} with ${mine.length} run(s)`);
  });
  // What came of each design of a project, for the badges in its list of ideas (outcomes.ts): git and the saved runs
  // only, nothing is paid for.
  handle('project:outcomes', async (_e, p: Pick<ProjectInfo, 'path' | 'name' | 'source' | 'kind'>) => {
    if (!p || typeof p.path !== 'string' || !p.path.trim() || !existsSync(p.path)) return [];
    const project: ProjectInfo = { path: p.path, name: String(p.name ?? ''), source: String(p.source ?? p.path), kind: p.kind === 'github' ? 'github' : 'local' };
    const { outcomes } = await findDesignOutcomes(runsDir(), project);
    return outcomes.map((o) => ({ runId: o.runId, cardId: o.cardId, state: o.state, evidence: o.evidence }));
  });
  // What a project's page says about its reading. Git and the saved runs only: nothing runs, nothing is paid for.
  handle('project:reading', async (_e, p: { project: Pick<ProjectInfo, 'path' | 'name' | 'source' | 'kind'>; note: string }) => {
    const at = p?.project;
    if (!at || typeof at.path !== 'string' || !at.path.trim() || !existsSync(at.path)) return null;
    const pdfs = await findPdfs(at.path).catch(() => []);
    const project: ProjectInfo = { path: at.path, name: String(at.name ?? ''), source: String(at.source ?? at.path), kind: at.kind === 'github' ? 'github' : 'local', ...(pdfs.length ? { pdfCount: pdfs.length } : {}) };
    return projectReading(runsDir(), project, String(p.note ?? '').trim(), await projectHead(project.path));
  });
  // Read again: a run that only reads the whole project and stops at the brief check. The person asked for it by
  // name, with the engine in Settings; it costs one explore step.
  handle('project:read', async (_e, p: { project: ProjectInfo; note?: string }) => {
    if (!p?.project?.path || !existsSync(p.project.path)) throw new Error('Project not found.');
    return createRun({ idea: READING_IDEA, context: p.note, project: p.project, forceExplore: true, readingOnly: true });
  });
  handle(
    'run:start',
    async (_e, p: { project: ProjectInfo; idea: string; context?: string; backend: BackendId; model: string; effort?: Effort | null; language?: Language }) => {
      if (!p.idea?.trim()) throw new Error('Type a seed idea first.');
      return createRun({ idea: p.idea, context: p.context, project: p.project }, p.backend, p.model, p.effort, p.language);
    },
  );
  handle('run:continue', async (_e, p: { runId: string; brief?: string; translated?: string }) => {
    const pipeline = await waitingPipeline(p.runId, 'awaiting_brief');
    // A run parked at the checkpoint can be continued from history while another one runs; one run at a time, as in createRun.
    for (const other of runs.values()) if (other !== pipeline && other.run.status === 'running') other.cancel();
    void pipeline.continueWithBrief(p.brief, p.translated);
  });
  handle('run:resume', (_e, runId: string) => resume(runId));
  handle('run:reconvene', (_e, runId: string) => reconvene(runId));
  handle('run:reexplore', (_e, runId: string) => reexplore(runId));
  handle('run:choose', async (_e, p: { runId: string; id: string }) => {
    const pipeline = await waitingPipeline(p.runId, 'awaiting_choice');
    // An unknown id would only reject inside the void call below, a silent dead click; throwing here shows a toast.
    if (!cardFor(pipeline.run, p.id)) throw new Error(`Unknown card ${p.id}.`);
    for (const other of runs.values()) if (other !== pipeline && other.run.status === 'running') other.cancel();
    void pipeline.choose(p.id);
  });
  handle('run:cancel', (_e, runId: string) => {
    runs.get(runId)?.cancel();
  });
  handle('run:list', () => listRuns(runsDir()));
  // The record a pipeline holds is the live one (the file can be a write behind). `live` tells the window that a
  // pipeline in this session is running or waiting on it, so Stop works on a run that was left and reopened.
  handle('run:load', async (_e, id: string) => {
    const held = runs.get(id);
    const run = held?.run ?? (await loadRun(runsDir(), id));
    if (!run) return null;
    const live = Boolean(held && !held.cancelled && (run.status === 'running' || run.status === 'awaiting_brief' || run.status === 'awaiting_choice'));
    return { run, live };
  });
  // The run that starting or continuing another one would stop (one run at a time), so the window can ask first.
  handle('run:busy', (_e, exceptId?: string) => {
    for (const p of runs.values()) {
      if (p.run.id !== exceptId && p.run.status === 'running' && !p.cancelled) return { id: p.run.id, idea: p.run.idea };
    }
    return null;
  });
  // Without a card id these act on the first design exactly as before; with one, on that extra design.
  // Open documents: writes the run's files into the app's documents folder and opens it. `cards` is the cards as the
  // window writes them (in the person's language); it only ever becomes Cards.md in that folder.
  handle('run:documents', async (_e, runId: string, cards?: string) => {
    const run = runs.get(runId)?.run ?? (await loadRun(runsDir(), runId));
    if (!run) throw new Error('Run not found.');
    const dir = await writeDocuments(documentsRoot(), run, typeof cards === 'string' ? cards.slice(0, 200_000) : undefined);
    if (run.documentsDir !== dir) {
      run.documentsDir = dir;
      await saveRun(runsDir(), run);
    }
    const err = await shell.openPath(dir);
    if (err) throw new Error(err);
    return dir;
  });
  // A project's documents folder, opened from its page; false when it has none yet.
  handle('project:documents', async (_e, p: { path: string; name: string }) => {
    const dir = await projectDocumentsDir(documentsRoot(), p, false);
    if (!dir) return false;
    const err = await shell.openPath(dir);
    if (err) throw new Error(err);
    return true;
  });
  handle('run:handoff', (_e, p: { runId: string; kind: HandoffKind }) => rehandoff(p.runId, p.kind));
  handle('run:design-too', (_e, p: { runId: string; cardId: string }) => designAnother(p.runId, p.cardId));
  // Removes a run from Recent for good: its record and its scratch folder. Files saved into the project stay.
  handle('run:delete', async (_e, id: string) => {
    if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw new Error('Run not found.');
    await removeRun(id);
  });
  handle('run:export', async (_e, runId: string, cardId?: string, english?: boolean) => {
    const run = runs.get(runId)?.run ?? (await loadRun(runsDir(), runId));
    if (!run || !win) throw new Error('Run not found.');
    const entry = cardId ? extraDesign(run, cardId) : null;
    const title = entry ? titleOf(entry.design, cardFor(run, cardId!)?.title ?? cardId!) : designTitle(run);
    const r = await dialog.showSaveDialog(win, {
      title: 'Export design',
      defaultPath: `${slugify(title)}.md`,
      filters: [{ name: 'Markdown', extensions: ['md'] }],
    });
    if (r.canceled || !r.filePath) return null;
    await fs.writeFile(r.filePath, exportMarkdownFor(entry ?? run, Boolean(english)), 'utf8');
    return r.filePath;
  });
  handle('clipboard:write', (_e, text: string) => clipboard.writeText(text));
  // Only a file this run saved, or a saved design its outcomes panel lists: the page never names an arbitrary path.
  handle('shell:showInFolder', async (_e, runId: string, p: string) => {
    const run = runs.get(runId)?.run ?? (await loadRun(runsDir(), runId));
    if (!run) throw new Error('Run not found.');
    const saved = [...(run.savedPaths ?? []), ...(run.moreDesigns ?? []).flatMap((d) => d.savedPaths ?? []), ...(run.earlierOutcomes ?? []).map((o) => o.savedPath ?? '')];
    if (!p || !saved.includes(p)) throw new Error('That file was not saved by this run.');
    if (!existsSync(p)) throw new Error(`${p} is no longer there.`);
    shell.showItemInFolder(p);
  });
  handle('starters:list', () => loadStarters(appPrompts));
  // The licence and the open-source notices, which the build puts beside the app (scripts/build.mjs).
  // Opened in the person's text viewer: a file inside app.asar cannot be opened from outside, so it is copied out first.
  handle('app:open-doc', async (_e, which: string) => {
    const name = which === 'notices' ? 'THIRD-PARTY-NOTICES.txt' : which === 'licence' ? 'LICENSE.txt' : '';
    if (!name) throw new Error('Unknown document.');
    const out = path.join(userData(), 'docs', name);
    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.writeFile(out, await fs.readFile(path.join(__dirname, '..', name), 'utf8'), 'utf8');
    const err = await shell.openPath(out);
    if (err) throw new Error(err);
  });
  // The address is fixed here: the window never names one.
  handle('app:open-source', () => void shell.openExternal(SOURCE_URL));
  // A run that needs the person while they are in another window (onRunEvent in runView.ts) flashes the taskbar button.
  handle('app:attention', () => {
    if (!win || win.isDestroyed() || win.isFocused()) return;
    win.flashFrame(true);
    win.once('focus', () => win?.flashFrame(false));
  });
  // Things that went wrong while starting, told once: a damaged settings file set aside.
  handle('app:notices', () => {
    const kept = takeSettingsNotice();
    if (kept) startupNotices.push(`Your settings file could not be read, so the settings are back to their defaults. The damaged file was kept as ${kept}.`);
    return startupNotices.splice(0);
  });
}

// ---------- lifecycle ----------
/** The self-check flags run beside an open app: they take no instance lock and leave its runs alone. */
const SELF_CHECK = AUTO.enabled || flag('screenshot') !== null;
const startupNotices: string[] = [];
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Nothing here may stop the window from opening: a run record that cannot be rewritten once left a process with no
 * window (which the release hook then took for an open app).
 */
async function start(): Promise<void> {
  // The installed app has no menu: its default one carried Toggle Developer Tools behind the Alt key.
  if (app.isPackaged) Menu.setApplicationMenu(null);
  if (!SELF_CHECK) {
    try {
      await reconcileRuns(runsDir());
    } catch (err) {
      log(`runs could not be reconciled: ${errText(err)}`);
    }
  }
  registerIpc();
  try {
    win = createWindow();
  } catch (err) {
    log(`the window could not open: ${errText(err)}`);
    // A blocking dialog would hang an unattended self-check.
    if (!SELF_CHECK) dialog.showErrorBox('Idea Designer could not start', errText(err));
    app.exit(1);
    return;
  }
  for (const n of startupNotices) log(`startup notice: ${n}`);
  win.on('closed', () => {
    win = null;
  });
  if (DEV) win.webContents.openDevTools({ mode: 'detach' });
  void getEngines().catch((err) => log(`engine detection failed: ${err}`));

  // Under a self-check nobody sees the window's console, so its errors go to the log.
  if (SELF_CHECK) {
    win.webContents.on('console-message', (_e, level, message, line, source) => {
      if (level >= 3) log(`self-check renderer error: ${message} (${path.basename(source)}:${line})`);
    });
  }
  win.webContents.once('did-finish-load', async () => {
    const single = flag('screenshot');
    if (single) {
      if (flag('open-settings')) {
        await new Promise((r) => setTimeout(r, 6000));
        await win!.webContents.executeJavaScript("document.getElementById('btn-settings').click()");
        // --open-settings=run shows that tab instead of Engine.
        const tab = flag('open-settings');
        if (tab === 'run') await win!.webContents.executeJavaScript(`document.querySelector('#settings-tabs [data-tab="${tab}"]').click()`);
      }
      // --open-setup opens the setup wizard and waits for its check of what is installed.
      if (flag('open-setup')) {
        await new Promise((r) => setTimeout(r, 1500));
        await win!.webContents.executeJavaScript("document.getElementById('btn-setup').click()");
        await new Promise((r) => setTimeout(r, 12000));
      }
      // --open-run=<id> opens that run from Recent before the capture; --scroll=<n> scrolls the page or the stage
      // down by n pixels. With a run open, what model output put on the stage is counted into the log: rendered
      // markdown must never add a button, a style, an image or a form control.
      // --open-project=<name> opens that project's page.
      const openProject = flag('open-project');
      if (openProject) {
        await new Promise((r) => setTimeout(r, 1500));
        await win!.webContents.executeJavaScript(`window.ideaSelfCheck?.openProject(${JSON.stringify(openProject)})`);
        await new Promise((r) => setTimeout(r, 800));
        // --demo-reading shows that page as it looks while Read again works out of sight, without paying for a step.
        if (flag('demo-reading')) await win!.webContents.executeJavaScript('window.ideaSelfCheck?.demoReading()');
      }
      const openId = flag('open-run');
      if (openId && /^[\w-]+$/.test(openId)) {
        await new Promise((r) => setTimeout(r, 1500));
        await win!.webContents.executeJavaScript(`window.ideaSelfCheck?.openRun(${JSON.stringify(openId)})`);
        await new Promise((r) => setTimeout(r, 1500));
        const dom = await win!.webContents.executeJavaScript(
          `JSON.stringify({ view: document.getElementById('view-run').classList.contains('hidden') ? 'home' : 'run', inDocs: Object.fromEntries(['button','style','img','input','textarea','form','[style]','[class]','[id]','a[href]'].map((s) => [s, document.querySelectorAll('#stage .doc ' + s).length])) })`,
        );
        log(`self-check dom for ${openId}: ${dom}`);
      }
      // --demo-activity sends the opened run a few activity lines of the kind an engine reports, and shows the log:
      // the only way to look at the Activity wording without paying for a step.
      if (flag('demo-activity') && openId) {
        const lines = ['Read README.md', 'Read src/main/pipeline.ts', 'Glob **/*.md', 'Grep "findReusableBrief" in src/main', '$ git log --oneline -40', 'Read prompts/judge.md', 'Read build/icon.png', 'Read src/renderer/runActions.ts'];
        send({ type: 'activity', runId: openId, step: 'judge', kind: 'info', text: 'Claude Code · claude-opus-5-5' });
        for (const text of lines) send({ type: 'activity', runId: openId, step: 'judge', kind: 'tool', text });
        await win!.webContents.executeJavaScript("document.getElementById('btn-activity').click()");
      }
      // --demo-seed shows the seed toy under the opened run with the seed in mid-air, which otherwise appears only
      // while a step is at work and paid for.
      if (flag('demo-seed') && openId) await win!.webContents.executeJavaScript('window.ideaSelfCheck?.demoSeed()');
      // --open-folds opens the "set aside" folds on the stage, which are closed until the person asks.
      if (flag('open-folds')) await win!.webContents.executeJavaScript("document.querySelectorAll('#stage details.rejected').forEach((d) => { d.open = true; })");
      await new Promise((r) => setTimeout(r, 1200));
      const scroll = Number(flag('scroll'));
      if (scroll > 0) {
        // With --open-settings it scrolls the Settings drawer instead.
        await win!.webContents.executeJavaScript(
          `document.getElementById(!document.getElementById('drawer').classList.contains('hidden') ? 'drawer' : document.getElementById('view-run').classList.contains('hidden') ? 'view-home' : 'stage').scrollBy(0, ${Math.round(scroll)})`,
        );
        await new Promise((r) => setTimeout(r, 500));
      }
      // A window that is not painting (screen locked, display asleep) never answers capturePage, and the self-check
      // then stayed open for good. The state of the page is logged either way.
      const page = await win!.webContents.executeJavaScript(
        `JSON.stringify({ view: document.getElementById('view-run').classList.contains('hidden') ? 'home' : 'run', projects: document.querySelectorAll('.project-card').length, recent: document.querySelectorAll('.history-row').length, pages: document.querySelectorAll('.pager .page-btn').length, cards: document.querySelectorAll('#stage .card').length, stageChars: document.getElementById('stage').innerText.length, setup: document.getElementById('setup').classList.contains('hidden') ? null : [...document.querySelectorAll('.setup-row')].map((r) => r.querySelector('b').textContent + ': ' + r.querySelector('.badge').textContent) })`,
      );
      log(`self-check page: ${page}`);
      try {
        const img = await Promise.race([win!.webContents.capturePage(), new Promise<null>((r) => setTimeout(() => r(null), 15000))]);
        if (img) await fs.writeFile(single, img.toPNG());
        else log('self-check: no screenshot, the window did not paint within 15 s (screen locked or covered?)');
      } catch (err) {
        log(`self-check: no screenshot: ${errText(err)}`);
      }
      app.quit();
      return;
    }
    // --setup opens the setup wizard at launch, on any profile.
    if (flag('setup')) {
      await new Promise((r) => setTimeout(r, 800));
      await win!.webContents.executeJavaScript("document.getElementById('btn-setup').click()").catch(() => {});
    }
    if (AUTO.enabled && AUTO.project && AUTO.idea) {
      try {
        const project = await resolveProject(AUTO.project, clonesDir(), log);
        await createRun({ idea: AUTO.idea, context: AUTO.context ?? undefined, project }, AUTO.backend ?? undefined, AUTO.model ?? undefined, AUTO.effort ?? undefined, AUTO.language ?? undefined);
        await shot('1-explore.png');
      } catch (err) {
        log(`auto start failed: ${err instanceof Error ? err.message : String(err)}`);
        app.quit();
      }
    }
  });
}

// The installed app does not start with a debugging port or inspector open (2026-11-18): either would let another
// program on the computer drive the running app, which holds the person's API keys. (It was first done to keep the
// prompts closed; they are public now, open-source.md.) The fuses in package.json refuse --inspect and NODE_OPTIONS;
// Chromium's own switches are refused here, before any window exists.
if (app.isPackaged && process.argv.some((a) => /^--(remote-debugging-(port|pipe)|remote-allow-origins|inspect|js-flags)/i.test(a))) {
  app.exit(1);
}

// One instance per profile. A second one once marked the first one's live run "Interrupted when the app closed",
// offered Resume on it, and wrote its own stale copy of the settings over a key saved in the first.
if (!SELF_CHECK && !app.requestSingleInstanceLock()) {
  // From source (npm start, npm run dev) say why nothing opened: the build that is already open is the one in front.
  if (!app.isPackaged) process.stderr.write('Idea Designer is already open; close it to run this build.\n');
  app.exit(app.isPackaged ? 0 : 1);
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  void app.whenReady().then(start);
  app.on('window-all-closed', () => {
    for (const p of runs.values()) p.cancel();
    app.quit();
  });
}
