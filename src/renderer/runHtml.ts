// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Markup shared by every stage of a run: step names, language switch, banners, the brief, resume and failure.

import type { ResumePoint, Language, RunRecord, StepId } from '../main/types';
import { BACKEND_LABEL, CODING_AGENT, LANGUAGE_LABEL, needsTranslation, resumePoint, cardFor, seedBound } from '../main/types';
import { buddy, runBuddy, type Growth } from './buddy';
import { cardText, cardTitle } from './cardsHtml';
import { t, tn, quoted, type MsgKey } from './i18n';
import { state, modelLabel } from './state';
import { esc, md, when } from './ui';

/** The name of a step while it works, and one line on what it does (`step.*` and `blurb.*` in the catalogs). */
export const stepTitle = (step: StepId): string => t(`step.${step}` satisfies MsgKey);
// The handoff step names the coding agent the run's prompt goes to (CODING_AGENT).
const stepBlurb = (step: StepId): string => t(`blurb.${step}` satisfies MsgKey, { agent: CODING_AGENT[state.run?.backend ?? 'claude'].name });

export function statusLabel(s: RunRecord['status'], readingOnly = false): string {
  if (readingOnly && s === 'done') return t('status.read');
  return t(`status.${s}` satisfies MsgKey);
}

export function working(step: StepId): string {
  const plant = runBuddy({ status: 'running', step, brief: state.run?.brief, verdict: state.run?.verdict }, true, 46);
  return `<div class="working">${plant}<div><h2>${esc(stepTitle(step))}<span class="caret"></span></h2><p>${esc(stepBlurb(step))}</p><p class="now" id="now-doing">${esc(state.nowDoing)}</p></div></div>`;
}

// The pipeline works in English; these pick what the person reads. The switch is shared by every screen.

export function translating(run: RunRecord): boolean {
  return needsTranslation(run.language) && !state.showEnglish;
}

/** The translation when there is one and the switch is on it, otherwise the English original. */
export function shown(run: RunRecord, english: string | undefined, translated: string | undefined): string {
  return (translating(run) && translated) || english || '';
}

export function langToggle(run: RunRecord, available: boolean): string {
  if (!available || !needsTranslation(run.language)) return '';
  return `<div class="lang-toggle"><button data-show="translated" class="${state.showEnglish ? '' : 'on'}">${esc(LANGUAGE_LABEL[run.language as Language])}</button><button data-show="english" class="${state.showEnglish ? 'on' : ''}">${esc(t('lang.englishOriginal'))}</button></div>`;
}

/** Shown while expand and handoff write in English, so the English text is expected, not a failed translation. */
export function englishWhileWriting(run: RunRecord): string {
  if (!needsTranslation(run.language)) return '';
  return `<p class="hint">${esc(t('lang.writtenInEnglish', { language: LANGUAGE_LABEL[run.language as Language] }))}</p>`;
}

export function chosenBanner(run: RunRecord): string {
  const card = run.chosenId ? cardFor(run, run.chosenId) : undefined;
  if (!card) return '';
  if (card.setAsideBecause) {
    return `<div class="banner"><span class="k">${esc(t('banner.chosen'))}</span><span><b>${esc(cardTitle(run, card))}</b> · ${esc(card.surface)}<br><span class="hint">${esc(t('card.setAsideLabel'))}</span></span></div>`;
  }
  const w = card;
  const text = cardText(run, w);
  return `<div class="banner"><span class="k">${esc(t('banner.chosen'))}</span><span><b>${esc(text.title)}</b> · ${esc(text.surface)}</span></div>`;
}

export function reconveneBanner(run: RunRecord): string {
  if (!run.reconvenedFrom) return '';
  return `<div class="banner"><span class="k">${esc(t('banner.reconvened'))}</span><span>${esc(t('banner.reconvenedText', { engine: BACKEND_LABEL[run.backend], model: modelLabel(run.backend, run.model) }))}</span></div>`;
}

