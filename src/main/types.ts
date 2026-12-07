// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
/** Another of the run's cards, designed after the first. Only `cardId` is required: an entry fills in step by step. */
export type MoreDesign = {
  cardId: string;
  design?: string;
  designTranslated?: string;
  handoff?: string;
  handoffNote?: string;
  handoffKind?: HandoffKind;
  handoffLabel?: string;
  savedPaths?: string[];
  /** When this design was written, and the project's commit at that moment (see RunRecord.designedHead). */
  designedAt?: string;
  designedHead?: string;
};

/** The handoff a design gets: a Claude Code prompt, a playtest packet, a revision brief, an action plan or a study protocol. */
export type HandoffKind = 'code' | 'play' | 'revision' | 'plan' | 'protocol';

import type { LimitStep, Limits } from './limits';

/** `focus` is the short look at the project for one seed, after the reading of the whole project (prompts/focus.md). */
export type StepId = 'explore' | 'focus' | 'translate_brief' | 'diverge' | 'judge' | 'translate_cards' | 'expand' | 'handoff' | 'translate';

/**
 * The steps whose model and effort Settings sets one by one (2026-11-11, the author: "make it all customizable in the
 * settings and use the recommended"). Translations keep their own model setting and their prompt's effort.
 */
export type TunedStep = 'read' | 'explore' | 'focus' | 'diverge' | 'judge' | 'expand' | 'handoff';
/**
 * `read` is the PDF reading pass before explore (2026-11-19, the author, after a run on a folder of PDFs cost $31:
 * "change the recommended model and effort to read them"): its sessions run as part of explore, on their own model.
 */
export const TUNED_STEPS: TunedStep[] = ['read', 'explore', 'focus', 'diverge', 'judge', 'expand', 'handoff'];
export const TUNED_STEP_LABEL: Record<TunedStep, string> = {
  read: 'Reading the PDFs',
  explore: 'Reading the project',
  focus: 'Looking for the seed',
  diverge: 'Imagining directions',
  judge: 'Judging them',
  expand: 'Designing',
  handoff: 'Writing the handoff',
};
export const isTunedStep = (id: string): id is TunedStep => (TUNED_STEPS as string[]).includes(id);
/** In Settings, a step set to the main model whatever the recommendation; an absent choice means the recommended one. */
export const MAIN_MODEL = 'main';

/** The seed a reading-only run carries, since every run has one; it never reaches a prompt. */
export const READING_IDEA = 'Read the whole project';

/** The heading of the brief's section about the seed: written by explore before 2026-11-11, by the focus pass since. */
export const SEED_SECTION = '## Relevant to the seed';

/**
 * True for a brief explore wrote for one seed (before 2026-11-11, or from an edited explore.md that still asks for
 * it): it carries its own seed section, so it is reused only for that seed and gets no focus pass. A brief without it
 * is a reading of the whole project, reused for any seed.
 */
export const seedBound = (brief: string | undefined): boolean => new RegExp(`^${SEED_SECTION}`, 'm').test(brief ?? '');

/** A run that still needs its focus pass before diverge: it has a reading, no seed section and no ideas yet. */
export function needsFocus(run: RunRecord): boolean {
  return Boolean(run.brief) && !run.readingOnly && !run.seedFocus && !seedBound(run.brief) && !run.verdict && !run.candidates?.length;
}

/**
 * Language the person reads in. The pipeline always works in English (prompts, rubric, code names);
 * any other choice adds a display-only translator at each screen: the brief, the cards, the finished design.
 * The Claude Code handoff stays in English for the coding agent; a playtest packet or revision brief is written in the
 * language of the material, since it quotes and rewrites that material.
 */
