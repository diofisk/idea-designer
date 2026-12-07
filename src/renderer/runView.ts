// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The run screen: opening a run, drawing the header, the stage and the live text, and taking events from the pipeline.

import { runSpend } from '../main/stats';
import type { RunEvent, RunRecord, RunStatus, StepId } from '../main/types';
import { BACKEND_LABEL, LANGUAGE_LABEL, needsFocus, needsTranslation } from '../main/types';
import { t, tn, quoted } from './i18n';
import { runBuddy, stepGrowth } from './buddy';
import { syncSeedPlay } from './seedPlay';
import { cardsHtml } from './cardsHtml';
import { designDoc, designWithHandoff, moreHtml } from './doneHtml';
import { effortLabel } from './engines';
import { narrate } from './narrate';
import { onReadingEvent, readingStarted } from './readingCard';
import { bindStage } from './runActions';
import { stepTitle, statusLabel, working, englishWhileWriting, chosenBanner, outcomesHtml, briefBox, briefCheckHtml, readingDoneHtml, resumeHtml, failureHtml, liveBox, reusedBriefBanner } from './runHtml';
import { state, modelLabel } from './state';
import { api, $, esc, md, money, dur, tokens, fmtStats, toast, showView } from './ui';

/** A run stops for the person or ends: the taskbar button flashes when they are in another window. Silent. */
const WANTS_THE_PERSON: RunStatus[] = ['awaiting_brief', 'awaiting_choice', 'done', 'failed'];

export function openRun(run: RunRecord, active: boolean): void {
  state.run = run;
  state.active = active;
  state.activityOpen = null;
  state.nowDoing = '';
  state.live = '';
  state.liveStep = null;
  state.showEnglish = false;
  const kept = run.status === 'awaiting_brief' ? state.briefEdits.get(run.id) : undefined;
  state.briefNote = kept?.note ?? '';
  state.briefDraft = kept?.draft ?? null;
  state.openCards = new Set();
  state.keepScroll = false;
  $('#activity-log').innerHTML = '';
  showView('run');
  renderRun();
}

/**
 * The Activity log takes a quarter of the window, so it shows while the engine works (and after a failure, where it
 * holds the reason) and folds away when there is a brief, cards or a design to read; the Activity button overrides.
 */
function logOpen(): boolean {
  const run = state.run;
  return state.activityOpen ?? Boolean(run && ((run.status === 'running' && state.active) || run.status === 'preparing' || run.status === 'failed'));
}

export function toggleActivity(): void {
  state.activityOpen = !logOpen();
  renderRun();
}