/** Run ids start with the creation time as YYYYMMDDHHMMSS. */
function runIdDate(id: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(id);
  return m ? when(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`) : t('reused.earlier');
}

/** A fresh run that skipped explore because an earlier run already read this project. */
export function reusedBriefBanner(run: RunRecord): string {
  if (!run.briefFrom || run.reconvenedFrom) return '';
  const canReexplore = run.status === 'awaiting_brief' || run.status === 'awaiting_choice' || run.status === 'running';
  const n = run.briefChanges?.length ?? 0;
  const date = runIdDate(run.briefFrom);
  const said = n ? tn('reused.changed', n, { date }) : t(run.projectHead ? 'reused.unchanged' : 'reused.recent', { date });
  return `<div class="banner"><span class="k">${esc(t('banner.reused'))}</span><span>${esc(said)}${
    canReexplore ? ` <button id="btn-reexplore" class="link">${esc(t('reused.readAgain'))}</button>` : ''
  }</span></div>`;
}

/**
 * What came of the designs earlier runs made for this project, checked against its history when this run started
 * (src/main/outcomes.ts). Shown while the brief is read and the ideas are imagined, since those steps read it too;
 * open on the brief check, closed on the screens where a step is at work.
 */
export function outcomesHtml(run: RunRecord, open = true): string {
  const list = run.earlierOutcomes;
  if (!list?.length) return '';
  const rows = list
    .map((o) => {
      const file = o.savedPath
        ? o.savedFileGone
          ? ` <span class="hint">${esc(t('outcomes.fileGone'))}</span>`
          : ` <button class="show-file" data-path="${esc(o.savedPath)}">${esc(t('outcomes.showDesign'))}</button>`
        : '';
      return `<li class="outcome outcome-${o.state}"><b class="k">${esc(t(`outcome.${o.state}` satisfies MsgKey))}</b> ${esc(quoted(o.shownTitle ?? o.title))} <span class="hint">${esc(t('outcomes.designedOn', { date: o.designedOn }))}</span><div class="evidence">${esc(o.evidence)}${file}</div></li>`;
    })
    .join('');
  const older = run.earlierOutcomesOlder ? `<p class="hint">${esc(tn('outcomes.older', run.earlierOutcomesOlder))}</p>` : '';
  return `<details class="brief-box outcomes"${open ? ' open' : ''}><summary>${esc(t('outcomes.title'))}</summary><div class="doc small"><p class="hint">${esc(t('outcomes.hint'))}</p><ul>${rows}</ul>${older}</div></details>`;
}

/**
 * The head of a screen that waits for the person: green, with the seed and "Your turn", so it cannot be taken for
 * a screen where the app is still at work (blue, `working()`). On a run that is not waiting it is a plain heading.
 */
export function turnHead(run: RunRecord, title: string, text: string): string {
  if (run.status !== 'awaiting_brief' && run.status !== 'awaiting_choice') return `<div class="stage-head"><h2>${esc(title)}</h2><p>${esc(text)}</p></div>`;
  return `<div class="stage-head turn">${runBuddy(run, false, 44)}<div><span class="tag">${esc(t('turn.tag'))}</span><h2>${esc(title)}</h2><p>${esc(text)}</p></div></div>`;
}

// The brief is some twelve thousand characters under a dozen headings. Read as one page it buried the two things the
// person is asked for (is this the right idea of my project, and Continue), so it is shown as sections that open
// and close: what it thinks the project is and what it read of the author are open, the rest is one click away.

/** Sections open from the start, by the heading explore gives them: what it thinks the project is. */
const BRIEF_ESSENTIAL = /^(kind|identity)$/i;
/** Sections written for the later steps more than for the reader. */
const BRIEF_FOR_STEPS = /^(stack and shape|conventions and taste|vocabulary|hooks for new ideas)$/i;

/** A markdown document cut at its `## ` headings: what comes before the first one, then each section. */
function splitSections(text: string): { head: string; parts: { title: string; body: string }[] } {
  const [head, ...rest] = text.split(/^## +/m);
  return {
    head: head.trim(),
    parts: rest.map((c) => {
      const nl = c.indexOf('\n');
      return nl === -1 ? { title: c.trim(), body: '' } : { title: c.slice(0, nl).trim(), body: c.slice(nl + 1).trim() };
    }),
  };
}

/** The section the focus pass wrote for this run's seed, after the reading of the whole project. */
const BRIEF_SEED = /^relevant to the seed$/i;

/**
 * A long markdown document (a brief, a design) as sections that open and close, each closed one a row with its first
 * words. `open` and `tag` go by the English heading, since a translation has translated headings: its sections are
 * told apart by their place in the English original, and when the counts differ only the first two open. Under three
 * sections there is nothing to fold, so it is one page.
 */
function sectionsHtml(
  englishText: string,
  text: string,
  opts: { hint: string; open: (english: string, i: number) => boolean; tag?: (english: string) => string },
): string {
  const { head, parts } = splitSections(text);
  if (parts.length < 3) return `<div class="doc">${md(text)}</div>`;
  const english = splitSections(englishText).parts;
  const same = english.length === parts.length;
  const rows = parts
    .map((p, i) => {
      const open = same ? opts.open(english[i].title, i) : i < 2;
      const tag = same ? (opts.tag?.(english[i].title) ?? '') : '';
      const preview = p.body.replace(/[#*_`>[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
      return `<details class="brief-sec"${open ? ' open' : ''}><summary><span class="t">${esc(p.title)}</span><span class="p">${esc(preview)}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</summary><div class="doc small">${md(p.body)}</div></details>`;
    })
    .join('');
  return `${head ? `<div class="doc sec-head">${md(head)}</div>` : ''}<div class="brief-secs"><div class="brief-tools"><span class="hint">${esc(opts.hint)}</span><button type="button" class="link brief-all">${esc(t('brief.openAll'))}</button></div>${rows}</div>`;
}

export function briefSectionsHtml(run: RunRecord): string {
  // The reading, then the section about this seed (in English when its translation is missing).
  const focus = run.seedFocus?.trim() ?? '';
  const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join('\n\n');
  const englishText = join(run.brief ?? '', focus);
  const text = translating(run) && run.briefTranslated ? join(run.briefTranslated, run.seedFocusTranslated ?? focus) : englishText;
  return sectionsHtml(englishText, text, {
    hint: t('brief.toolsHint'),
    open: (name) => BRIEF_ESSENTIAL.test(name),
    tag: (name) => (BRIEF_SEED.test(name) && focus ? t('brief.forSeed') : BRIEF_FOR_STEPS.test(name) ? t('brief.forSteps') : ''),
  });
}

/**
 * A design as sections (2026-12-07, the author found the finished design a wall of text): the pitch and the moment,
 * what the idea is, open; how it is built, one click away. `shownText` is what the person reads, the translation or
 * the English.
 */
export function designSectionsHtml(englishText: string, shownText: string): string {
  return sectionsHtml(englishText, shownText, { hint: t('design.toolsHint'), open: (_name, i) => i < 2 });
}

export function briefBox(run: RunRecord, open = false): string {
  if (!run.brief) return '';
  return `<details class="brief-box"${open ? ' open' : ''}><summary>${esc(t('brief.workedFrom'))}</summary>${briefSectionsHtml(run)}</details>`;
}

/** The note becomes its own section, so every later step reads it as part of the brief. */
export function composeBrief(brief: string, note: string): string {
  return note.trim() ? `${brief.trim()}\n\n## Notes from the author\n${note.trim()}` : brief;
}

/** Ways to begin a note, for the person who knows something is off and not how to say it. */
const NOTE_STARTS: MsgKey[] = ['note.start.1', 'note.start.2', 'note.start.3', 'note.start.4'];

/** What follows Continue, in the seed's words, with the seed as far grown as each step leaves it. */
const AFTER_THE_BRIEF: [Growth, MsgKey, MsgKey][] = [
  [1, 'next.imagine', 'next.imagineText'],
  [2, 'next.judge', 'next.judgeText'],
  [2, 'next.pick', 'next.pickText'],
  [3, 'next.design', 'next.designText'],
];

/** The same, on a run that only reads the project (Read again). */
const AFTER_THE_READING: [Growth, MsgKey, MsgKey][] = [
  [0, 'next.keep', 'next.keepText'],
  [1, 'next.plant', 'next.plantText'],
  [1, 'next.changes', 'next.changesText'],
];

/** What the button that ends the brief check says: what Continue carries, and on a reading-only run that it keeps the reading. */
export function continueLabel(run: RunRecord, note: string, editing: boolean): string {
  if (run.readingOnly) return t(editing ? 'brief.keepEdits' : note.trim() ? 'brief.keepNote' : 'brief.keep');
  return t(editing ? 'brief.continueEdits' : note.trim() ? 'brief.continueNote' : 'brief.continue');
}

/**
 * A finished reading-only run: the reading, and the way back to the project. The way back sits beside the title as
 * the page's one main button (2026-11-17, the author found it badly placed on a row of its own, pressed against the
 * language switch): going back to plant a seed is the only thing left to do here.
 */
export function readingDoneHtml(run: RunRecord): string {
  return `<section class="brief-check">
    <div class="head-row">
      ${turnHead(run, t('readingDone.title'), t(run.briefChecked ? 'readingDone.checked' : 'readingDone.unchecked'))}
      <button type="button" class="primary" id="btn-back-project" title="${esc(t('readingDone.backTitle'))}">${esc(t('readingDone.back'))}</button>
    </div>
    ${langToggle(run, Boolean(run.briefTranslated))}
    ${briefSectionsHtml(run)}
  </section>`;
}

/**
 * The brief check, in two columns (2026-11-11, the author: "I want it on the right … move all on the left, maybe use
 * the right for something useful"). Left: the brief. Right, staying in view while the brief scrolls: the answer card
 * (the note, ways to begin one, Continue), what happens next, and what came of earlier designs on this project.
 */
export function briefCheckHtml(run: RunRecord): string {
  const editing = state.briefDraft !== null;
  const chips = NOTE_STARTS.map((k) => `<button type="button" class="note-chip" data-text="${esc(t(k))}">${esc(t(k))}…</button>`).join('');
  const next = (run.readingOnly ? AFTER_THE_READING : AFTER_THE_BRIEF).map(([g, title, text]) => `<li>${buddy(g, 'idle', 24)}<div><b>${esc(t(title))}</b><span>${esc(t(text))}</span></div></li>`).join('');
  const ask = t(run.readingOnly ? 'briefCheck.askReading' : seedBound(run.brief) ? 'briefCheck.askSeed' : 'briefCheck.askProject');
  return `
  <section class="brief-check">
    ${reusedBriefBanner(run)}
    ${turnHead(run, t('briefCheck.title'), ask)}
    <div class="brief-cols">
      <div class="brief-main">
        ${
          editing
            ? `${needsTranslation(run.language) ? `<p class="hint">${esc(t('briefCheck.englishOriginal'))}</p>` : ''}
               <textarea id="brief-full" class="full" spellcheck="false">${esc(state.briefDraft)}</textarea>`
            : `${langToggle(run, Boolean(run.briefTranslated))}
               ${briefSectionsHtml(run)}`
        }
      </div>
      <aside class="brief-side">
        <div class="dock">
          <div class="dock-text">
            <b>${esc(t(editing ? 'briefCheck.rewriting' : 'briefCheck.question'))}</b>
            <span>${esc(t(editing ? 'briefCheck.rewritingHint' : 'briefCheck.questionHint'))}</span>
          </div>
          ${
            editing
              ? ''
              : `<textarea id="brief-note" rows="4" aria-label="${esc(t('briefCheck.noteAria'))}" placeholder="${esc(t('briefCheck.notePlaceholder'))}">${esc(state.briefNote)}</textarea>
                 <div class="note-chips">${chips}</div>
                 <p class="hint">${esc(t('briefCheck.noteHint'))}</p>`
          }
          <button id="btn-brief-continue" class="primary big">${esc(continueLabel(run, state.briefNote, editing))}</button>
          ${editing ? `<button id="btn-brief-discard" class="ghost">${esc(t('briefCheck.discard'))}</button>` : `<button id="btn-brief-edit" class="link-quiet" title="${esc(t('briefCheck.rewriteTitle'))}">${esc(t('briefCheck.rewrite'))}</button>`}
        </div>
        <div class="side-card">
          <b class="side-title">${esc(t('briefCheck.next'))}</b>
          <ol class="next">${next}</ol>
        </div>
        ${outcomesHtml(run)}
      </aside>
    </div>
  </section>`;
}

/**
 * What Resume will do, said before the person clicks: which step runs, and that everything before it is kept. One
 * sentence per point (`resume.*Html`), with the word that is the button marked in it.
 */
export function resumeHtml(run: RunRecord): string {
  const point: ResumePoint = resumePoint(run);
  return t(`resume.${point}Html` satisfies MsgKey, { link: '<button class="link" id="btn-resume">', '/link': '</button>' });
}

export function failureHtml(run: RunRecord): string {
  return `<div class="banner fail"><span class="k">${esc(t('status.failed'))}</span><span class="msg">${esc(run.error ?? t('run.unknownError'))} ${resumeHtml(run)}</span></div>`;
}

/**
 * The box the streamed text of the step in progress is drawn into. renderLive() replaces only its content, so text
 * arriving does not rebuild the rest of the stage. `swap` marks a box that stands in for something else (the brief
 * while its translation streams, the design while its translation streams): when its text is reset to nothing, the
 * other thing has to come back, which takes a full render.
 */
export function liveBox(swap: boolean): string {
  return `<div class="doc" data-live${swap ? ' data-swap' : ''}>${md(state.live)}</div>`;
}
