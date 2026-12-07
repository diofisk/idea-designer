// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import path from 'node:path';
import { getBackend } from './backends';
import type { StepOutcome, StepRequest } from './backends/types';
import { cachedNotes, documentsBlock, documentsUnreadableBlock, fileHash, findPdfs, notesKey, pageRanges, pdfPageTexts, preparePdfs, saveNotes, textChunks, type PreparedPdf } from './documents';
import { PDF_MAX_PAGES, PDF_PARALLEL, withLimits, type LimitStep, type Limits } from './limits';
import { HANDOFF_FILE, handoffKindOf } from './handoffKind';
import { extractJson, jsonInstruction, repairPrompt, validateShape } from './json';
import { designSlug, outcomesBlock } from './outcomes';
import { git, returningBlock } from './runs';
import { loadHold, loadRubric, loadStep, render, type PromptSource, type StepConfig } from './prompts';
import { CANDIDATES_SCHEMA, cardsTranslationSchema, verdictSchema } from './schemas';
import { buildSnapshot, type Snapshot } from './snapshot';
import { addStats, NO_SPEND } from './stats';
import type { BackendId, Candidate, HandoffKind, RunEvent, RunRecord, RunStatus, StepId, StepStats, TunedStep, Verdict, VerdictText, Winner } from './types';
import { candidatesNamed, cardFor, chosenForExpand, CODING_AGENT, EFFORTS, isTunedStep, needsFocus, needsTranslation, promptLanguage, resumePoint, SEED_SECTION } from './types';

export type PipelineDeps = {
  /** The prompt files: built into the app, a folder for the CLI (prompts.ts). */
  prompts: PromptSource;
  /** Scratch folder for this run. */
  workDir: string;
  env: NodeJS.ProcessEnv;
  commands: Record<BackendId, string>;
  executablePath?: string;
  emit: (e: RunEvent) => void;
  log?: (line: string) => void;
  /** Where long PDFs are split into readable parts (outside the project). Defaults to a folder in workDir. */
  cacheDir?: string;
  /** Stop in awaiting_brief after explore until continueWithBrief() is called. */
  pauseAfterBrief?: boolean;
  /** What each step may spend and take, and how much of the PDFs is read (Settings, Limits; limits.ts). */
  limits?: Limits;
};

export class CancelledError extends Error {
  constructor() {
    super('Run cancelled.');
    this.name = 'CancelledError';
  }
}

const DEFAULT_SYSTEM =
  'You are the engine of Idea Designer, a tool that turns a seed idea into a design that fits one specific project. ' +
  'You read real code before you claim anything about it, you prefer concrete names over adjectives, and you never pad. ' +
  'When tools are available, use them to look at the actual files.';

function stripFences(s: string): string {
  const m = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/.exec(s.trim());
  return m ? m[1] : s;
}

/**
 * The Claude Code handoff starts with its `# ` title (prompts/handoff.md). A model sometimes writes a line first
 * ("I've checked the design against the code. Here is the prompt.", then `---`), and Copy prompt would carry it into
 * Claude Code. A short lead-in with no heading of its own is split off as a note for the person, shown above the
 * prompt; anything longer stays in the prompt, in case it is part of it.
 */