export function renderRun(): void {
  const run = state.run;
  if (!run) return;
  // The project is what the person recognises a run by; the seed sits under it, and the rest is a hover away.
  const engineLine = `${BACKEND_LABEL[run.backend]} · ${modelLabel(run.backend, run.model)}`;
  $('#run-project').textContent = run.project.name;
  $('#run-project').title = `${run.project.source} · ${engineLine} · ${effortLabel(run.effort)}${needsTranslation(run.language) ? ` · ${t('run.resultIn', { language: LANGUAGE_LABEL[run.language] })}` : ''}`;
  // A run that only reads the project has no seed of its own to quote.
  $('#run-idea').textContent = run.readingOnly ? t('run.readingWhole') : quoted(run.idea);
  $('#run-idea').title = run.readingOnly ? '' : run.idea;

  const doneSteps = new Set<StepId>(Object.keys(run.stats) as StepId[]);
  if (run.reconvenedFrom) for (const s of ['explore', 'diverge', 'judge'] as StepId[]) if (run.brief && (s === 'explore' || run.verdict)) doneSteps.add(s);
  if (run.briefFrom && run.brief) doneSteps.add('explore');
  // The look for the seed belongs to the Explore pill: it ends when the brief is whole.
  if (needsFocus(run) || run.step === 'focus') doneSteps.delete('explore');
  $('#steps')
    .querySelectorAll<HTMLLIElement>('li')
    .forEach((li) => {
      const id = li.dataset.step as StepId;
      if (id === 'translate') li.classList.toggle('hidden', !needsTranslation(run.language) || Boolean(run.readingOnly));
      else if (id !== 'explore') li.classList.toggle('hidden', Boolean(run.readingOnly));
      li.classList.toggle('active', run.status === 'running' && (run.step === id || (id === 'explore' && run.step === 'focus')));
      li.classList.toggle('done', doneSteps.has(id));
    });

  // Finished steps and attempts that did not finish (a step that hit its budget was still paid for).
  const all = runSpend(run);
  const cost = all.reduce((a, s) => a + s.costUsd, 0);
  const tok = all.reduce((a, s) => a + (s.inputTokens ?? 0) + (s.outputTokens ?? 0), 0);
  const ms = all.reduce((a, s) => a + s.durationMs, 0);
  $('#run-cost').textContent = all.length ? `${cost > 0 ? money(cost) : tok > 0 ? tokens(tok) : ''} · ${dur(ms)}`.replace(/^ · /, '') : '';

  const running = run.status === 'running' && state.active;
  const awaiting = run.status === 'awaiting_choice' || run.status === 'awaiting_brief';
  const cancel = $<HTMLButtonElement>('#btn-cancel');
  // Stop is there only while there is something to stop; where the run stands is said by the seed beside it.
  cancel.disabled = !running;
  cancel.classList.toggle('hidden', !running);
  $('#run-status').className = `run-status st-${run.status}`;
  $('#run-status').innerHTML = `${runBuddy(run, running, 18)}<span>${esc(statusLabel(run.status, run.readingOnly))}</span>`;
  // A waiting run continues in place (even after a restart), so Reconvene would only make a second copy of it.
  $('#btn-reconvene').classList.toggle('hidden', !run.brief || running || awaiting || Boolean(run.readingOnly));
  $('#activity-spinner').classList.toggle('off', !running);
  const log = logOpen();
  $('.run-body').classList.toggle('no-activity', !log);
  $('#btn-activity').classList.toggle('on', log);
  $('#activity-title').textContent = running && run.step ? stepTitle(run.step) : awaiting ? t('turn.tag') : t('run.activity');

  renderStage();
}

/**
 * Draws the streamed text and nothing else. The stage used to be rebuilt on every chunk: while another card was being
 * designed, a selection in the first design vanished each frame, every opened fold snapped shut, and a click on Copy
 * or Save could land on a button that had just been replaced.
 */
function renderLive(): void {
  const stage = $('#stage');
  const box = stage.querySelector<HTMLElement>('[data-live]');
  if (!box || (!state.live && box.hasAttribute('data-swap'))) return renderStage();
  // Redrawing would wipe a selection in the box: hold the text back until it is let go (catchUpLive()).
  if (selecting(box)) {
    liveHeld = true;
    return;
  }
  liveHeld = false;
  const nearBottom = stage.scrollHeight - stage.scrollTop - stage.clientHeight < 80;
  box.innerHTML = md(state.live);
  if (nearBottom && state.run?.status === 'running') stage.scrollTop = stage.scrollHeight;
}

/** True while text arrived that the live box has not shown because a selection was in it. */
let liveHeld = false;

/** True while the mouse button went down in the live box and is still held: a selection may be starting there. */
let pressingLive = false;

/** Whether part of the box is selected, or a selection is being dragged in it. */
function selecting(box: HTMLElement): boolean {
  if (pressingLive) return true;
  const sel = document.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return false;
  return box.contains(sel.getRangeAt(0).commonAncestorContainer);
}

/** Once the selection is let go (a click elsewhere, or a copy and a click), the held text shows in one go. */
function catchUpLive(): void {
  if (!liveHeld) return;
  const box = document.querySelector<HTMLElement>('#stage [data-live]');
  if (!box) {
    liveHeld = false;
    return;
  }
  if (!selecting(box)) scheduleLive();
}

/** Lets text being streamed be selected and copied: called once from app.ts. */
export function bindLiveSelection(): void {
  document.addEventListener('pointerdown', (e) => {
    pressingLive = e.button === 0 && e.target instanceof Element && !!e.target.closest('#stage [data-live]');
  });
  const release = () => {
    if (!pressingLive) return;
    pressingLive = false;
    catchUpLive();
  };
  document.addEventListener('pointerup', release);
  window.addEventListener('blur', release);
  document.addEventListener('selectionchange', catchUpLive);
}

let liveDirty = false;

/** At most one live update per frame; a full render that is already due draws the live text too. */
function scheduleLive(): void {
  if (liveDirty || stageDirty) return;
  liveDirty = true;
  requestAnimationFrame(() => {
    liveDirty = false;
    if (!stageDirty) renderLive();
  });
}