export const LANGUAGES = [
  'English',
  'Italian',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'European Portuguese',
  'Albanian',
  'Catalan',
  'Croatian',
  'Czech',
  'Danish',
  'Dutch',
  'Finnish',
  'Hungarian',
  'Indonesian',
  'Norwegian',
  'Polish',
  'Romanian',
  'Slovak',
  'Slovenian',
  'Swedish',
  'Turkish',
  'Vietnamese',
  'Greek',
  'Bulgarian',
  'Russian',
  'Serbian',
  'Ukrainian',
  'Hindi',
  'Thai',
  'Japanese',
  'Korean',
  'Simplified Chinese',
  'Traditional Chinese',
] as const;
export type Language = (typeof LANGUAGES)[number];
/** Each language under its own name, as its speakers write it. */
export const LANGUAGE_LABEL: Record<Language, string> = {
  English: 'English',
  Italian: 'Italiano',
  Spanish: 'Español',
  French: 'Français',
  German: 'Deutsch',
  Portuguese: 'Português (Brasil)',
  'European Portuguese': 'Português (Portugal)',
  Albanian: 'Shqip',
  Catalan: 'Català',
  Croatian: 'Hrvatski',
  Czech: 'Čeština',
  Danish: 'Dansk',
  Dutch: 'Nederlands',
  Finnish: 'Suomi',
  Hungarian: 'Magyar',
  Indonesian: 'Bahasa Indonesia',
  Norwegian: 'Norsk',
  Polish: 'Polski',
  Romanian: 'Română',
  Slovak: 'Slovenčina',
  Slovenian: 'Slovenščina',
  Swedish: 'Svenska',
  Turkish: 'Türkçe',
  Vietnamese: 'Tiếng Việt',
  Greek: 'Ελληνικά',
  Bulgarian: 'Български',
  Russian: 'Русский',
  Serbian: 'Српски',
  Ukrainian: 'Українська',
  Hindi: 'हिन्दी',
  Thai: 'ไทย',
  Japanese: '日本語',
  Korean: '한국어',
  'Simplified Chinese': '简体中文',
  'Traditional Chinese': '繁體中文',
};
/**
 * The language as the translation prompts name it ({{language}}). The stored value is that name, except Portuguese:
 * it was the only Portuguese until 2026-11-18 and saved runs carry it, so it stays and is said in full here.
 */
export const promptLanguage = (l: Language): string => (l === 'Portuguese' ? 'Brazilian Portuguese' : l);

/**
 * The language of the app itself: its buttons, labels and explanations (src/renderer/i18n). Separate from the language
 * of the results above, which a model translates for each run; these are written out in catalogs, one per language,
 * so there are fewer of them. BCP 47 tags, also used for dates and plurals.
 */
export const UI_LANGUAGES = ['en', 'it', 'es', 'fr', 'de', 'pt-BR', 'pt-PT', 'sq', 'nl', 'pl', 'ro', 'tr', 'el', 'ru', 'uk', 'ja', 'ko', 'zh-CN'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];
export const UI_LANGUAGE_LABEL: Record<UiLanguage, string> = {
  en: 'English',
  it: 'Italiano',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  'pt-BR': 'Português (Brasil)',
  'pt-PT': 'Português (Portugal)',
  sq: 'Shqip',
  nl: 'Nederlands',
  pl: 'Polski',
  ro: 'Română',
  tr: 'Türkçe',
  el: 'Ελληνικά',
  ru: 'Русский',
  uk: 'Українська',
  ja: '日本語',
  ko: '한국어',
  'zh-CN': '简体中文',
};
/**
 * The app language for a system locale ("it-IT", "pt", "zh-Hans-CN"): the same tag, else the same language, else
 * English. Traditional Chinese readers get English rather than Simplified.
 */
export function matchUiLanguage(locale: string | undefined): UiLanguage {
  const tag = (locale ?? '').trim().replace(/_/g, '-').toLowerCase();
  if (!tag) return 'en';
  const exact = UI_LANGUAGES.find((l) => l.toLowerCase() === tag);
  if (exact) return exact;
  const [base, ...rest] = tag.split('-');
  if (base === 'zh') return rest.some((p) => p === 'tw' || p === 'hk' || p === 'mo' || p === 'hant') ? 'en' : 'zh-CN';
  return UI_LANGUAGES.find((l) => l.toLowerCase().split('-')[0] === base) ?? 'en';
}
export const needsTranslation = (l: Language | undefined): l is Exclude<Language, 'English'> => Boolean(l && l !== 'English');

