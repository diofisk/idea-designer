// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Markup of the cards screen: the three cards, what the judge held them to, and the ideas set aside.

import type { Candidate, CardText, Rejected, RunRecord, Winner } from '../main/types';
import { HOLD_SCORE_KEYS, SCORE_KEYS, setAsideCandidate } from '../main/types';
import { t, tn, quoted, type MsgKey } from './i18n';
import { translating, langToggle, reconveneBanner, reusedBriefBanner, briefBox, turnHead } from './runHtml';
import { esc } from './ui';

/** The card's readable text: the translation when the run has one, otherwise the English card. */
export function cardText(run: RunRecord, w: Winner): CardText {
  return (translating(run) && run.verdictTranslated?.winners.find((t) => t.id === w.id)) || w;
}

/** The judge's entry as the person reads it: the translation when there is one, matched by id. */
function shownRejected(run: RunRecord, r: Rejected): Rejected {
  return (translating(run) && run.verdictTranslated?.rejected.find((t) => t.id === r.id)) || r;
}

/**
 * The set-aside ideas the app can design anyway: each judge entry that resolves to a candidate (setAsideCandidate),
 * once per candidate. `r` is the English entry, `shownR` what the person reads.
 */
export function setAsideList(run: RunRecord): { r: Rejected; shownR: Rejected; c: Candidate }[] {
  const seen = new Set<string>();
  const out: { r: Rejected; shownR: Rejected; c: Candidate }[] = [];
  for (const r of run.verdict?.rejected ?? []) {
    const c = setAsideCandidate(run, r);
    if (!c || seen.has(c.id)) continue;
    seen.add(c.id);
    out.push({ r, shownR: shownRejected(run, r), c });
  }
  return out;
}

/** A set-aside entry as a list item: what it was, why it lost, and optionally a button. */
export function setAsideItem(r: Rejected, c: Candidate | undefined, button = ''): string {
  // Runs saved before the judge wrote summaries fall back to the candidate's own plain description.
  const summary = r.summary?.trim() || c?.use || c?.surface || '';
  return `<li><b>${esc(r.title)}</b>${summary ? `<p class="rej-summary">${esc(summary)}</p>` : ''}<p class="rej-reason"><span>${esc(t('card.whySetAside'))}</span> ${esc(r.reason)}</p>${button}</li>`;
}

/** A card's title as the person reads it, for the judge's cards and for set-aside ideas alike. */
export function cardTitle(run: RunRecord, card: Winner): string {
  if (!card.setAsideBecause) return cardText(run, card).title;
  return setAsideList(run).find((s) => s.c.id === card.id)?.shownR.title ?? card.title;
}

/** The score bars of a card: the seven lines, plus seed and character on runs that held ideas to the seed. */
function scoresHtml(w: Winner): string {
  const keys = [...SCORE_KEYS, ...HOLD_SCORE_KEYS.filter((k) => typeof w.scores?.[k] === 'number')];
  return `<div class="scores">${keys.map((k) => {
    const v = Math.max(0, Math.min(5, Number(w.scores?.[k]) || 0));
    const name = esc(t(`score.${k}` satisfies MsgKey));
    return `<div class="score" title="${name}: ${v}/5"><span>${name}</span><div class="bar"><i style="width:${(v / 5) * 100}%"></i></div></div>`;
  }).join('')}</div>`;
}

/** What a card keeps folded: why someone would want it, the moment it pays off, and the builder's part. */
function moreAboutHtml(w: Winner, c: CardText, lead = ''): string {
  return `<details class="how">
      <summary>${esc(t('card.more'))}</summary>
      ${lead}
      ${c.payoff ? `<div class="kv"><span class="k">${esc(t('card.whyWant'))}</span><p>${esc(c.payoff)}</p></div>` : ''}
      ${c.delight_moment ? `<div class="kv"><span class="k">${esc(t('card.moment'))}</span><p>${esc(c.delight_moment)}</p></div>` : ''}
      <div class="kv"><span class="k">${esc(t('card.underneath'))}</span><p>${esc(c.mechanism)}</p></div>
      <div class="chips">${(w.leans_on ?? []).slice(0, 8).map((l) => `<span class="chip">${esc(l)}</span>`).join('')}</div>
      ${c.must_get_right ? `<p class="must"><span class="k">${esc(t('card.mustGetRight'))}</span> ${esc(c.must_get_right)}</p>` : ''}
    </details>`;
}