function splitPreamble(text: string): { prompt: string; note?: string } {
  const m = /^# \S/m.exec(text);
  if (!m || m.index === 0) return { prompt: text };
  const lead = text.slice(0, m.index);
  if (lead.length > 400 || /^#/m.test(lead)) return { prompt: text };
  const note = lead.replace(/^\s*-{3,}\s*$/gm, '').trim();
  return { prompt: text.slice(m.index), note: note || undefined };
}

type StepResult ={ text: string; messages: string[]; structured: unknown; stats: StepStats };



/** The reading pass stops after this many parts in a row fail. */
const READ_MAX_FAILURES_IN_A_ROW = 3;
/** Notes kept per part (10 pages), so one runaway session cannot flood explore's prompt. */
const READ_MAX_NOTE_CHARS = 20_000;

const TRANSLATION_STEPS = new Set<StepId>(['translate_brief', 'translate_cards', 'translate']);

/** A required heading from prompts/explore.md; a message without it is not the brief. */
const BRIEF_MARKER = '## Identity';

/**
 * The brief is the last message that looks like one. An agent can keep talking after writing it
 * (a hook refusing to let it stop, a closing remark), and that later text must not become the brief.
 */
function pickBrief(result: StepResult): string {
  if (result.text.includes(BRIEF_MARKER)) return result.text.trim();
  for (let i = result.messages.length - 1; i >= 0; i--) {
    if (result.messages[i].includes(BRIEF_MARKER)) return result.messages[i].trim();
  }
  return result.text.trim();
}

/**
 * One section a step was asked to write, from its heading on: the last message that has the heading, else the reply
 * under the heading it was asked for, so a reply that left the heading out still reads as that section.
 */
function pickSection(result: StepResult, heading: string): string {
  for (const text of [result.text, ...[...result.messages].reverse()]) {
    const i = text.indexOf(heading);
    if (i >= 0) return stripFences(text.slice(i).trim()).trim();
  }
  const body = stripFences(result.text.trim()).trim();
  return body ? `${heading}\n${body}` : '';
}

const SNAPSHOT_NOTE =
  'The engine running this step may not be able to read files or run commands itself. ' +
  'The repository snapshot below is what it has: the file tree, recent git history, and the most relevant files, most relevant first. ' +
  'Treat it as the result of having read the project. Where a file is truncated or missing, say so rather than guessing.';

export class Pipeline {
  private abort = new AbortController();
  private rubric = '';
  /** The prompts/hold.md blocks, loaded only when the run holds ideas to the seed. */
  private hold: { diverge: string; judge: string } | null = null;
  private snapshotCache: Snapshot | null = null;
  private pdfDirs: Promise<string[]> | null = null;
  /** Prompt-file warnings already shown in this pipeline, so each is said once. */
  private warned = new Set<string>();

  constructor(
    private deps: PipelineDeps,
    public run: RunRecord,
  ) {}

  cancel(): void {
    this.abort.abort();
  }

  get cancelled(): boolean {
    return this.abort.signal.aborted;
  }

  /**
   * Explore, diverge, judge. Ends in awaiting_choice, or in awaiting_brief when the brief checkpoint is on.
   * A run that already carries a brief or a verdict (a reconvene) skips the finished steps.
   */
  async start(): Promise<void> {
    try {
      this.rubric = await loadRubric(this.deps.prompts);

      if (!this.run.brief) {
        this.setStatus('running', 'explore');
        const explore = await this.runStep('explore', { ...this.vars(), documents_block: await this.documents('explore') });
        this.run.brief = pickBrief(explore);
        if (!this.run.brief) throw new Error('The explore step produced an empty brief.');
        this.run.briefHead = this.run.projectHead;
        this.deps.emit({ type: 'brief', runId: this.run.id, brief: this.run.brief });
      }
      // The reading serves every seed; this short pass writes the brief's section about this one.
      if (needsFocus(this.run)) {
        this.setStatus('running', 'focus');
        await this.focus();
      }
      // Also a reconvened run from before translation, or into another language.
      await this.translateDoc('brief');
      await this.translateFocus();

      // The check stops a run whose reading the person has not passed yet: a fresh one, a reused one nobody checked,
      // or one stopped before its check. A reading checked once is not checked again (2026-11-11). A run that only
      // reads the project always stops there: checking it is what it is for.
      if (this.run.readingOnly ? !this.run.briefChecked : this.deps.pauseAfterBrief && !this.run.briefChecked && !this.run.verdict) {
        this.setStatus('awaiting_brief', null);
        return;
      }
      if (this.run.readingOnly) {
        this.setStatus('done', null);
        return;
      }

      await this.converge();
    } catch (err) {
      this.fail(err);
    }
  }

  /**
   * Resume from the brief checkpoint with the person's edited brief, if they changed it.
   * `translated` is the display copy to keep alongside it (the translation plus their note); without it a changed brief loses its translation.
   */
  async continueWithBrief(brief?: string, translated?: string): Promise<void> {
    if (this.run.status !== 'awaiting_brief') throw new Error('This run is not waiting on its brief.');
    const edited = brief?.trim();
    if (edited && edited !== this.run.brief) {
      this.run.brief = edited;
      this.run.briefEdited = true;
      this.run.briefTranslated = translated?.trim() || undefined;
      this.deps.emit({ type: 'brief', runId: this.run.id, brief: edited });
      if (this.run.briefTranslated) {
        this.deps.emit({ type: 'translation', runId: this.run.id, language: this.run.language!, target: 'brief', text: this.run.briefTranslated });
      }
    }
    this.run.briefChecked = true;
    if (this.run.readingOnly) {
      this.setStatus('done', null);
      return;
    }
    try {
      await this.converge();
    } catch (err) {
      this.fail(err);
    }
  }

  /** Diverge and judge from the brief, translate the cards if needed, then wait for a choice. */
  private async converge(): Promise<void> {
    await this.ensureRubric();
    if (!this.run.verdict) {
      await this.loadHoldRules();
      if (!this.run.candidates?.length) {
        this.setStatus('running', 'diverge');
        this.run.candidates = await this.diverge();
      }

      this.setStatus('running', 'judge');
      const sampleCount = new Set(this.run.candidates.map((c) => c.sample ?? 1).filter((s) => s > 0)).size;
      // From the stored candidates, so a run resumed at judge still tests the ideas that came back.
      const returning = this.run.candidates.filter((c) => c.setAside);
      const judgeCfg = await loadStep(this.deps.prompts, 'judge');
      // A prompt folder given to the CLI (--prompts) may come from before this placeholder existed.
      if (returning.length && !judgeCfg.body.includes('{{returning_block}}')) {
        this.deps.emit({ type: 'activity', runId: this.run.id, step: 'judge', kind: 'info', text: 'Your edited judge prompt has no {{returning_block}}, so the judge cannot test why the returning ideas were set aside.' });
      }
      const judge = await this.runStep(
        'judge',
        {
          ...this.vars(),
          candidates: JSON.stringify(this.run.candidates, null, 2),
          sample_count: String(sampleCount),
          hold_block: this.hold?.judge ?? '',
          // Always passed, so the placeholder never renders literally.
          returning_block: returningBlock(returning),
        },
        verdictSchema(Boolean(this.hold), returning.length > 0),
        { cfg: judgeCfg },
      );
      const verdict = judge.structured as Verdict | undefined;
      if (!verdict || !Array.isArray(verdict.winners) || verdict.winners.length === 0) {
        throw new Error('The judge step returned no winners.');
      }
      // The judge writes only what it adds; the card's text is the candidate's (the first one a merged-twins id names).
      verdict.winners = verdict.winners.slice(0, 3).map((w) => {
        const base = candidatesNamed(this.run.candidates, w.id)[0];
        const merged = { ...(base ?? {}), ...w } as Winner;
        merged.leans_on = Array.isArray(merged.leans_on) ? merged.leans_on.map(String) : [];
        return merged;
      });
      // now_true belongs to an idea that came back (the merge above carries its `setAside` over from the candidate);
      // on a returning winner it stays even when empty, so the card can say the judge gave no evidence.
      for (const w of verdict.winners) if (!w.setAside) delete w.now_true;
      verdict.rejected = Array.isArray(verdict.rejected) ? verdict.rejected : [];
      const list = (v: unknown) => (Array.isArray(v) ? v.map(String).filter((s) => s.trim()) : []);
      if (this.hold) {
        verdict.seed_conditions = list(verdict.seed_conditions);
        verdict.pillars = list(verdict.pillars);
      } else {
        delete verdict.seed_conditions;
        delete verdict.pillars;
      }
      this.run.verdict = verdict;
    }

    await this.translateCards();
    this.deps.emit({
      type: 'verdict',
      runId: this.run.id,
      verdict: this.run.verdict,
      candidates: this.run.candidates ?? [],
      translated: this.run.verdictTranslated,
    });
    this.setStatus('awaiting_choice', null);
  }

  /**
   * One run of diverge is a sample of a large idea space, which is why the same seed gives different cards each time.
   * `samples` in prompts/diverge.md runs it that many times in parallel, blind to each other; the union goes to the judge,
   * which treats an idea that came up in more than one session as robust. Only the first session streams to the live view.
   */
  private async diverge(): Promise<Candidate[]> {
    const cfg = await loadStep(this.deps.prompts, 'diverge');
    // A prompt folder given to the CLI (--prompts) may come from before this placeholder existed.
    if (this.run.earlierOutcomes?.length && !cfg.body.includes('{{outcomes_block}}')) {
      this.deps.emit({ type: 'activity', runId: this.run.id, step: 'diverge', kind: 'info', text: 'Your edited diverge prompt has no {{outcomes_block}}, so diverge cannot see what came of earlier designs.' });
    }
    const vars = { ...this.vars(), candidate_count: String(cfg.candidates), hold_block: this.hold?.diverge ?? '' };
    const samples = Math.max(1, cfg.samples);
    if (samples > 1) this.deps.emit({ type: 'activity', runId: this.run.id, step: 'diverge', kind: 'info', text: `Running ${samples} independent diverge sessions; ideas that recur across them are a sign of robustness.` });
    const settled = await Promise.allSettled(
      Array.from({ length: samples }, (_, i) =>
        this.runStep('diverge', vars, CANDIDATES_SCHEMA, { cfg, suffix: samples > 1 ? `-${i + 1}` : '', quiet: i > 0 }),
      ),
    );
    const cancelled = settled.find((r) => r.status === 'rejected' && (r.reason instanceof CancelledError || this.cancelled));
    if (cancelled || this.cancelled) throw new CancelledError();

    const out: Candidate[] = [];
    let failures = 0;
    settled.forEach((r, i) => {
      if (r.status === 'rejected') {
        failures++;
        const message = r.reason instanceof Error ? r.reason.message : String(r.reason);
        if (samples > 1) this.deps.emit({ type: 'activity', runId: this.run.id, step: 'diverge', kind: 'error', text: `Diverge session ${i + 1} failed (${message}). Judging the other session's ideas.` });
        return;
      }
      const raw = (r.value.structured as { candidates?: Candidate[] } | undefined)?.candidates;
      if (!Array.isArray(raw)) return;
      for (const c of raw) out.push({ ...c, sample: i + 1, leans_on: Array.isArray(c.leans_on) ? c.leans_on.map(String) : [] });
    });
    if (failures === samples) {
      const first = settled.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
      throw first?.reason instanceof Error ? first.reason : new Error('The diverge step failed.');
    }
    if (out.length === 0) throw new Error('The diverge step returned no candidates.');
    // Earlier runs' winners join the pool as sample 0, so the judge has to beat them or confirm them.
    const priors = (this.run.priorWinners ?? []).map((p) => ({ ...p, sample: 0 }));
    if (priors.length) this.deps.emit({ type: 'activity', runId: this.run.id, step: 'diverge', kind: 'info', text: `Adding ${priors.length} winner${priors.length === 1 ? '' : 's'} from earlier runs of this seed to the pool.` });
    // Ideas set aside in earlier runs whose reason may have lapsed join the same way. Like the priors, they are added
    // only after the diverge sessions finish, so diverge stays blind to them.
    const returning = (this.run.returningIdeas ?? []).map((c) => ({ ...c, sample: 0 }));
    if (returning.length) {
      this.deps.emit({
        type: 'activity',
        runId: this.run.id,
        step: 'diverge',
        kind: 'info',
        text: `Bringing back ${returning.length} ${returning.length === 1 ? 'idea' : 'ideas'} set aside in earlier runs; the project has changed since.`,
      });
    }
    return [...out, ...priors, ...returning].map((c, i) => ({ ...c, id: `c${i + 1}` }));
  }

  /**
   * With "Hold ideas to the seed" on, the extra rules for diverge and judge from prompts/hold.md. A missing or
   * unreadable file is reported and the run goes on judging by the rubric alone.
   */
  private async loadHoldRules(): Promise<void> {
    if (!this.run.holdToSeed || this.hold) return;
    try {
      const rules = await loadHold(this.deps.prompts);
      if (!rules.diverge || !rules.judge) throw new Error('it needs a "## Diverge" and a "## Judge" section');
      this.hold = rules;
      this.deps.emit({ type: 'activity', runId: this.run.id, step: 'diverge', kind: 'info', text: "Holding ideas to the seed's conditions and the project's character." });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.deps.emit({ type: 'activity', runId: this.run.id, step: 'diverge', kind: 'error', text: `Could not use prompts/hold.md (${message}); judging by the rubric alone.` });
    }
  }

  /** Expand the chosen direction, write the handoff, then translate the design if the run asks for another language. */
  async choose(id: string): Promise<void> {
    const winner = cardFor(this.run, id);
    if (!winner) throw new Error(`Unknown candidate ${id}.`);
    this.run.chosenId = id;
    this.run.design = undefined;
    this.run.designTranslated = undefined;
    this.run.designedAt = undefined;
    this.run.designedHead = undefined;
    this.run.handoff = undefined;
    this.run.handoffNote = undefined;
    await this.finishDesign(winner);
  }

  /** Expand, handoff and the design's translation, each only if the run does not have it yet (Resume skips what is done). */
  private async finishDesign(winner: Winner): Promise<void> {
    try {
      await this.ensureRubric();
      if (!this.run.design) {
        this.setStatus('running', 'expand');
        const expand = await this.runStep('expand', {
          ...this.vars(),
          documents_block: await this.documents('expand'),
          chosen: JSON.stringify(chosenForExpand(winner), null, 2),
          title: winner.title,
          // render() leaves unknown placeholders in place, so every block is always passed; the first design has no earlier ones.
          earlier_designs_block: '',
          set_aside_block: this.setAsideBlock(winner),
          held_block: this.heldBlock(),
        });
        this.run.design = stripFences(expand.text.trim());
        if (!this.run.design) throw new Error('The expand step produced an empty design.');
        this.run.designedAt = new Date().toISOString();
        this.run.designedHead = await this.headCommit();
        this.deps.emit({ type: 'design', runId: this.run.id, design: this.run.design });
      }

      if (!this.run.handoff) {
        this.setStatus('running', 'handoff');
        await this.writeHandoff(winner);
      }

      await this.translateDoc('design');
      this.setStatus('done', null);
    } catch (err) {
      this.fail(err);
    }
  }

  /** The project's commit right now, for a design just written; undefined without git and for a GitHub clone. */
  private async headCommit(): Promise<string | undefined> {
    if (this.run.project.kind === 'github') return undefined;
    const sha = (await git(this.run.project.path, ['rev-parse', 'HEAD']))?.trim();
    return sha && /^[0-9a-f]{40}$/.test(sha) ? sha : undefined;
  }

  /**
   * The rubric is loaded in start(). A pipeline revived from history (a run waiting at the brief or the cards, or one
   * being resumed) skips start(), and would otherwise design against an empty rubric without any error.
   */
  private async ensureRubric(): Promise<void> {
    if (!this.rubric) this.rubric = await loadRubric(this.deps.prompts);
  }

  /**
   * Continues a stopped, failed or interrupted run from the first step whose result it lacks (`resumePoint` in
   * types.ts); nothing already done runs or is paid for again. A run stopped before the person checked its brief goes
   * back to the brief check when that setting is on (start() decides).
   */
  async resume(): Promise<void> {
    this.run.error = undefined;
    const point = resumePoint(this.run);
    this.deps.log?.(`run ${this.run.id} resuming at ${point}`);
    const winner = this.run.chosenId ? cardFor(this.run, this.run.chosenId) : undefined;
    if (winner && point !== 'cards') return this.finishDesign(winner);
    // start() skips every step whose result the run already has, so it runs only what is missing.
    return this.start();
  }

  /**
   * The focus pass: a short read-only session that looks at the project through this run's seed and writes the
   * brief's "Relevant to the seed" section, which explore wrote itself before readings served every seed. It fails the
   * run like any step, since diverge and judge (which have no tools) would otherwise know nothing about the seed.
   */
  private async focus(): Promise<void> {
    const out = await this.runStep('focus', { ...this.vars(), brief: this.run.brief ?? '', changes_block: this.changesBlock() });
    const text = pickSection(out, SEED_SECTION);
    if (!text) throw new Error('The focus step wrote nothing about the seed.');
    this.run.seedFocus = text;
    this.deps.emit({ type: 'focus', runId: this.run.id, text });
  }

  /** For the focus pass, when the reading is reused across small changes: which files changed since it was made. */
  private changesBlock(): string {
    const files = this.run.briefChanges ?? [];
    if (!files.length) return '';
    return [
      '',
      `These files changed since the project was read: ${files.map((f) => `\`${f}\``).join(', ')}.`,
      'Open the ones that matter to the seed. Where they make the brief wrong about something the seed touches, say so in your section.',
      '',
    ].join('\n');
  }

  /** The seed section in the run's language, for display beside the translated brief. Display only; a failure is said and shown in English. */
  private async translateFocus(): Promise<void> {
    const language = this.run.language;
    if (!needsTranslation(language) || !this.run.seedFocus || this.run.seedFocusTranslated) return;
    this.setStatus('running', 'translate_brief');
    try {
      const text = await this.translateMarkdown('translate_brief', this.run.seedFocus, { suffix: '-focus' });
      this.run.seedFocusTranslated = text;
      this.deps.emit({ type: 'translation', runId: this.run.id, language, target: 'focus', text });
    } catch (err) {
      if (err instanceof CancelledError || this.cancelled) throw err;
      const message = err instanceof Error ? err.message : String(err);
      this.deps.log?.(`run ${this.run.id} seed section translation failed: ${message}`);
      this.deps.emit({ type: 'activity', runId: this.run.id, step: 'translate_brief', kind: 'error', text: `Translation failed (${message}). Showing the English section about the seed.` });
    }
  }

  /**
   * Writes the handoff the design's kind of work calls for (src/main/handoffKind.ts): a Claude Code prompt, a playtest
   * packet, a revision brief, an action plan or a study protocol. `kind` overrides the match, when the person switches
   * from the Done view. Only the Claude Code prompt has its lead-in split off; the others open with a sentence on purpose.
   */
  private async writeHandoff(winner: Winner, kind?: HandoffKind): Promise<void> {
    const h = await this.composeHandoff(winner, this.run.design ?? '', kind);
    this.run.handoff = h.text;
    this.run.handoffNote = h.note;
    // Files saved for an earlier handoff named its kind; the next Save writes this one.
    this.run.savedPaths = undefined;
    this.run.handoffKind = h.kind;
    this.run.handoffLabel = h.label;
    this.deps.emit({ type: 'handoff', runId: this.run.id, handoff: h.text, kind: h.kind, label: h.label, note: h.note });
  }

  /** Runs the handoff step for one design and returns it, without touching the run (extra designs keep their own). */
  private async composeHandoff(
    winner: Winner,
    design: string,
    kind?: HandoffKind,
    opts: { suffix?: string } = {},
  ): Promise<{ text: string; note?: string; kind: HandoffKind; label?: string }> {
    const matched = handoffKindOf(this.run.brief);
    const chosen = kind ?? matched.kind;
    const cfg = await loadStep(this.deps.prompts, 'handoff', HANDOFF_FILE[chosen]);
    const out = await this.runStep(
      'handoff',
      {
        ...this.vars(),
        design,
        title: winner.title,
        must_get_right: winner.must_get_right ?? '',
        delight_moment: winner.delight_moment ?? '',
        // The slug the person can put in a commit message (`Design: <slug>`) so a later run reads this design as built.
        design_slug: designSlug(design, winner.title),
      },
      undefined,
      { cfg, ...opts },
    );
    const { prompt: text, note } = chosen === 'code' ? splitPreamble(stripFences(out.text.trim())) : { prompt: stripFences(out.text.trim()), note: undefined };
    if (!text) throw new Error('The handoff step produced nothing.');
    return { text, note, kind: chosen, label: chosen === matched.kind ? matched.label : undefined };
  }

  /**
   * Designs another of the run's three cards after the first design is done, in the same run and from the same brief.
   * It writes only into `run.moreDesigns` and never emits `design`, `handoff` or `translation` (the renderer would put
   * those into the first design's fields). It runs only what the card's entry lacks, so "Finish this design" skips what
   * exists. A failure or a Stop keeps every finished design and reports through an activity line, never `fail()`.
   */
  async designAnother(cardId: string): Promise<void> {
    const winner = cardFor(this.run, cardId);
    if (!winner) throw new Error(`Unknown card ${cardId}.`);
    if (cardId === this.run.chosenId) throw new Error('That card is already designed above.');
    if (this.run.status !== 'done' || !this.run.design || !this.run.handoff) throw new Error('Finish the first design before designing another card.');
    const list = (this.run.moreDesigns ??= []);
    let entry = list.find((d) => d.cardId === cardId);
    if (!entry) list.push((entry = { cardId }));
    const emitMore = () => this.deps.emit({ type: 'more_designs', runId: this.run.id, moreDesigns: this.run.moreDesigns ?? [], designing: this.run.designingCardId });
    this.run.designingCardId = cardId;
    emitMore();
    const extra = { suffix: `-${cardId}` };
    try {
      await this.ensureRubric();
      if (!entry.design) {
        this.setStatus('running', 'expand');
        const expand = await this.runStep(
          'expand',
          {
            ...this.vars(),
            documents_block: await this.documents('expand'),
            chosen: JSON.stringify(chosenForExpand(winner), null, 2),
            title: winner.title,
            earlier_designs_block: this.earlierDesignsBlock(cardId),
            set_aside_block: this.setAsideBlock(winner),
            held_block: this.heldBlock(),
          },
          undefined,
          extra,
        );
        const design = stripFences(expand.text.trim());
        if (!design) throw new Error('The expand step produced an empty design.');
        entry.design = design;
        entry.designedAt = new Date().toISOString();
        entry.designedHead = await this.headCommit();
        emitMore();
      }
      if (!entry.handoff) {
        this.setStatus('running', 'handoff');
        const h = await this.composeHandoff(winner, entry.design, this.run.handoffKind ?? handoffKindOf(this.run.brief).kind, extra);
        entry.handoff = h.text;
        entry.handoffNote = h.note;
        entry.handoffKind = h.kind;
        entry.handoffLabel = h.label;
        entry.savedPaths = undefined;
        emitMore();
      }
      if (needsTranslation(this.run.language) && !entry.designTranslated) {
        this.setStatus('running', 'translate');
        try {
          entry.designTranslated = await this.translateMarkdown('translate', entry.design, extra);
        } catch (err) {
          if (err instanceof CancelledError || this.cancelled) throw err;
          const message = err instanceof Error ? err.message : String(err);
          this.deps.log?.(`run ${this.run.id} extra design translation failed: ${message}`);
          this.deps.emit({ type: 'activity', runId: this.run.id, step: 'translate', kind: 'error', text: `Translation failed (${message}). Showing the English design.` });
        }
        emitMore();
      }
    } catch (err) {
      const stopped = err instanceof CancelledError || this.cancelled;
      const message = err instanceof Error ? err.message : String(err);
      this.deps.log?.(`run ${this.run.id} design of card ${cardId} ${stopped ? 'stopped' : `failed: ${message}`}`);
      this.deps.emit({
        type: 'activity',
        runId: this.run.id,
        step: this.run.step ?? 'expand',
        kind: stopped ? 'info' : 'error',
        text: stopped
          ? 'Stopped designing the other card. The first design and its handoff are untouched; Finish this design picks up where it stopped.'
          : `Designing the other card failed (${message}). The first design and its handoff are untouched; Finish this design tries again.`,
      });
    }
    this.run.designingCardId = undefined;
    emitMore();
    this.setStatus('done', null);
  }

  /**
   * For a set-aside idea the person chose to design anyway: the judge's reason, which the design must answer openly
   * in Risks instead of quietly reproducing the idea that was turned down. Empty for the judge's own cards.
   */
  private setAsideBlock(card: Winner): string {
    if (!card.setAsideBecause) return '';
    return [
      '',
      '<set_aside>',
      `The judge set this idea aside, with this reason: "${card.setAsideBecause}"`,
      'The person chose to design it anyway. That choice stands: do not argue with it or steer back to the other cards.',
      'The section "## Risks and how to dodge them" opens with that objection quoted in bold, and answers it concretely: what in this design deals with it, or what was changed so it no longer applies.',
      '</set_aside>',
      '',
    ].join('\n');
  }

  /**
   * On a run that held ideas to the seed: the seed's conditions and the work's pillars the judge checked the cards
   * against, so the design keeps them too. Empty otherwise.
   */
  private heldBlock(): string {
    const conditions = this.run.verdict?.seed_conditions ?? [];
    const pillars = this.run.verdict?.pillars ?? [];
    if (!conditions.length && !pillars.length) return '';
    const list = (items: string[]) => items.map((x) => `- ${x}`).join('\n');
    return [
      '',
      '<held_to>',
      'The cards were held to these, and the design keeps every one of them.',
      ...(conditions.length ? ['What the seed asks for:', list(conditions)] : []),
      ...(pillars.length ? ["The work's pillars:", list(pillars)] : []),
      '</held_to>',
      '',
    ].join('\n');
  }

  /**
   * For an extra design: the designs this run already has (the first, then other extras), in English, so the new one
   * can say how it relates to them and which to build first. Empty when there are none.
   */
  private earlierDesignsBlock(cardId: string): string {
    const designs = [this.run.design, ...(this.run.moreDesigns ?? []).filter((d) => d.cardId !== cardId).map((d) => d.design)].filter(
      (d): d is string => Boolean(d?.trim()),
    );
    if (!designs.length) return '';
    const title = (d: string) => (/^#\s+(.+)$/m.exec(d)?.[1].trim() ?? 'Untitled').replace(/"/g, '&quot;');
    return [
      '',
      '<earlier_designs>',
      ...designs.map((d) => `<earlier_design title="${title(d)}">\n${d.trim()}\n</earlier_design>`),
      '</earlier_designs>',
      'Directly under the title, write one line saying whether this design builds on, competes with, or stands apart from each earlier design, and which to build first. Where they touch the same files or sections, say so in the Build plan.',
      '',
    ].join('\n');
  }

  /**
   * Rewrites the handoff of a finished run as another kind. A failure keeps the old handoff and reports it as an
   * activity, so a finished design is never lost to a retry.
   */
  async rehandoff(kind: HandoffKind): Promise<void> {
    const winner = this.run.chosenId ? cardFor(this.run, this.run.chosenId) : undefined;
    if (this.run.status !== 'done' || !this.run.design || !winner) throw new Error('Only a finished design can get a different handoff.');
    this.setStatus('running', 'handoff');
    try {
      await this.writeHandoff(winner, kind);
      this.setStatus('done', null);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.deps.log?.(`run ${this.run.id} rehandoff failed: ${message}`);
      if (!(err instanceof CancelledError || this.cancelled)) {
        this.deps.emit({ type: 'activity', runId: this.run.id, step: 'handoff', kind: 'error', text: `The new handoff failed (${message}). Keeping the previous one.` });
      }
      this.setStatus('done', null);
    }
  }

  /**
   * The person reads the cards to choose, so they get them in their language too.
   * Display only: expand still works from the English verdict. A failure leaves the English cards.
   */
  private async translateCards(): Promise<void> {
    const language = this.run.language;
    const v = this.run.verdict;
    if (!needsTranslation(language) || !v || this.run.verdictTranslated) return;
    this.setStatus('running', 'translate_cards');
    try {
      const source: VerdictText = {
        winners: v.winners.map((w) => ({
          id: w.id,
          title: w.title,
          surface: w.surface,
          use: w.use ?? '',
          payoff: w.payoff ?? '',
          mechanism: w.mechanism,
          delight_moment: w.delight_moment,
          verdict: w.verdict,
          must_get_right: w.must_get_right,
          now_true: w.now_true ?? '',
        })),
        rejected: v.rejected.map((r) => ({ id: r.id, title: r.title, summary: r.summary ?? '', reason: r.reason })),
      };
      const held = Boolean(v.seed_conditions?.length || v.pillars?.length);
      if (held) Object.assign(source, { seed_conditions: v.seed_conditions ?? [], pillars: v.pillars ?? [] });
      const out = await this.runStep('translate_cards', { ...this.vars(), language: promptLanguage(language), cards: JSON.stringify(source, null, 2) }, cardsTranslationSchema(held));
      const t = out.structured as VerdictText | undefined;
      if (!t || !Array.isArray(t.winners) || t.winners.length === 0) throw new Error('no cards came back');
      this.run.verdictTranslated = { winners: t.winners, rejected: Array.isArray(t.rejected) ? t.rejected : [] };
      if (held) Object.assign(this.run.verdictTranslated, { seed_conditions: t.seed_conditions ?? [], pillars: t.pillars ?? [] });
    } catch (err) {
      if (err instanceof CancelledError || this.cancelled) throw err;
      const message = err instanceof Error ? err.message : String(err);
      this.deps.log?.(`run ${this.run.id} card translation failed: ${message}`);
      this.deps.emit({ type: 'activity', runId: this.run.id, step: 'translate_cards', kind: 'error', text: `Card translation failed (${message}). Showing the English cards.` });
    }
  }

  /**
   * The display translator for markdown screens: the brief at the checkpoint and the finished design.
   * Display only: every step reads the English text. A failure shows the English text and never fails the run.
   */
  private async translateDoc(target: 'brief' | 'design'): Promise<void> {
    const language = this.run.language;
    const source = target === 'brief' ? this.run.brief : this.run.design;
    const done = target === 'brief' ? this.run.briefTranslated : this.run.designTranslated;
    if (!needsTranslation(language) || !source || done) return;
    const stepId: StepId = target === 'brief' ? 'translate_brief' : 'translate';
    this.setStatus('running', stepId);
    try {
      const text = await this.translateMarkdown(stepId, source);
      if (target === 'brief') this.run.briefTranslated = text;
      else this.run.designTranslated = text;
      this.deps.emit({ type: 'translation', runId: this.run.id, language, target, text });
    } catch (err) {
      if (err instanceof CancelledError || this.cancelled) throw err;
      const message = err instanceof Error ? err.message : String(err);
      this.deps.log?.(`run ${this.run.id} ${target} translation failed: ${message}`);
      this.deps.emit({ type: 'activity', runId: this.run.id, step: stepId, kind: 'error', text: `Translation failed (${message}). Showing the English ${target}.` });
    }
  }

  /** Translates one markdown document into the run's language and returns it; sets no status and emits nothing. */
  private async translateMarkdown(stepId: StepId, text: string, opts: { suffix?: string } = {}): Promise<string> {
    // One prompt file serves every markdown screen.
    const cfg = { ...(await loadStep(this.deps.prompts, 'translate')), id: stepId };
    const out = await this.runStep(stepId, { ...this.vars(), language: promptLanguage(this.run.language ?? 'English'), document: text }, undefined, { cfg, ...opts });
    const translated = stripFences(out.text.trim());
    if (!translated) throw new Error('the reply was empty');
    return translated;
  }

  private get cacheDir(): string {
    return this.deps.cacheDir ?? path.join(this.deps.workDir, 'pdf-cache');
  }

  /**
   * The folders outside the project a read-only step may read: the cache folders that hold this project's own PDF
   * parts. Never the whole cache, which holds the pages of every project the app has read. Worked out once per
   * pipeline (preparePdfs is quick once the parts exist) and before any step asks, because the read-only hook refuses
   * every path outside these folders: the reading pass, a Resume at the handoff, a handoff switch and "Finish this
   * design" all open parts without going through documents() first.
   */
  private pdfPartDirs(): Promise<string[]> {
    if (this.run.backend !== 'claude') return Promise.resolve([]);
    this.pdfDirs ??= preparePdfs(this.run.project.path, this.cacheDir)
      .then((docs) => {
        const cache = path.resolve(this.cacheDir).toLowerCase() + path.sep;
        const dirs = docs.flatMap((d) => d.parts.map((p) => path.dirname(path.resolve(p.file))));
        return [...new Set(dirs)].filter((d) => (d.toLowerCase() + path.sep).startsWith(cache));
      })
      .catch(() => []);
    return this.pdfDirs;
  }

  /**
   * The {{documents_block}} for explore. With Claude, long PDFs are split into parts the Read tool can show whole
   * (text and pictures); other engines cannot read PDFs, so explore is told which ones it has to do without.
   */
  private async documents(step: 'explore' | 'expand'): Promise<string> {
    const emit = (text: string, kind: 'info' | 'error' = 'info') => this.deps.emit({ type: 'activity', runId: this.run.id, step, kind, text });
    try {
      if (this.run.backend !== 'claude') {
        const rels = await findPdfs(this.run.project.path);
        if (rels.length) emit(`${rels.length} PDF file(s) skipped: only Claude Code can read PDFs`, 'error');
        return step === 'explore' ? documentsUnreadableBlock(rels) : '';
      }
      const docs = await preparePdfs(this.run.project.path, this.cacheDir, (d) => {
        if (d.note) emit(`${d.rel} ${d.note}`, 'error');
        else if (d.parts.length > 1) emit(`${d.rel}: ${d.pages} pages, split into ${d.parts.length} parts`);
      });
      if (step !== 'explore') return documentsBlock(docs, false);
      const notes = await this.readPdfs(docs);
      // The reading pass covered everything that can be read, even when that is nothing (every PDF protected or
      // broken): without this mark the brief of such a project could never be reused.
      if (docs.length) this.run.pdfsRead = true;
      return documentsBlock(docs, true, notes);
    } catch (err) {
      if (err instanceof CancelledError || this.cancelled) throw err instanceof CancelledError ? err : new CancelledError();
      this.deps.log?.(`run ${this.run.id} PDF preparation failed: ${err instanceof Error ? err.message : String(err)}`);
      return '';
    }
  }

  /**
   * The reading pass: the app, not the explore agent, reads every page of every PDF, and explore gets the notes in its
   * prompt, so nothing depends on the agent choosing to open a part. Two ways (Settings, "Read PDF images as well"):
   * - a light read, the default: the app pulls each PDF's text out on this computer (documents.ts) and short sessions
   *   with no tools take notes on it, about 40 pages each; pages without text are listed, not sent;
   * - a heavy read: each part of at most 10 pages is opened with the Read tool, text and page pictures.
   * Both run on the "Reading the PDFs" model of Settings (Haiku by default), cap the pages read (Limits), and keep
   * every note they paid for: the same pages read the same way are never paid for twice. A part that fails is marked
   * in the notes, never fatal.
   */
  private async readPdfs(docs: PreparedPdf[]): Promise<string> {
    if (!docs.some((d) => d.parts.length)) return '';
    const images = Boolean(this.run.pdfImages);
    const maxPages = this.deps.limits?.pdfMaxPages ?? PDF_MAX_PAGES;
    const parallel = this.deps.limits?.pdfParallel ?? PDF_PARALLEL;
    const cfg = { ...(await loadStep(this.deps.prompts, 'explore', images ? 'read_pdf' : 'read_pdf_text')), fixedEffort: true };
    const model = this.run.stepModels?.read || this.run.model;
    const effort = this.run.stepEfforts?.read ?? cfg.effort;
    const emit = (text: string, kind: 'info' | 'error' = 'info') => this.deps.emit({ type: 'activity', runId: this.run.id, step: 'explore', kind, text });

    type Job = { d: PreparedPdf; from: number; to: number; pages: number; vars: Record<string, string>; content: () => Promise<string>; fallback: string };
    const jobs: Job[] = [];
    const empty = new Map<PreparedPdf, number[]>();
    const unreadable = new Set<PreparedPdf>();
    const partsFor = (d: PreparedPdf, from: number, to: number) => d.parts.filter((p) => p.to >= from && p.from <= to).map((p) => p.file);
    for (const d of docs) {
      if (!d.parts.length) continue;
      if (images) {
        for (const p of d.parts) {
          jobs.push({ d, from: p.from, to: p.to, pages: p.to - p.from + 1, vars: { part_file: p.file }, content: () => fileHash(p.file), fallback: p.file });
        }
        continue;
      }
      const texts = await pdfPageTexts(path.join(this.run.project.path, d.rel), this.cacheDir);
      if (!texts) {
        unreadable.add(d);
        emit(`${d.rel}: its text could not be pulled out. Turn on "Read PDF images as well" in Settings to read its pages as pictures.`, 'error');
        continue;
      }
      const { chunks, empty: none } = textChunks(texts);
      if (none.length) empty.set(d, none);
      if (none.length > texts.length * 0.8) emit(`${d.rel} has almost no text (${none.length} of ${texts.length} pages): it is probably a scan. Only "Read PDF images as well" in Settings can read it.`, 'error');
      for (const c of chunks) {
        jobs.push({ d, from: c.from, to: c.to, pages: c.pages, vars: { pages_text: c.text }, content: async () => c.text, fallback: partsFor(d, c.from, c.to).join(', ') });
      }
    }
    if (!jobs.length && !empty.size && !unreadable.size) return '';

    // The page cap, over the project: the first pages of each PDF in order, as many as it allows.
    const allPages = jobs.reduce((n, j) => n + j.pages, 0);
    let count = jobs.length;
    let total = 0;
    for (let i = 0; i < jobs.length; i++) {
      if (total + jobs[i].pages > maxPages) {
        count = i;
        break;
      }
      total += jobs[i].pages;
    }
    if (count < jobs.length) {
      emit(`The PDFs have ${allPages} pages to read; reading the first ${total} (the limit is ${maxPages}, in Settings, Limits). Explore can open the rest itself.`, 'error');
    }
    if (count) emit(`${images ? 'Reading' : 'Reading the text of'} ${count < jobs.length ? `${total} pages` : `all ${total} pages`} of ${docs.length === 1 ? docs[0].rel : `${docs.length} PDFs`}, before exploring${images ? ', with their pictures' : ''}`);

    const notes: string[] = new Array(count).fill('');
    let next = 0;
    let reused = 0;
    let failuresInARow = 0;
    let stopped = false;
    const worker = async (): Promise<void> => {
      while (next < count && !stopped) {
        const i = next++;
        const j = jobs[i];
        const label = `${j.d.rel}, pages ${j.from}-${j.to}`;
        try {
          const key = notesKey({ mode: images ? 'images' : 'text', model, effort, content: await j.content() });
          const saved = await cachedNotes(this.cacheDir, key);
          if (saved) {
            notes[i] = saved;
            reused++;
            continue;
          }
          emit(`Reading ${label}`);
          const vars = { ...this.vars(), pdf_name: j.d.rel, pdf_pages: String(j.d.pages), from: String(j.from), to: String(j.to), part_file: '', pages_text: '', ...j.vars };
          const r = await this.runStep('explore', vars, undefined, { cfg, suffix: `-read-${i + 1}`, quiet: true, tuned: 'read' });
          let text = r.text.trim();
          if (!text) text = `(No notes came back for ${label}.)`;
          else await saveNotes(this.cacheDir, key, text).catch(() => {});
          if (text.length > READ_MAX_NOTE_CHARS) text = `${text.slice(0, READ_MAX_NOTE_CHARS)}\n(Notes cut here; open ${j.fallback} for the rest.)`;
          notes[i] = text;
          failuresInARow = 0;
        } catch (err) {
          if (err instanceof CancelledError || this.cancelled) throw err;
          const message = err instanceof Error ? err.message : String(err);
          emit(`Could not read ${label} (${message})`, 'error');
          notes[i] = `(Pages ${j.from}-${j.to} could not be read: ${message}. Open ${j.fallback} yourself.)`;
          if (++failuresInARow >= READ_MAX_FAILURES_IN_A_ROW && !stopped) {
            stopped = true;
            emit(`Stopped reading the PDFs after ${READ_MAX_FAILURES_IN_A_ROW} parts in a row failed; explore will open the remaining parts itself.`, 'error');
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(parallel, count) }, worker));
    if (reused) emit(`${reused} of ${count} parts came from an earlier reading, at no cost`);

    let out = '';
    for (const d of docs) {
      const mine = jobs.map((j, i) => ({ j, i })).filter(({ j }) => j.d === d);
      if (!mine.length && !empty.has(d) && !unreadable.has(d)) continue;
      out += `\n### ${d.rel} (${d.pages} pages)\n`;
      if (unreadable.has(d)) out += `\n(Its text could not be pulled out. Open its parts yourself: ${d.parts.map((p) => p.file).join(', ')}.)\n`;
      for (const { j, i } of mine) {
        out += `\n<!-- pages ${j.from}-${j.to} -->\n${i < count ? notes[i] || `(Not read. Open ${j.fallback} yourself if these pages matter.)` : `(Not read in the reading pass. Open ${j.fallback} yourself if these pages matter.)`}\n`;
      }
      const none = empty.get(d);
      if (none?.length) out += `\n(Pages with no text, so pictures or blank, not read: ${pageRanges(none)}. Open the parts that hold them if they matter.)\n`;
    }
    return out;
  }

  private vars(): Record<string, string> {
    return {
      idea: this.run.idea,
      context_block: this.run.context?.trim()
        ? `\nThe author added a note about the project. Treat it as first-hand knowledge the files cannot give you, check it against what you find, and carry it into the brief:\n\n> ${this.run.context.trim().replace(/\n/g, '\n> ')}\n`
        : '',
      project_name: this.run.project.name,
      // The coding agent the handoff prompt is pasted into: the run's own engine (CODING_AGENT).
      agent: CODING_AGENT[this.run.backend].name,
      project_path: this.run.project.path,
      // The reading of the whole project, then what the focus pass found about this seed.
      brief: [this.run.brief, this.run.seedFocus].filter((s) => s?.trim()).join('\n\n'),
      rubric: this.rubric,
      // Filled by diverge and judge when the run holds ideas to the seed; empty everywhere else.
      hold_block: '',
      // What came of earlier designs on this project, computed when the run was created; only diverge and judge use it.
      outcomes_block: outcomesBlock(this.run.earlierOutcomes ?? []),
      date: new Date().toISOString().slice(0, 10),
    };
  }

  private setStatus(status: RunStatus, step: StepId | null): void {
    this.run.status = status;
    this.run.step = step;
    this.run.updatedAt = new Date().toISOString();
    this.deps.emit({ type: 'status', runId: this.run.id, status, step, chosenId: this.run.chosenId, unfinishedSpend: this.run.unfinishedSpend });
  }

  private fail(err: unknown): void {
    if (err instanceof CancelledError || this.cancelled) {
      this.run.status = 'cancelled';
      this.run.step = null;
      this.deps.emit({ type: 'status', runId: this.run.id, status: 'cancelled', step: null, unfinishedSpend: this.run.unfinishedSpend });
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    this.run.status = 'failed';
    this.run.error = message;
    this.deps.log?.(`run ${this.run.id} failed: ${message}`);
    this.deps.emit({ type: 'error', runId: this.run.id, message });
    this.deps.emit({ type: 'status', runId: this.run.id, status: 'failed', step: this.run.step, unfinishedSpend: this.run.unfinishedSpend });
  }

  private request(step: StepConfig, prompt: string, schema: object | undefined, suffix: string, extraDirs: string[] = [], tunedAs?: TunedStep): StepRequest {
    // Translation is mechanical: the run's effort override (say max, for deeper ideas) would only make it slow, so it keeps its own.
    // The PDF reading pass (`tunedAs` read) is mechanical too: it takes the effort Settings gives "Reading the PDFs", never
    // the run's override. Every other step takes the effort chosen for it in Settings, or its prompt file's.
    const tuned = tunedAs ?? (isTunedStep(step.id) ? step.id : undefined);
    const effort = TRANSLATION_STEPS.has(step.id)
      ? step.effort
      : step.fixedEffort
        ? ((tuned && this.run.stepEfforts?.[tuned]) ?? step.effort)
        : (this.run.effort ?? (tuned && this.run.stepEfforts?.[tuned]) ?? step.effort);
    // timeoutSec is tuned for the step's own effort; each level above it roughly doubles thinking time (capped at 4x).
    const levelsUp = Math.max(0, EFFORTS.indexOf(effort) - EFFORTS.indexOf(step.effort));
    return {
      step: step.id,
      prompt,
      system: step.systemText ?? DEFAULT_SYSTEM,
      cwd: this.run.project.path,
      workDir: path.join(this.deps.workDir, `${step.id}${suffix}`),
      // Translation is simple work: it runs on the cheaper translation model when the run has one. Other steps run on the
      // model chosen for them (the PDF reading pass on "Reading the PDFs"), else the run's main model.
      model: TRANSLATION_STEPS.has(step.id) ? this.run.translationModel || this.run.model : (tuned && this.run.stepModels?.[tuned]) || this.run.model,
      effort,
      tools: step.tools,
      maxTurns: step.maxTurns,
      budgetUsd: step.budgetUsd,
      timeoutSec: step.timeoutSec * Math.min(4, 2 ** levelsUp),
      schema,
      signal: this.abort.signal,
      env: this.deps.env,
      command: this.deps.commands[this.run.backend],
      executablePath: this.run.backend === 'claude' ? this.deps.executablePath : undefined,
      extraDirs: step.tools === 'read-only' && extraDirs.length ? extraDirs : undefined,
    };
  }

  /**
   * `suffix` keeps parallel calls of one step in separate work folders; `quiet` drops the streamed text so two
   * sessions do not interleave in the live view. Spend is never dropped: a finished attempt adds to the step's total
   * in `run.stats` (a retry, a second session, a repair pass, a handoff switch), and an attempt that fails or is
   * stopped adds what it spent to `run.unfinishedSpend`.
   */
  private async runStep(
    id: StepId,
    vars: Record<string, string>,
    schema?: object,
    opts: { cfg?: StepConfig; suffix?: string; quiet?: boolean; tuned?: TunedStep } = {},
  ): Promise<StepResult> {
    if (this.cancelled) throw new CancelledError();
    // The spending cap and time limit set in Settings (Limits) replace the prompt file's, where the person set one.
    const limitKey: LimitStep | undefined = opts.tuned ?? (isTunedStep(id) ? id : TRANSLATION_STEPS.has(id) ? 'translate' : undefined);
    const step = withLimits(opts.cfg ?? (await loadStep(this.deps.prompts, id)), limitKey, this.deps.limits);
    for (const w of step.warnings) {
      if (this.warned.has(w)) continue;
      this.warned.add(w);
      this.deps.log?.(`run ${this.run.id} prompt warning: ${w}`);
      this.deps.emit({ type: 'activity', runId: this.run.id, step: id, kind: 'error', text: w });
    }
    const suffix = opts.suffix ?? '';
    const backend = getBackend(this.run.backend);
    let prompt = render(step.body, vars);
    if (schema && !backend.supportsSchema) prompt += jsonInstruction(schema);
    else if (schema && backend.id !== 'claude') prompt += '\n\nReply with a single JSON object matching the required schema.';

    const emit = this.deps.emit;
    const runId = this.run.id;
    const hooks = {
      onDelta: (text: string) => {
        if (!opts.quiet) emit({ type: 'delta', runId, step: id, text });
      },
      onLive: (text: string) => {
        if (!opts.quiet) emit({ type: 'live', runId, step: id, text });
      },
      onActivity: (kind: 'tool' | 'info' | 'error', text: string) => emit({ type: 'activity', runId, step: id, kind, text }),
      log: (line: string) => this.deps.log?.(line),
    };

    if (backend.needsSnapshot && step.tools === 'read-only') {
      if (!this.snapshotCache) {
        hooks.onActivity('info', 'Building a repository snapshot for this engine');
        this.snapshotCache = await buildSnapshot(this.run.project.path, this.run.project.name);
        hooks.onActivity('info', `Snapshot: ${this.snapshotCache.shownCount} of ${this.snapshotCache.fileCount} files, ${Math.round(this.snapshotCache.chars / 1000)}k characters`);
      }
      prompt = `${SNAPSHOT_NOTE}\n\n${this.snapshotCache.text}\n\n---\n\n# Task\n\n${prompt}`;
    }

    const extraDirs = step.tools === 'read-only' ? await this.pdfPartDirs() : [];
    if (this.cancelled) throw new CancelledError();
    const started = Date.now();
    let out = await backend.run(this.request(step, prompt, schema, suffix, extraDirs, opts.tuned), hooks);
    // What this attempt has spent so far, the repair pass included once it has run.
    let spent = out.stats;
    let structured: unknown;
    try {
      this.check(id, step, out);
      if (schema) {
        structured = out.structured ?? extractJson(out.text);
        let reason = structured === undefined ? 'no JSON object was found in the reply' : validateShape(structured, schema);
        if (reason && backend.id !== 'claude') {
          hooks.onActivity('info', `Reply did not match the schema (${reason}). Asking for a correction.`);
          const fix = await backend.run(
            this.request({ ...step, tools: 'none', maxTurns: 3 }, repairPrompt(schema, out.text, reason), schema, `${suffix}-repair`),
            hooks,
          );
          spent = addStats(out.stats, fix.stats);
          this.check(id, step, fix);
          out = { ...fix, stats: spent };
          structured = fix.structured ?? extractJson(fix.text);
          reason = structured === undefined ? 'no JSON object was found in the reply' : validateShape(structured, schema);
        }
        if (reason) throw new Error(`The ${id} step did not return usable structured output (${reason}). Resume to try it again.`);
      }
    } catch (err) {
      // The attempt did not finish, but it was paid for. It reaches the window with the status event that follows.
      // A Claude step that was stopped or timed out reports no cost (its numbers come with the result it never sent).
      this.run.unfinishedSpend = addStats(this.run.unfinishedSpend ?? NO_SPEND, { ...spent, durationMs: spent.durationMs || Date.now() - started });
      throw err;
    }

    const own: StepStats = { ...out.stats, durationMs: out.stats.durationMs || Date.now() - started };
    const previous = this.run.stats[id];
    // Parallel sessions overlap in time, so the summed duration is spend, not wall-clock.
    const stats = previous ? addStats(previous, own) : own;
    this.run.stats[id] = stats;
    emit({ type: 'step_done', runId, step: id, stats });
    return { text: out.text, messages: out.messages ?? [], structured, stats: own };
  }

  private check(id: StepId, step: StepConfig, out: StepOutcome): void {
    if (out.errorKind === 'cancelled' || this.cancelled) throw new CancelledError();
    if (!out.error) return;
    switch (out.errorKind) {
      case 'budget':
        throw new Error(`The ${id} step hit its budget of $${step.budgetUsd} for one call. Raise it in Settings, Each run, Limits, then resume.`);
      case 'turns':
        throw new Error(`The ${id} step ran out of turns (${step.maxTurns}). Resume to try it again.`);
      case 'schema':
        throw new Error(`The ${id} step could not produce valid structured output. Resume to try it again.`);
      case 'timeout':
        throw new Error(`The ${id} step ${out.error}. If the project is large, raise its time limit in Settings, Each run, Limits, then resume.`);
      default:
        throw new Error(`The ${id} step failed: ${out.error}`);
    }
  }
}

