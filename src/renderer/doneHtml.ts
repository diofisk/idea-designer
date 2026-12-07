// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Markup of a finished run: the design, its handoff, and the other cards that can still be designed.

import type { BackendId, HandoffKind, MoreDesign, RunRecord, Winner } from '../main/types';
import { cardFor, CODING_AGENT } from '../main/types';
import { cardText, setAsideList, setAsideItem, cardTitle, cardRowHtml } from './cardsHtml';
import { t, tn, listOr, type MsgKey } from './i18n';
import { working, shown, langToggle, englishWhileWriting, liveBox, designSectionsHtml } from './runHtml';
import { state } from './state';
import { esc, folderIcon, md } from './ui';

/** One design and its handoff as the Done view shows them: the run's first design (no cardId) or one of its extras. */
export type DesignView = Omit<MoreDesign, 'cardId'> & { cardId?: string };

export function firstView(run: RunRecord): DesignView {
  return {
    design: run.design,
    designTranslated: run.designTranslated,
    handoff: run.handoff,
    handoffNote: run.handoffNote,
    handoffKind: run.handoffKind,
    handoffLabel: run.handoffLabel,
    savedPaths: run.savedPaths,
  };
}

/** The design as the person reads it: the translation when there is one, with a switch to the English original. */
export function designDoc(run: RunRecord): string {
  return designDocOf(run, firstView(run));
}

/**
 * A run's first design with its handoff. One element around the two, so that a big window can set them side by side
 * (`.design-cols` in styles.css) and the handoff stays in view only as long as its design does.
 */
export function designWithHandoff(run: RunRecord): string {
  return `<div class="design-cols">${designDoc(run)}${handoffHtml(run, firstView(run))}</div>`;
}

function designDocOf(run: RunRecord, v: DesignView): string {
  return `${langToggle(run, Boolean(v.designTranslated))}<div class="design-doc">${designSectionsHtml(v.design ?? '', shown(run, v.design, v.designTranslated))}</div>`;
}

/**
 * Below the first design: the run's other cards. Each one not designed yet has "Design this one too"; a designed one
 * folds its design and handoff into a section; a half-done one offers "Finish this design"; the one being designed
 * shows its progress in place.
 */
export function moreHtml(run: RunRecord): string {
  const winners = run.verdict?.winners ?? [];
  const designing = run.status === 'running' ? run.designingCardId : undefined;
  const asides = setAsideList(run);
  // Set-aside ideas the person already started designing join the cards; the rest wait in the fold below.
  const started = asides.filter((s) => s.c.id !== run.chosenId && (s.c.id === designing || run.moreDesigns?.some((d) => d.cardId === s.c.id)));
  const others: Winner[] = [
    ...winners.filter((w) => w.id !== run.chosenId),
    ...started.map((s) => cardFor(run, s.c.id)).filter((c): c is Winner => Boolean(c)),
  ];
  const waiting = asides.filter((s) => s.c.id !== run.chosenId && !started.includes(s));
  if (!others.length && !waiting.length) return '';
  const items = others.map((w) => {
    const title = cardTitle(run, w);
    const label = w.setAsideBecause ? `<span class="hint"> · ${esc(t('card.setAsideLabel'))}</span>` : '';
    const entry = run.moreDesigns?.find((d) => d.cardId === w.id);
    if (designing === w.id) {
      const step = run.step ?? 'expand';
      const body =
        step === 'handoff' && entry?.design
          ? designDocOf(run, entry) + working('handoff')
          : working(step) + (step === 'translate' && entry?.design ? (state.live ? liveBox(true) : designDocOf(run, entry)) : liveBox(false));
      return `<details class="more-design" data-card="${esc(w.id)}" open><summary>${esc(title)}${label}</summary>${step === 'translate' ? '' : englishWhileWriting(run)}${body}</details>`;
    }
    if (entry?.design && entry.handoff) {
      const designed = /^#\s+(.+)$/m.exec(shown(run, entry.design, entry.designTranslated))?.[1]?.trim() || title;
      return `<details class="more-design" data-card="${esc(w.id)}"${state.openCards.has(w.id) ? ' open' : ''}><summary>${esc(designed)}${label}</summary>${designDocOf(run, entry)}${handoffHtml(run, entry)}</details>`;
    }
    const missing = entry?.design ? t('more.designedNotHandoff') : entry ? t('more.nothingYet') : '';
    const button = { label: t(entry ? 'more.finish' : 'more.designToo'), cls: 'design-too' };
    if (w.setAsideBecause) {
      // No scores for a set-aside idea, so not a card: what it was, why it lost, and the button.
      const s = asides.find((x) => x.c.id === w.id);
      const item = s ? setAsideItem(s.shownR, s.c, `<button class="ghost anyway design-too" data-id="${esc(w.id)}">${esc(button.label)}</button>`) : '';
      return `<div class="more-card">${missing ? `<p class="hint">${esc(missing)}</p>` : ''}<ul class="set-aside-one">${item}</ul></div>`;
    }
    return `<div class="more-card">${missing ? `<p class="hint">${esc(missing)}</p>` : ''}${cardRowHtml(w, cardText(run, w), button)}</div>`;
  });
  const fold = waiting.length
    ? `<details class="rejected"><summary>${esc(tn('cards.setAside', waiting.length))}</summary><p class="hint">${esc(t('more.anywayHint'))}</p><ul>${waiting
        .map((s) => setAsideItem(s.shownR, s.c, `<button class="ghost anyway design-too" data-id="${esc(s.c.id)}">${esc(t('card.designAnyway'))}</button>`))
        .join('')}</ul></details>`
    : '';
  return `
  <section class="more">
    <div class="stage-head"><h2>${esc(t('more.title'))}</h2><p>${esc(t('more.text'))}</p></div>
    ${items.join('')}
    ${fold}
  </section>`;
}

