// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
/**
 * Which handoff a finished design gets: a Claude Code prompt (code: software, video game), a playtest packet (play:
 * tabletop game, gamebook), a revision brief (revision: writing, handbook, teaching, game design), an action plan
 * (plan: business) or a study protocol (protocol: research). Decided from the `## Kind` line explore writes into the
 * brief, matched against explore's own labels (prompts/explore.md). The line's format is not fixed (the label may be
 * followed by a colon, a dash or a sentence, in any case, in bold), so the labels are searched for as whole words
 * anywhere in it, and the earliest wins. A line with no label (a bare `mixed`, anything unrecognised) or a brief
 * without the heading falls back to `code`, the handoff the app always wrote; the person can switch kinds from the
 * Done view.
 */
import type { HandoffKind } from './types';

const LABELS: [string, HandoffKind][] = [
  ['video game', 'code'],
  ['software', 'code'],
  ['gamebook', 'play'],
  ['tabletop game', 'play'],
  ['game design', 'revision'],
  ['writing', 'revision'],
  ['handbook', 'revision'],
  ['teaching', 'revision'],
  ['business', 'plan'],
  ['research', 'protocol'],
];

/** The prompt file (without .md) each kind runs as the handoff step. */
export const HANDOFF_FILE: Record<HandoffKind, string> = {
  code: 'handoff',
  play: 'handoff_play',
  revision: 'handoff_revision',
  plan: 'handoff_plan',
  protocol: 'handoff_protocol',
};

/** Every kind, for validating a switch request (a plain list, so the typecheck does not catch a missing one). */
export const HANDOFF_KINDS: HandoffKind[] = ['code', 'play', 'revision', 'plan', 'protocol'];

/** How each kind is saved: the file ending beside *.design.md, and its heading in an exported file. */
export const HANDOFF_SAVE: Record<HandoffKind, { suffix: string; heading: string }> = {
  code: { suffix: '.prompt.md', heading: 'Coding prompt' },
  play: { suffix: '.playtest.md', heading: 'Playtest packet' },
  revision: { suffix: '.revision.md', heading: 'Revision brief' },
  plan: { suffix: '.plan.md', heading: 'Action plan' },
  protocol: { suffix: '.protocol.md', heading: 'Study protocol' },
};

/** The kind of handoff for a brief, and the label it matched (for "Matched to: Gamebook"), if any. */
export function handoffKindOf(brief: string | undefined): { kind: HandoffKind; label?: string } {
  const m = /^##\s*Kind\s*$\s*^(.*\S.*)$/im.exec(brief ?? '');
  if (!m) return { kind: 'code' };
  const line = ` ${m[1].toLowerCase().replace(/[^a-z]+/g, ' ')} `;
  // The label explore names first wins: the evidence that follows it may mention other kinds ("tabletop game, no software").
  let best: { at: number; label: string; kind: HandoffKind } | null = null;
  for (const [label, kind] of LABELS) {
    const at = line.search(new RegExp(` ${label}s? `));
    if (at >= 0 && (!best || at < best.at)) best = { at, label, kind };
  }
  return best ? { kind: best.kind, label: best.label[0].toUpperCase() + best.label.slice(1) } : { kind: 'code' };
}