/**
 * The card shows what the idea is and why the judge picked it: title, surface, use, scores, verdict. The rest (why
 * someone would want it, the moment, the mechanism, files, must-get-right) waits behind "More about it". Runs from
 * before 2026-11 have no `use`, `payoff`, `worth` or `recurs`, so each is optional here.
 */
export function cardHtml(w: Winner, i: number, c: CardText, button: { label: string; cls: string } = { label: t('card.designThis'), cls: 'choose' }): string {
  // seed and character appear only on runs that held ideas to the seed.
  const keys = [...SCORE_KEYS, ...HOLD_SCORE_KEYS.filter((k) => typeof w.scores?.[k] === 'number')];
  const scored = keys.filter((k) => typeof w.scores?.[k] === 'number');
  const total = scored.reduce((a, k) => a + (Number(w.scores?.[k]) || 0), 0);
  return `
  <article class="card">
    <div class="card-top"><span class="rank">${i + 1}</span><span class="card-meta">${
      w.setAside
        ? `<span class="recurs" title="${esc(t('card.setAsideBeforeTitle', { date: w.setAside.on, seed: w.setAside.idea }))}">${esc(t('card.setAsideBefore'))}</span>`
        : w.sample === 0
        ? `<span class="recurs" title="${esc(t(w.recurs ? 'card.confirmedAgainTitle' : 'card.chosenBeforeTitle'))}">${esc(t(w.recurs ? 'card.confirmedAgain' : 'card.chosenBefore'))}</span>`
        : w.recurs
          ? `<span class="recurs" title="${esc(t('card.cameUpTwiceTitle'))}">${esc(t('card.cameUpTwice'))}</span>`
          : ''
    }<span>${total}/${scored.length * 5}</span></span></div>
    <h3>${esc(c.title)}</h3>
    <p class="surface">${esc(c.surface)}</p>
    ${
      w.setAside
        ? `<div class="kv"><span class="k">${esc(t('card.setAsideOn', { date: w.setAside.on }))}</span><p>${esc(quoted(w.setAside.reason))}</p><p><b>${esc(t('card.now'))}</b> ${esc(c.now_true || w.now_true || t('card.noChangeSaid'))}</p></div>`
        : ''
    }
    ${c.use ? `<p class="use">${esc(c.use)}</p>` : ''}
    ${scoresHtml(w)}
    ${c.verdict ? `<p class="verdict">${esc(c.verdict)}</p>` : ''}
    ${moreAboutHtml(w, c)}
    <button class="primary ${button.cls}" data-id="${esc(w.id)}">${esc(button.label)}</button>
  </article>`;
}

/**
 * One of the other cards under a finished design: a row with its title, what the person sees and the button; what it
 * is like to have it, the scores and the verdict wait in the same fold as on the cards screen.
 */
export function cardRowHtml(w: Winner, c: CardText, button: { label: string; cls: string }): string {
  const lead = `${c.use ? `<p class="use">${esc(c.use)}</p>` : ''}${scoresHtml(w)}${c.verdict ? `<p class="verdict">${esc(c.verdict)}</p>` : ''}`;
  return `
  <article class="card-row">
    <div class="card-row-head">
      <div><h3>${esc(c.title)}</h3><p class="surface">${esc(c.surface)}</p></div>
      <button class="primary ${button.cls}" data-id="${esc(w.id)}">${esc(button.label)}</button>
    </div>
    ${moreAboutHtml(w, c, lead)}
  </article>`;
}

/** On a run that held ideas to the seed: the seed's conditions and the work's pillars the judge checked every card against. */
function heldToHtml(run: RunRecord): string {
  const v = run.verdict;
  if (!v?.seed_conditions?.length && !v?.pillars?.length) return '';
  const shown = translating(run) ? run.verdictTranslated : undefined;
  const conditions = shown?.seed_conditions?.length ? shown.seed_conditions : (v.seed_conditions ?? []);
  const pillars = shown?.pillars?.length ? shown.pillars : (v.pillars ?? []);
  const list = (items: string[]) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  return `<div class="held">
    ${conditions.length ? `<div><span class="k">${esc(t('held.seed'))}</span>${list(conditions)}</div>` : ''}
    ${pillars.length ? `<div><span class="k">${esc(t('held.character'))}</span>${list(pillars)}</div>` : ''}
  </div>`;
}

/**
 * The cards as a document (Cards.md beside the design): the three cards, then the ideas set aside, as the person reads
 * them on screen. The window writes it because it has the cards in the person's language and the words around them.
 */