let stageDirty = false;

export function renderStage(): void {
  const run = state.run;
  if (!run) return;
  const stage = $('#stage');
  const nearBottom = stage.scrollHeight - stage.scrollTop - stage.clientHeight < 80;
  const liveDoc = () => liveBox(false);
  let html = '';
  const step = run.step;

  if (run.status === 'failed') {
    html = failureHtml(run) + (run.design ? designDoc(run) : run.verdict ? cardsHtml(run) : briefBox(run, true));
  } else if (run.status === 'cancelled') {
    html = `<div class="banner"><span class="k">${esc(t('status.cancelled'))}</span><span>${esc(run.error ?? t('run.stopped'))} ${resumeHtml(run)}</span></div>${
      run.design ? designDoc(run) : run.verdict ? cardsHtml(run) : briefBox(run, true)
    }`;
  } else if (run.status === 'running' && step === 'explore') {
    html = working('explore') + outcomesHtml(run, false) + liveDoc();
  } else if (run.status === 'running' && step === 'focus') {
    html = working('focus') + reusedBriefBanner(run) + outcomesHtml(run, false) + briefBox(run, false);
  } else if (run.status === 'done' && run.readingOnly) {
    html = readingDoneHtml(run);
  } else if (run.status === 'running' && step === 'translate_brief') {
    html = working('translate_brief') + outcomesHtml(run, false) + (state.live ? liveBox(true) : briefBox(run, true));
  } else if (run.status === 'running' && (step === 'diverge' || step === 'judge' || step === 'translate_cards')) {
    html = working(step) + outcomesHtml(run, false) + briefBox(run, false);
  } else if (run.status === 'awaiting_brief') {
    html = briefCheckHtml(run);
  } else if (run.status === 'awaiting_choice') {
    html = cardsHtml(run);
  } else if (run.status === 'running' && run.designingCardId) {
    // Another card is being designed: the first design stays put, the progress shows inside that card's section.
    html = designWithHandoff(run) + moreHtml(run);
  } else if (run.status === 'running' && step === 'expand') {
    html = chosenBanner(run) + working('expand') + englishWhileWriting(run) + liveDoc();
  } else if (run.status === 'running' && step === 'handoff') {
    html = chosenBanner(run) + englishWhileWriting(run) + designDoc(run) + working('handoff');
  } else if (run.status === 'running' && step === 'translate') {
    html = chosenBanner(run) + working('translate') + (state.live ? liveBox(true) : designDoc(run));
  } else if (run.status === 'done') {
    html = designWithHandoff(run) + moreHtml(run);
  } else {
    html = working('explore');
  }
  const scrollBefore = stage.scrollTop;
  stage.innerHTML = html;
  // The seed to play with: under the stage, and only while a step is at work and there is something to wait for.
  syncSeedPlay($('#wait-play'), run.status === 'running' ? stepGrowth(step ?? 'explore', run) : null, t('seed.waiting'));
  if (nearBottom && run.status === 'running') stage.scrollTop = stage.scrollHeight;
  if (run.status === 'awaiting_choice' || run.status === 'done' || (run.status === 'awaiting_brief' && state.briefDraft === null)) {
    // An extra design that just landed stays where the person is looking, through every render until the next change.
    if (state.keepScroll && run.status === 'done') stage.scrollTop = scrollBefore;
    else stage.scrollTop = 0;
  }
  bindStage();
}

function scheduleStage(): void {
  if (stageDirty) return;
  stageDirty = true;
  requestAnimationFrame(() => {
    stageDirty = false;
    renderStage();
  });
}

/** Counts the lines said, only so the narrator varies its wording. */
let said = 0;

function appendActivity(kind: string, text: string): void {
  // Tool calls arrive as "Read some/path.md"; the person reads what that means, without the path (narrate.ts).
  const line = narrate(kind, text, said++);
  if (kind === 'tool') {
    state.nowDoing = line;
    const now = document.getElementById('now-doing');
    if (now) now.textContent = line;
  }
  const log = $('#activity-log');
  const div = document.createElement('div');
  div.className = `act act-${kind}`;
  div.textContent = line;
  log.appendChild(div);
  while (log.childElementCount > 400) log.removeChild(log.firstChild as Node);
  log.scrollTop = log.scrollHeight;
}