/** The coding agent a run's prompt goes to, as the catalogs' {agent} and {command} (CODING_AGENT in types.ts). */
export const agentVars = (backend: BackendId): { agent: string; command: string } => ({ agent: CODING_AGENT[backend].name, command: CODING_AGENT[backend].command });

/** The five kinds of handoff. What each is called on the Done view is in the catalogs (`handoff.<kind>.*`). */
const HANDOFF_KINDS: HandoffKind[] = ['code', 'play', 'revision', 'plan', 'protocol'];

/** A design's handoff: the first design's (no cardId, with the kind switch) or an extra's (its buttons carry the card). */
export function handoffHtml(run: RunRecord, d: DesignView): string {
  if (!d.handoff) return '';
  const kind: HandoffKind = d.handoffKind ?? 'code';
  const card = esc(d.cardId ?? '');
  const agent = agentVars(run.backend);
  // The line under the handoff: how to use it, that other coding agents take it too, and why it stays in English.
  // What Open documents writes is on the button's hover, and the other cards have their own heading below.
  const under = [
    t(`handoff.${kind}.howHtml` satisfies MsgKey, { command: esc(agent.command) }),
    kind === 'code' ? esc(t('handoff.anyAgent')) : '',
    kind === 'code' && d.designTranslated ? esc(t('handoff.stayEnglish')) : '',
  ]
    .filter(Boolean)
    .join(' ');
  // Folded under its buttons, showing its first lines: it is there to be copied more than read on screen.
  const peek = d.handoff.replace(/^\s+/, '').split('\n').slice(0, 4).join('\n').slice(0, 320);
  const body = kind === 'code' ? `<pre class="prompt">${esc(d.handoff)}</pre>` : `<div class="doc packet">${md(d.handoff)}</div>`;
  const matched = d.handoffLabel ? t('handoff.matchedHtml', { label: esc(d.handoffLabel) }) : kind === 'code' ? '' : esc(t('handoff.chosenByYou'));
  const others = HANDOFF_KINDS.filter((k) => k !== kind);
  // The kind switch rewrites the first design's handoff only.
  const switchLine = d.cardId
    ? matched ? `<p class="hint handoff-kind">${matched}</p>` : ''
    : `<p class="hint handoff-kind">${matched} ${t('handoff.switchHtml', { kinds: listOr(others.map((k) => `<button class="link handoff-switch" data-kind="${k}">${esc(t(`handoff.${k}.name` satisfies MsgKey, agent))}</button>`)) })}</p>`;
  return `
  <section class="handoff">
    <div class="handoff-head">
      <h2>${esc(t(`handoff.${kind}.heading` satisfies MsgKey, agent))}</h2>
      <div class="row wrap">
        <button class="primary btn-copy" data-card="${card}">${esc(t(`handoff.${kind}.copy` satisfies MsgKey))}</button>
        <button class="docs-btn btn-docs" title="${esc(t('docs.openTitle'))}">${folderIcon()}<span>${esc(t('docs.open'))}</span></button>
        <button class="ghost btn-export" data-card="${card}">${esc(t('handoff.export'))}</button>
      </div>
    </div>
    ${switchLine}
    ${d.handoffNote ? `<p class="handoff-note"><span class="k">${esc(t('handoff.noteFromWriter'))}</span> ${esc(d.handoffNote)}</p>` : ''}
    <details class="handoff-body"><summary><span class="handoff-peek">${esc(peek)}…</span><span class="handoff-toggle"><span class="show">${esc(t('handoff.showAll'))}</span><span class="hide">${esc(t('handoff.fold'))}</span></span></summary>${body}</details>
    <p class="hint">${under}</p>
    ${
      d.savedPaths?.length
        ? `<div class="saved">${d.savedPaths.map((p) => `<button class="show-file" data-path="${esc(p)}">${esc(p)}</button>`).join('')}</div>`
        : ''
    }
  </section>`;
}
