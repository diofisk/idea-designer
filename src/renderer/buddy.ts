// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The seed: the small character that stands for an idea on its way to a design. It is a seed on Home ("start with a
// small idea"), sprouts as a run reads and imagines, grows a second leaf while it judges and designs, and flowers
// when the design is done; a run that failed or was stopped droops. One drawing, used in the top bar, on Home, in
// Recent, in the run header and beside the step being worked on, so the same shape always means the same thing.
// Colours come from the theme (`.buddy` rules in styles.css); nothing here is an image file.

import type { RunStatus, StepId } from '../main/types';

/** How far along the plant is: 0 a seed, 1 a sprout, 2 two leaves, 3 in flower. */
export type Growth = 0 | 1 | 2 | 3;
export type Mood = 'idle' | 'working' | 'wilted';

const LEAF = 'M0 0 C0 -6 5 -9 11 -9 C11 -3 7 0 0 0 Z';

/** The faces the seed pulls when the person plays with it (`seedPlay.ts`); everywhere else it wears its plain face. */
export type Face = 'happy' | 'wow' | 'tongue' | 'wink' | 'dizzy' | 'love' | 'sleepy' | 'grin' | 'charge' | 'bonk' | 'cool';

const EYES = '<circle class="b-eye" cx="19" cy="33.5" r="2.1" /><circle class="b-eye" cx="29" cy="33.5" r="2.1" />';
const SMILE = '<path class="b-shut" d="M20.5 38.5 q3.5 2.6 7 0" />';
const HEART = (x: number): string => `<path class="b-heart" d="M${x} 36 l-2.7 -2.7 a1.55 1.55 0 0 1 2.7 -1.9 a1.55 1.55 0 0 1 2.7 1.9 z" />`;
const FACES: Record<Face, string> = {
  happy: `<path class="b-shut" d="M17 34.5 l2 -2.2 l2 2.2 M27 34.5 l2 -2.2 l2 2.2" />${SMILE}`,
  wow: '<circle class="b-eye" cx="19" cy="32.5" r="2.8" /><circle class="b-eye" cx="29" cy="32.5" r="2.8" /><ellipse class="b-eye" cx="24" cy="40" rx="1.8" ry="2.3" />',
  tongue: `${EYES}<path class="b-tongue" d="M24.2 38.4 v2.3 a1.9 1.9 0 0 0 3.8 0 v-2.3 z" /><path class="b-shut" d="M20 38.4 h9" />`,
  wink: `<path class="b-shut" d="M17 33.5 q2 1.6 4 0" /><circle class="b-eye" cx="29" cy="33.5" r="2.1" />${SMILE}`,
  dizzy: '<path class="b-shut" d="M17.5 32 l3 3 M20.5 32 l-3 3 M27.5 32 l3 3 M30.5 32 l-3 3" /><path class="b-shut" d="M19 40 q1.25 -1.6 2.5 0 t2.5 0 t2.5 0 t2.5 0" />',
  love: `${HEART(19)}${HEART(29)}${SMILE}`,
  sleepy: '<path class="b-shut" d="M17 33 q2 1.6 4 0 M27 33 q2 1.6 4 0" /><circle class="b-eye" cx="24" cy="39.5" r="1.2" />',
  grin: `${EYES}<path class="b-eye" d="M19.5 37.6 h9 a4.5 4.5 0 0 1 -9 0 z" />`,
  // Charging a jump: brows down, mouth set.
  charge: `<path class="b-shut" d="M16.2 29.8 l4.8 2 M31.8 29.8 l-4.8 2" />${EYES}<path class="b-shut" d="M21 39.2 h6" />`,
  // Hit a wall: > < and a small o.
  bonk: '<path class="b-shut" d="M17.5 31.5 l3 2 l-3 2 M30.5 31.5 l-3 2 l3 2" /><ellipse class="b-eye" cx="24" cy="39.6" rx="1.4" ry="1.7" />',
  // Thrown very hard: sunglasses and a smirk.
  cool: '<path class="b-eye" d="M15.4 30.8 h17.2 v1.4 h-17.2 z M15.7 32 h6.6 a3.3 3.3 0 0 1 -6.6 0 z M25.7 32 h6.6 a3.3 3.3 0 0 1 -6.6 0 z" /><path class="b-shut" d="M21 39 q3.2 1.4 6 -0.6" />',
};