/**
 * The candidate behind a set-aside entry. diverge() renumbers every session's candidates (and earlier runs' winners)
 * into one c1…cN list, so an id is unique within a run. The judge may merge twins into one entry whose id names
 * several ("c3, c9"): try the id exactly, then each cN in it in order, and take the first candidate that exists and is
 * not one of the three cards. Nothing beyond that is guessed; an entry that resolves to nothing gets no button.
 */
export function setAsideCandidate(run: RunRecord, r: Rejected): Candidate | undefined {
  const winners = new Set((run.verdict?.winners ?? []).map((w) => w.id));
  return candidatesNamed(run.candidates, r.id).find((c) => !winners.has(c.id));
}

/** The candidates a judge's id names, in order: the id exactly, then each cN in a merged-twins id ("c3, c9"). */
export function candidatesNamed(candidates: Candidate[] | undefined, id: string): Candidate[] {
  const out: Candidate[] = [];
  for (const one of [id.trim(), ...(id.match(/c\d+/g) ?? [])]) {
    const c = candidates?.find((x) => x.id === one);
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}

/**
 * The chosen card as expand reads it: the idea and what the builder must get right, without the judging (scores,
 * verdict) or the run's bookkeeping (ids, sessions, earlier runs), which the design has no use for.
 */
export function chosenForExpand(w: Winner): Record<string, unknown> {
  return {
    title: w.title,
    surface: w.surface,
    use: w.use ?? '',
    payoff: w.payoff ?? '',
    mechanism: w.mechanism,
    leans_on: w.leans_on ?? [],
    delight_moment: w.delight_moment,
    risk: w.risk ?? '',
    must_get_right: w.must_get_right,
  };
}

/**
 * The card for an id: one of the judge's three, or a set-aside idea the person chose to design anyway, built in memory
 * from its candidate and the judge's English reason (never stored). The reason becomes what must be gotten right, so
 * expand and the handoff answer the objection instead of ignoring it.
 */
export function cardFor(run: RunRecord, id: string): Winner | undefined {
  const w = run.verdict?.winners.find((x) => x.id === id);
  if (w) return w;
  for (const r of run.verdict?.rejected ?? []) {
    const c = setAsideCandidate(run, r);
    if (c?.id === id) {
      return { ...c, scores: {}, verdict: '', must_get_right: `Answer the judge's objection: "${r.reason}"`, setAsideBecause: r.reason };
    }
  }
  return undefined;
}

/**
 * Where Resume picks up a stopped, failed or interrupted run: the first step whose result the record lacks. Every
 * earlier step is kept and not paid for again. `diverge` goes back to the brief check first when that setting is on;
 * `cards` and `finished` cost nothing (the results are all there, only the status was cut short).
 */
export type ResumePoint = 'explore' | 'focus' | 'diverge' | 'judge' | 'translate_cards' | 'cards' | 'expand' | 'handoff' | 'translate' | 'finished';

export function resumePoint(run: RunRecord): ResumePoint {
  // A set-aside idea the person chose resumes at expand like a card, not back at the cards.
  if (run.chosenId && cardFor(run, run.chosenId)) {
    if (!run.design) return 'expand';
    if (!run.handoff) return 'handoff';
    if (needsTranslation(run.language) && !run.designTranslated) return 'translate';
    return 'finished';
  }
  if (!run.brief) return 'explore';
  if (needsFocus(run)) return 'focus';
  if (!run.verdict) return run.candidates?.length ? 'judge' : 'diverge';
  if (needsTranslation(run.language) && !run.verdictTranslated) return 'translate_cards';
  return 'cards';
}

export type BackendId = 'claude' | 'codex' | 'opencode';
export const BACKEND_IDS: BackendId[] = ['claude', 'codex', 'opencode'];
// The engines as menus name them. The Claude engine is "Claude", not "Claude Code" (2026-11-19): Anthropic's branding
// rules for products built on its Agent SDK do not allow "Claude Code" as a choice in a menu; saying in plain text that
// the app runs Claude Code is allowed, and "Claude Code" still names the person's own tool (installing it, a handoff).
/**
 * The coding agent a design's prompt is handed to (2026-11-19, the author: "if using other engines it is misleading"):
 * the tool the person runs Idea Designer on, which is installed and signed in. The prompt itself works in any agent.
 */
export const CODING_AGENT: Record<BackendId, { name: string; command: string }> = {
  claude: { name: 'Claude Code', command: 'claude' },
  codex: { name: 'Codex', command: 'codex' },
  opencode: { name: 'OpenCode', command: 'opencode' },
};

export const BACKEND_LABEL: Record<BackendId, string> = {
  claude: 'Claude',
  codex: 'Codex CLI',
  opencode: 'OpenCode',
};

/** awaiting_brief: explore finished and the person is checking (and maybe editing) the brief before diverge. */
export type RunStatus = 'preparing' | 'running' | 'awaiting_brief' | 'awaiting_choice' | 'done' | 'failed' | 'cancelled';

/** Reasoning effort passed to the engine. A run without one uses each step's own value from prompts/*.md. */
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export const EFFORTS: Effort[] = ['low', 'medium', 'high', 'xhigh', 'max'];
export const EFFORT_LABEL: Record<Effort, string> = { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high', max: 'Max' };

export type Candidate = {
  id: string;
  title: string;
  /** What the person sees, one sentence. */
  surface: string;
  /** What it is like to have it, told to the person it is for: no file or component names. Runs before 2026-11 lack it. */
  use?: string;
  /** Why someone would choose this project over the alternative because of it. Runs before 2026-11 lack it. */
  payoff?: string;
  mechanism: string;
  leans_on: string[];
  delight_moment: string;
  /** Diverge wrote it until 2026-12-07; nothing read it, so it is gone from new runs. */
  why_it_fits?: string;
  risk: string;
  /**
   * Which independent diverge session produced it (1-based), when diverge ran more than once. 0 means it came from an
   * earlier run: a winner of an earlier run of this seed, or, when `setAside` is present, an idea set aside in an
   * earlier run of any seed.
   */
  sample?: number;
  /** For sample 0: the earlier run that chose it. */
  priorRun?: string;
  /**
   * Present on an idea an earlier run set aside, brought back because the project has changed since (findReturningIdeas
   * in runs.ts): the run that set it aside, that run's date (YYYY-MM-DD) and seed, the judge's reason then, and what
   * the judge said would have to exist for the reason to stop holding. Runs before 2026-11-10 never carry it.
   */
  setAside?: { runId: string; on: string; idea: string; reason: string; blocker?: string };
};

export type ScoreKey = 'native' | 'worth' | 'surface' | 'mechanism' | 'delight' | 'buildable' | 'depth' | 'seed' | 'character';
export const SCORE_KEYS: ScoreKey[] = ['native', 'worth', 'surface', 'mechanism', 'delight', 'buildable', 'depth'];
/** Scored only when the run holds ideas to the seed (`holdToSeed`): does it deliver the seed, does it keep the work's character. */
export const HOLD_SCORE_KEYS: ScoreKey[] = ['seed', 'character'];

export type Winner = Candidate & {
  /** Runs before 2026-11 have no `worth`. */
  scores: Partial<Record<ScoreKey, number>>;
  verdict: string;
  must_get_right: string;
  /** True when the judge found the same idea in more than one diverge session. */
  recurs?: boolean;
  /** Set only on a card built from a set-aside idea at the person's call; never written by the judge. */
  setAsideBecause?: string;
  /**
   * On a winner that came back from an earlier run's set-aside list (`setAside`): the judge's one sentence on what in
   * the brief or the earlier outcomes shows the old reason no longer holds. Absent on every other winner.
   */
  now_true?: string;
};

/** `summary` says what the idea was, in plain words; runs saved before 2026-11-07 lack it (the renderer falls back to the candidate's use). */
/**
 * `blocker` says what would have to exist in the project for the reason to stop holding; an empty string means the
 * reason is about the idea itself and never expires. Runs saved before 2026-11-10 lack the key.
 */
export type Rejected = { id: string; title: string; summary?: string; reason: string; blocker?: string };
/** With `holdToSeed`, the judge also lists what it held the ideas to: the seed's conditions and the work's pillars. */
export type Verdict = { winners: Winner[]; rejected: Rejected[]; seed_conditions?: string[]; pillars?: string[] };

/** The readable text of the cards in run.language. Display only: expand always works from the English verdict. */
export type CardText = Pick<Winner, 'id' | 'title' | 'surface' | 'use' | 'payoff' | 'mechanism' | 'delight_moment' | 'verdict' | 'must_get_right' | 'now_true'>;
export type VerdictText = { winners: CardText[]; rejected: Rejected[]; seed_conditions?: string[]; pillars?: string[] };

export type StepStats = {
  costUsd: number;
  durationMs: number;
  turns: number;
  inputTokens?: number;
  outputTokens?: number;
};

/** `kind` is where it came from; `pdfCount` is how many PDFs it holds (only the Claude engine can read them). */
export type ProjectInfo = { path: string; name: string; kind: 'local' | 'github'; source: string; pdfCount?: number };

/** A project as Home lists it: a folder, the note kept about it, and what its runs add up to (src/main/projects.ts). */
export type ProjectSummary = {
  path: string;
  name: string;
  /** What the person gave: the folder, or the GitHub address the folder was cloned from. */
  source: string;
  kind: 'local' | 'github';
  /** What the person keeps about the project; it goes with every idea started on it. */
  note: string;
  ideas: number;
  designed: number;
  /** When it was last opened or an idea was last started on it. */
  touchedAt: string;
  /** Its newest idea. */
  last?: { title: string; status: RunStatus; at: string };
};

export type RunRecord = {
  id: string;
  createdAt: string;
  updatedAt: string;
  idea: string;
  /** Optional note from the person: what the files will not say (who uses it, what feels good, what they dislike). */
  context?: string;
  backend: BackendId;
  model: string;
  /** Overrides the per-step effort for every step of this run (the CLI's --effort, older runs). */
  effort?: Effort;
  /** Per step, a model other than `model` (Settings, "Each step"); a step not named uses `model`. Runs before 2026-11-11 lack it. */
  stepModels?: Partial<Record<TunedStep, string>>;
  /** Per step, an effort other than the one its prompt file sets. Runs before 2026-11-11 lack it. */
  stepEfforts?: Partial<Record<TunedStep, Effort>>;
  /** Language of the final design; absent or English means no translate step. */
  language?: Language;
  /** Model for the translation steps (cheaper than the run's model); absent means the run's own model. */
  translationModel?: string;
  /**
   * Off by default. When on, diverge and judge also hold every idea to the seed's own conditions and to the work's
   * pillars (prompts/hold.md), and the judge scores `seed` and `character`; a low score on either cannot win.
   */
  holdToSeed?: boolean;
  /** True when explore ran with the page-by-page PDF reading pass; a PDF project's brief without it is never reused. */
  pdfsRead?: boolean;
  /** The PDFs were read with their page pictures (Settings, "Read PDF images as well"); absent means text only. */
  pdfImages?: boolean;
  project: ProjectInfo;
  status: RunStatus;
  step: StepId | null;
  error?: string;
  brief?: string;
  /** The brief in run.language, for display. Every step still reads the English brief. */
  briefTranslated?: string;
  /** True when the person changed the brief at the checkpoint. */
  briefEdited?: boolean;
  /**
   * True once the person passed the brief check with this reading (here, or in the run it was reused from). A checked
   * reading that is reused does not stop at the check again. Runs before 2026-11-11 lack it.
   */
  briefChecked?: boolean;
  /**
   * The project's state (`projectHead` format) when the reading was made. A reading reused across small changes keeps
   * its own, so the changes are always counted from the reading. Absent before 2026-11-11: `projectHead` stands in.
   */
  briefHead?: string;
  /** Files changed between the reading and this run, when it reused a reading across small changes (the focus pass looks at them). */
  briefChanges?: string[];
  /** The brief's seed section for this run's seed, written by the focus pass; every later step reads it after the brief. */
  seedFocus?: string;
  /** The seed section in run.language, for display. */
  seedFocusTranslated?: string;
  /** A run that only reads the project (Read again on a project's page): explore, the brief check, then done. */
  readingOnly?: boolean;
  candidates?: Candidate[];
  verdict?: Verdict;
  /** The cards translated into run.language, when that is not English. */
  verdictTranslated?: VerdictText;
  chosenId?: string;
  /** Always the English design; the handoff is written from it. */
  design?: string;
  /** The design in run.language, when that is not English. */
  designTranslated?: string;
  /**
   * When the first design was written, and the project's commit at that moment: what a later run measures "what came
   * of it" from (src/main/outcomes.ts). `projectHead` is the brief's commit, which a reconvened run inherits and an
   * extra design can be days behind. Runs before 2026-11-10 lack both; absent head for a project without git.
   */
  designedAt?: string;
  designedHead?: string;
  handoff?: string;
  /** A short remark the model wrote before the prompt's title ("I've checked the design…"): shown above it, never copied or saved with it. */
  handoffNote?: string;
  /** The other cards designed after the first, in the same run (Pipeline.designAnother). Runs before 2026-11-09 lack them. */
  moreDesigns?: MoreDesign[];
  /** The card being designed right now; only meaningful while status is `running` (a restart can leave it stale). */
  designingCardId?: string;
  /** Which handoff was written (src/main/handoffKind.ts); absent on runs from before it existed, which are `code`. */
  handoffKind?: HandoffKind;
  /** The brief's Kind label that chose it ("Gamebook"); absent when nothing matched or the person switched. */
  handoffLabel?: string;
  /** Per step, the sum of the attempts that finished (a retry, a repair pass and a handoff switch all add). */
  stats: Partial<Record<StepId, StepStats>>;
  /**
   * What attempts that did not finish spent: a step that hit its budget, ran out of turns, failed or was stopped.
   * Kept apart from `stats`, whose keys also say which steps are done. Runs before 2026-11-10 lack it.
   */
  unfinishedSpend?: StepStats;
  /** Files Save wrote into the project, by versions before 2026-11-18 (Save was replaced by Open documents). */
  savedPaths?: string[];
  /** The folder Open documents writes this run's files into, kept so it stays the same folder (runs.ts). */
  documentsDir?: string;
  reconvenedFrom?: string;
  /** The run whose brief this one reused instead of exploring again (same project, idea, note and commit). */
  briefFrom?: string;
  /** `git rev-parse HEAD` of the project when the brief was written; absent for a project without git. */
  projectHead?: string;
  /** Winners of earlier runs of this seed, judged alongside the new candidates so the pick has to beat or confirm them. */
  priorWinners?: Candidate[];
  /**
   * Ideas earlier runs on this folder set aside, under any seed, whose reason may have lapsed because the project has
   * changed since. They join the pool like priorWinners, and one wins only if the judge shows its old reason is now
   * false. Runs before 2026-11-10 lack it; absent when there are none.
   */
  returningIdeas?: Candidate[];
  /**
   * What came of the designs earlier runs made for this project, checked against its history when the run was created
   * (src/main/outcomes.ts). Runs before 2026-11-10 lack it; absent when nothing was designed here before.
   */
  earlierOutcomes?: DesignOutcome[];
  /** How many earlier designs past the newest ten were not checked ("and N older"); absent when none. */
  earlierOutcomesOlder?: number;
};

/**
 * What came of an earlier design, read from the project's history (src/main/outcomes.ts): built (a commit message
 * names it), likely (a strong overlap in focused commits), started (some of its files changed, maybe by other work),
 * untouched, or unknown (the history cannot say).
 */
export type OutcomeState = 'built' | 'likely' | 'started' | 'untouched' | 'unknown';
export const OUTCOME_LABEL: Record<OutcomeState, string> = {
  built: 'Built',
  likely: 'Probably built',
  started: 'Started',
  untouched: 'Not touched',
  unknown: "Can't tell",
};

export type DesignOutcome = {
  runId: string;
  /** The run's chosenId for its first design ('' if missing), the entry's cardId for an extra. */
  cardId: string;
  /** The English title (the design's `# ` line). */
  title: string;
  /** The title in the language that run was read in, when it had a translation. */
  shownTitle?: string;
  /** YYYY-MM-DD of the run that designed it; there is no per-design timestamp. */
  designedOn: string;
  state: OutcomeState;
  /** One English sentence with the counts behind the state. */
  evidence: string;
  /** The saved .design.md, when the design was saved into the project. */
  savedPath?: string;
  savedFileGone?: boolean;
};

export type RunSummary = Pick<RunRecord, 'id' | 'createdAt' | 'idea' | 'status' | 'project' | 'backend' | 'model' | 'readingOnly'> & {
  title?: string;
};

/**
 * The reading a project's page shows (projectReading() in runs.ts): the newest reading of the project, whether the
 * next idea starts from it, and what changed since it was made.
 */
export type ProjectReading = {
  /** The run that holds it: open it to read it, or to check it when it waits. */
  runId: string;
  readAt: string;
  backend: BackendId;
  model: string;
  /** The person passed the brief check with it (or corrected it there). */
  checked: boolean;
  /** Its run is waiting at the brief check. */
  waiting: boolean;
  /** The next idea starts from it instead of reading the project again. */
  reused: boolean;
  /** Why the next idea reads the project again, when it does. */
  why?: 'changed' | 'note' | 'seed' | 'older';
  /** For a reading made for one seed (the older kind): that seed. */
  seed?: string;
  /** Files changed since it was made, and how many files the project has; null when git cannot say. */
  changes: { files: string[]; total: number } | null;
};

export type RunEvent =
  | { type: 'started'; run: RunRecord }
  /**
   * `chosenId` is the run's chosen card, so the window learns it when the person picks one (absent before a pick).
   * `unfinishedSpend` travels the same way: it changes when a step fails or is stopped, which no other event reports.
   */
  | { type: 'status'; runId: string; status: RunStatus; step: StepId | null; chosenId?: string; unfinishedSpend?: StepStats }
  | { type: 'activity'; runId: string; step: StepId; kind: 'tool' | 'info' | 'error'; text: string }
  | { type: 'delta'; runId: string; step: StepId; text: string }
  | { type: 'live'; runId: string; step: StepId; text: string }
  | { type: 'step_done'; runId: string; step: StepId; stats: StepStats }
  | { type: 'brief'; runId: string; brief: string }
  | { type: 'focus'; runId: string; text: string }
  | { type: 'verdict'; runId: string; verdict: Verdict; candidates: Candidate[]; translated?: VerdictText }
  | { type: 'design'; runId: string; design: string }
  | { type: 'handoff'; runId: string; handoff: string; kind: HandoffKind; label?: string; note?: string }
  | { type: 'translation'; runId: string; language: Language; target: 'brief' | 'focus' | 'design'; text: string }
  | { type: 'more_designs'; runId: string; moreDesigns: MoreDesign[]; designing?: string }
  | { type: 'error'; runId: string; message: string };

export type ModelEntry = {
  id: string;
  label: string;
  group: 'current' | 'older' | 'other';
  note?: string;
};

export type EngineInfo = {
  backend: BackendId;
  label: string;
  command: string;
  installed: boolean;
  version: string;
  login?: string;
  error?: string;
  models: ModelEntry[];
  modelsSource: string;
  note: string;
  loginHint: string;
  checkedAt: string;
};

/** What the setup wizard can start in a terminal window for an engine. */
export type SetupAction = 'install' | 'login';
export const SETUP_ACTIONS: SetupAction[] = ['install', 'login'];

/** One engine as the setup wizard shows it (src/main/setup.ts). */
export type SetupDetailId = 'apiKey' | 'envKey' | 'claudeLogin' | 'signedIn' | 'signIn' | 'notInstalled' | 'freeReady' | 'needsNode' | 'npmReady';

export type SetupStatus = {
  backend: BackendId;
  /** The person's own copy of the CLI was found on this machine. */
  installed: boolean;
  version: string;
  /** Null when the CLI works without a sign-in (OpenCode's free models). */
  signedIn: boolean | null;
  /** A run can start on this engine now. */
  ready: boolean;
  /** One line on where things stand, in English (the CLI, the log). */
  detail: string;
  /** Which line that is, so the window can say it in the app's language (`setup.detail.*` in the catalogs). */
  detailId: SetupDetailId;
  /** What the person needs to have for this engine: a plan, a key, Node.js. */
  needs: string;
  /** The commands the Install and Sign in buttons run, shown before they run. */
  installCommand: string;
  loginCommand: string;
  /** Installing needs Node.js and it was not found. */
  needsNode: boolean;
};

export type SmokeResult = { ok: boolean; text: string; ms: number; error?: string };

/** A ready-made seed from prompts/starters.md, offered in the Start from menu under the seed box, by group, with a one-line hint. */
export type Starter = { label: string; text: string; group?: string; hint?: string };

export type SettingsView = {
  backend: BackendId;
  models: Record<BackendId, string>;
  /** Per engine, the model the translation steps use; '' means the run's own model. */
  translationModels: Record<BackendId, string>;
  /** Per engine, the suggested translation model (the cheapest reliable one), marked in the picker. */
  translationDefaults: Record<BackendId, string>;
  /** Per engine, the model each step uses when the person chose one: a model id, or MAIN_MODEL. Absent means recommended. */
  stepModels: Record<BackendId, Partial<Record<TunedStep, string>>>;
  /** The effort each step uses when the person chose one. Absent means recommended (the step's prompt file). */
  stepEfforts: Partial<Record<TunedStep, Effort>>;
  /** What "recommended" means for each step: the model per engine (absent: the main model) and the effort in its prompt file. */
  stepDefaults: { models: Record<BackendId, Partial<Record<TunedStep, string>>>; efforts: Record<TunedStep, Effort> };
  /** Read the PDFs' page pictures too, not only their text: costs many times more. */
  pdfImages: boolean;
  /** The limits the person set (limits.ts); a missing value means the default. */
  limits: Limits;
  /** The defaults, from the prompt files and limits.ts; null when a prompt file cannot be read. */
  limitDefaults: { budget: Record<LimitStep, number>; timeout: Record<LimitStep, number>; pdfMaxPages: number; pdfParallel: number } | null;
  /** What a model costs compared with Claude Opus 5.5, for the estimates in Settings; absent when unknown. */
  priceFactor: Record<string, number>;
  language: Language;
  /** The language of the app itself. */
  uiLanguage: UiLanguage;
  /** Pause after explore so the person can check and edit the brief. */
  reviewBrief: boolean;
  /** Hold every idea to the seed's conditions and the work's pillars (off by default). */
  holdToSeed: boolean;
  commands: Record<BackendId, string>;
  hasApiKey: boolean;
  /** ANTHROPIC_API_KEY is set in the environment the app started from; the engine uses it before the local login. */
  hasEnvKey: boolean;
  /** An OpenAI API key for Codex is saved. */
  hasCodexKey: boolean;
  /** The OpenCode providers that have an API key saved, by id. */
  opencodeKeys: string[];
  hasLocalLogin: boolean;
  /** First launch on this profile: the window opens the setup wizard. */
  needsSetup: boolean;
  /** The app's version, shown with the copyright line in Settings. */
  appVersion: string;
  lastProject?: string;
  lastIdea?: string;
  lastContext?: string;
};

export type SettingsPatch = {
  backend?: BackendId;
  models?: Partial<Record<BackendId, string>>;
  translationModels?: Partial<Record<BackendId, string>>;
  /** For the engine named, the model of each step named: a model id, MAIN_MODEL, or '' for the recommended one. */
  stepModels?: Partial<Record<BackendId, Partial<Record<TunedStep, string>>>>;
  /** The effort of each step named; null for the recommended one. */
  stepEfforts?: Partial<Record<TunedStep, Effort | null>>;
  pdfImages?: boolean;
  /** The whole set of limits; an empty object puts every one back to its default. */
  limits?: Limits;
  /** Back to the recommended model and effort for every step of this engine. */
  resetSteps?: BackendId;
  language?: Language;
  uiLanguage?: UiLanguage;
  reviewBrief?: boolean;
  holdToSeed?: boolean;
  commands?: Partial<Record<BackendId, string>>;
  apiKey?: string | null;
  /** The OpenAI API key for Codex; null or empty removes it. */
  codexKey?: string | null;
  /** One OpenCode provider's API key; a null or empty key removes it. */
  opencodeKey?: { provider: string; key: string | null };
  /** The setup wizard finished with an engine ready. */
  setupDone?: boolean;
  lastProject?: string;
  lastIdea?: string;
  lastContext?: string;
};
