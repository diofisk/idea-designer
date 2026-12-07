// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// JSON Schema (draft-07) definitions for the structured steps.
// Every object closes with additionalProperties: false and lists all of its properties as required:
// Claude's validator accepts that, and Codex's strict output mode demands it.

const str = { type: 'string' };
const score = { type: 'number' };
const strings = { type: 'array', items: str };

const candidate = {
  type: 'object',
  properties: {
    id: str,
    title: str,
    surface: str,
    use: str,
    payoff: str,
    mechanism: str,
    leans_on: { type: 'array', items: str },
    delight_moment: str,
    risk: str,
  },
  required: ['id', 'title', 'surface', 'use', 'payoff', 'mechanism', 'leans_on', 'delight_moment', 'risk'],
  additionalProperties: false,
};

export const CANDIDATES_SCHEMA = {
  type: 'object',
  properties: {
    candidates: { type: 'array', items: candidate },
  },
  required: ['candidates'],
  additionalProperties: false,
};

const SCORES = ['native', 'worth', 'surface', 'mechanism', 'delight', 'buildable', 'depth'];
const HOLD_SCORES = ['seed', 'character'];

const rejectedList = {
  type: 'array',
  items: {
    type: 'object',
    properties: { id: str, title: str, summary: str, reason: str },
    required: ['id', 'title', 'summary', 'reason'],
    additionalProperties: false,
  },
};

/**
 * The judge's own set-aside list: every entry also says what would have to exist in the project for its reason to
 * stop holding (`blocker`, an empty string when the reason is about the idea itself). The translated list keeps the
 * four readable fields only, since translateCards() never sends the blocker.
 */
const verdictRejectedList = {
  type: 'array',
  items: {
    type: 'object',
    properties: { id: str, title: str, summary: str, reason: str, blocker: str },
    required: ['id', 'title', 'summary', 'reason', 'blocker'],
    additionalProperties: false,
  },
};

/** An object schema whose every property is required, closed to anything else. */
function closed(properties: Record<string, object>) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

/**
 * The judge's verdict. A winner carries only what the judge adds (its title, which it may rewrite, the scores, the
 * verdict, what must be gotten right); the rest of the card is the candidate's, joined in by the pipeline. A run that
 * holds ideas to the seed (`holdToSeed`) also scores `seed` and `character`, and lists the seed's conditions and the
 * work's pillars it checked them against. A run whose pool holds ideas brought back from earlier set-aside lists
 * (`returning`) also gets `now_true` on each winner.
 */
export function verdictSchema(hold = false, returning = false) {
  const scoreKeys = hold ? [...SCORES, ...HOLD_SCORES] : SCORES;
  const winner = closed({
    id: str,
    title: str,
    scores: closed(Object.fromEntries(scoreKeys.map((k) => [k, score]))),
    verdict: str,
    must_get_right: str,
    recurs: { type: 'boolean' },
    ...(returning ? { now_true: str } : {}),
  });
  return closed({
    winners: { type: 'array', items: winner },
    rejected: verdictRejectedList,
    ...(hold ? { seed_conditions: strings, pillars: strings } : {}),
  });
}

/** The cards' readable text in another language. Ids come back unchanged so each card can be matched. */
export function cardsTranslationSchema(hold = false) {
  const winner = closed({
    id: str,
    title: str,
    surface: str,
    use: str,
    payoff: str,
    mechanism: str,
    delight_moment: str,
    verdict: str,
    must_get_right: str,
    // Always present here: translateCards() sends '' when a card has nothing to translate.
    now_true: str,
  });
  return closed({
    winners: { type: 'array', items: winner },
    rejected: rejectedList,
    ...(hold ? { seed_conditions: strings, pillars: strings } : {}),
  });
}