export function onRunEvent(e: RunEvent): void {
  if (e.type === 'started') {
    // Read again on a project's page reads out of sight: the person stays there, and its card says how it goes.
    if (e.run.readingOnly && state.reading && !state.reading.runId) return readingStarted(e.run);
    openRun(e.run, true);
    return;
  }
  if (e.type === 'status' && WANTS_THE_PERSON.includes(e.status) && !document.hasFocus()) void api.attention().catch(() => {});
  if (state.reading?.runId === e.runId) onReadingEvent(e);
  const run = state.run;
  if (!run || run.id !== e.runId) return;
  switch (e.type) {
    case 'status':
      run.status = e.status;
      run.step = e.step;
      // Without it the window never learned the pick, and the Done view listed the designed card among the others.
      if (e.chosenId) run.chosenId = e.chosenId;
      if (e.unfinishedSpend) run.unfinishedSpend = e.unfinishedSpend;
      if (e.step && e.step !== state.liveStep) {
        state.live = '';
        state.liveStep = e.step;
      }
      if (e.status === 'awaiting_brief') appendActivity('done', t('act.briefReady'));
      if (e.status === 'awaiting_choice') appendActivity('done', t('act.threeSurvived'));
      if (e.status === 'done') appendActivity('done', t(run.readingOnly ? 'act.doneReading' : 'act.done'));
      if (e.status === 'cancelled') appendActivity('error', t('act.stopped'));
      renderRun();
      break;
    case 'activity':
      appendActivity(e.kind, e.text);
      // Text streamed before a tool call was commentary, not the deliverable. Start the live view fresh.
      if (e.kind === 'tool' && e.step === state.liveStep && state.live) {
        state.live = '';
        scheduleLive();
      }
      break;
    case 'delta':
      if (e.step !== state.liveStep) {
        state.live = '';
        state.liveStep = e.step;
      }
      state.live += e.text;
      if (e.step === 'explore' || e.step === 'expand' || e.step === 'translate' || e.step === 'translate_brief') scheduleLive();
      break;
    case 'live':
      state.liveStep = e.step;
      state.live = e.text;
      if (e.step === 'explore' || e.step === 'expand' || e.step === 'translate' || e.step === 'translate_brief') scheduleLive();
      break;
    case 'step_done': {
      run.stats[e.step] = e.stats;
      const bits = [fmtStats(e.stats), dur(e.stats.durationMs), tn('act.turns', e.stats.turns)].filter(Boolean);
      appendActivity('done', `${stepTitle(e.step)} · ${bits.join(' · ')}`);
      state.nowDoing = '';
      renderRun();
      break;
    }
    case 'brief':
      // A changed brief invalidates the translation shown beside it; a 'translation' event follows when there is a new one.
      if (run.brief !== undefined && e.brief !== run.brief) run.briefTranslated = undefined;
      run.brief = e.brief;
      state.live = '';
      break;
    case 'focus':
      run.seedFocus = e.text;
      state.live = '';
      break;
    case 'verdict':
      run.verdict = e.verdict;
      run.candidates = e.candidates;
      run.verdictTranslated = e.translated;
      break;
    case 'design':
      run.design = e.design;
      state.live = '';
      break;
    case 'more_designs': {
      const finished = run.designingCardId && !e.designing ? run.designingCardId : undefined;
      run.moreDesigns = e.moreDesigns;
      run.designingCardId = e.designing;
      // The new design opens where it was written, and the page does not jump to the top when the run turns done.
      if (finished) state.openCards.add(finished);
      state.keepScroll = true;
      if (!e.designing) state.live = '';
      scheduleStage();
      break;
    }
    case 'handoff':
      run.handoff = e.handoff;
      run.handoffKind = e.kind;
      run.handoffLabel = e.label;
      run.handoffNote = e.note;
      // A rewritten handoff belongs in new files; the old saved paths named the previous kind.
      run.savedPaths = undefined;
      break;
    case 'translation':
      if (e.target === 'brief') run.briefTranslated = e.text;
      else if (e.target === 'focus') run.seedFocusTranslated = e.text;
      else run.designTranslated = e.text;
      state.live = '';
      break;
    case 'error':
      run.error = e.message;
      appendActivity('error', e.message);
      toast(e.message, 'err');
      break;
    default:
      break;
  }
}