export function buddy(growth: Growth, mood: Mood = 'idle', size = 28, face?: Face): string {
  const droop = mood === 'wilted' ? ' rotate(70)' : '';
  const top = growth === 3 ? 11 : 15;
  const parts: string[] = [];
  // Even the seed shows the tip of what is coming; without it the shape reads as a blob.
  if (growth === 0) parts.push('<path class="b-stem" d="M24 23 V18.5" />');
  if (growth >= 1) {
    parts.push(`<path class="b-stem" d="M24 23 V${top}" />`);
    parts.push(`<path class="b-leaf b-leaf-r" d="${LEAF}" transform="translate(24 ${top + 3})${droop}" />`);
  }
  if (growth >= 2) parts.push(`<path class="b-leaf b-leaf-l" d="${LEAF}" transform="translate(24 ${top + 5}) scale(-1 1)${droop}" />`);
  if (growth === 3 && mood !== 'wilted') parts.push('<path class="b-flower" d="M24 1 L26 6.5 L31.5 8.5 L26 10.5 L24 16 L22 10.5 L16.5 8.5 L22 6.5 Z" />');
  const eyes = face ? FACES[face] : mood === 'wilted' ? '<path class="b-shut" d="M17 34 h4 M27 34 h4" />' : EYES;
  return `<svg class="buddy ${mood}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${parts.join('')}<path class="b-body" d="M24 46 C13.5 46 8 40 8 33 C8 26.5 14 22 24 22 C34 22 40 26.5 40 33 C40 40 34.5 46 24 46 Z" />${eyes}</svg>`;
}

const STEP_GROWTH: Record<StepId, Growth> = { explore: 1, focus: 1, translate_brief: 1, diverge: 1, judge: 2, translate_cards: 2, expand: 2, handoff: 2, translate: 2 };

/** The plant for a run: how far it got, and whether it is at work, resting or stopped short. */
export function runBuddy(run: { status: RunStatus; step?: StepId | null; brief?: string; verdict?: unknown; readingOnly?: boolean }, working: boolean, size = 28): string {
  // A flower means a design; a run that only read the project stays a sprout.
  if (run.status === 'done') return buddy(run.readingOnly ? 1 : 3, 'idle', size);
  const reached: Growth = run.verdict ? 2 : run.brief ? 1 : 0;
  if (run.status === 'failed' || run.status === 'cancelled') return buddy(Math.max(reached, 1) as Growth, 'wilted', size);
  if (run.status === 'awaiting_choice') return buddy(2, 'idle', size);
  if (run.status === 'awaiting_brief') return buddy(1, 'idle', size);
  const growth = run.step ? (Math.max(STEP_GROWTH[run.step], reached) as Growth) : reached;
  return buddy(growth, working ? 'working' : 'idle', size);
}

/** How grown the seed is while a step works: what the step has reached, or what the run already had. */
export function stepGrowth(step: StepId, run?: { brief?: string; verdict?: unknown } | null): Growth {
  const reached: Growth = run?.verdict ? 2 : run?.brief ? 1 : 0;
  return Math.max(STEP_GROWTH[step], reached) as Growth;
}

/** Recent has only the status of a run, not how far it got. */
export function statusBuddy(status: RunStatus, size = 20): string {
  if (status === 'done') return buddy(3, 'idle', size);
  if (status === 'failed' || status === 'cancelled') return buddy(1, 'wilted', size);
  if (status === 'awaiting_choice') return buddy(2, 'idle', size);
  return buddy(1, 'idle', size);
}