export function cardsMarkdown(run: RunRecord): string {
  const v = run.verdict;
  if (!v) return '';
  const one = (w: Winner, i: number): string => {
    const c = cardText(run, w);
    const keys = [...SCORE_KEYS, ...HOLD_SCORE_KEYS].filter((k) => typeof w.scores?.[k] === 'number');
    return [
      `## ${i + 1}. ${c.title}${w.id === run.chosenId ? ` · ${t('status.done')}` : ''}`,
      c.surface,
      c.use ?? '',
      c.payoff ? `**${t('card.whyWant')}:** ${c.payoff}` : '',
      `**${t('card.moment')}:** ${c.delight_moment}`,
      keys.length ? keys.map((k) => `${t(`score.${k}` satisfies MsgKey)} ${w.scores?.[k]}/5`).join(' · ') : '',
      c.verdict ? `*${c.verdict}*` : '',
      `**${t('card.underneath')}:** ${c.mechanism}`,
      `**${t('card.mustGetRight')}:** ${c.must_get_right}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  };
  const aside = setAsideList(run);
  const rejected = aside.length
    ? [`## ${tn('cards.setAside', aside.length)}`, ...aside.map((s) => `- **${s.shownR.title}**${s.shownR.summary ? `: ${s.shownR.summary}` : ''}\n  ${t('card.whySetAside')} ${s.shownR.reason}`)].join('\n\n')
    : '';
  return [`# ${t('cards.title')}`, ...v.winners.map(one), rejected].filter(Boolean).join('\n\n---\n\n');
}

export function cardsHtml(run: RunRecord): string {
  const v = run.verdict;
  if (!v) return '';
  const rejected = (v.rejected ?? []).map((r) => (translating(run) && run.verdictTranslated?.rejected.find((x) => x.id === r.id)) || r);
  const fresh = (run.candidates ?? []).filter((c) => c.sample !== 0);
  // From earlier runs: winners of this seed, and ideas set aside under any seed that came back.
  const returned = (run.candidates ?? []).filter((c) => c.setAside).length;
  const priors = (run.candidates ?? []).length - fresh.length - returned;
  const sessions = new Set(fresh.map((c) => c.sample ?? 1)).size;
  // Where the three came from, a sentence for each thing there is to say.
  const pool = [
    t('cards.pick'),
    fresh.length ? tn('cards.poolNew', fresh.length) : '',
    fresh.length && sessions > 1 ? tn('cards.poolSessions', sessions) : '',
    fresh.length && priors ? tn('cards.poolPriors', priors) : '',
    fresh.length && returned ? tn('cards.poolReturned', returned) : '',
    t('cards.asideBelow'),
  ]
    .filter(Boolean)
    .join(' ');
  // "Design this one anyway" on each entry that resolves to a candidate, once per candidate, only while picking.
  const anyway = new Map<number, Candidate>();
  if (run.status === 'awaiting_choice') {
    const seen = new Set<string>();
    v.rejected.forEach((r, i) => {
      const c = setAsideCandidate(run, r);
      if (c && !seen.has(c.id)) {
        seen.add(c.id);
        anyway.set(i, c);
      }
    });
  }
  return `
  ${reconveneBanner(run)}${reusedBriefBanner(run)}
  ${turnHead(run, t('cards.title'), pool)}
  ${langToggle(run, Boolean(run.verdictTranslated))}
  ${heldToHtml(run)}
  <div class="cards">${v.winners.map((w, i) => cardHtml(w, i, cardText(run, w))).join('')}</div>
  ${
    rejected.length
      ? `<details class="rejected"><summary>${esc(tn('cards.setAside', rejected.length))}</summary>${
          anyway.size ? `<p class="hint">${esc(t('cards.anywayHint'))}</p>` : ''
        }<ul>${rejected
          .map((r, i) => {
            // Each English entry resolves to its candidate; the displayed one may be the translation, matched by index.
            const cand = anyway.get(i);
            const c = cand ?? run.candidates?.find((x) => x.id === v.rejected[i]?.id);
            const button = cand ? `<button class="ghost anyway choose-anyway" data-id="${esc(cand.id)}">${esc(t('card.designAnyway'))}</button>` : '';
            return setAsideItem(r, c, button);
          })
          .join('')}</ul></details>`
      : ''
  }
  ${briefBox(run)}`;
}
