// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// How the seed toy flies (seedPlay.ts): gravity, the walls of its strip, a ceiling above it, bounces on the ground,
// and how hard a throw or a charged jump was. No DOM here, so the tests can run it.

/** Where the seed is and how it moves: px and px/s, from the strip's top-left corner. `angle` in degrees. */
export type Body = { x: number; y: number; vx: number; vy: number; angle: number };
/** The room it flies in: the strip's width minus the seed, the ground's top, and how far above the strip it may go (negative). */
export type Bounds = { width: number; ground: number; ceiling: number };
export type Hit = 'wall' | 'ceiling' | 'bounce' | 'settled' | null;
export type Power = 'gentle' | 'strong' | 'huge';

const GRAVITY = 2400;
const WALL_KEEP = 0.6;
const CEILING_KEEP = 0.5;
const BOUNCE_KEEP = 0.45;
const BOUNCE_MIN = 350;
const GROUND_FRICTION = 0.8;
const MAX_SPEED = 2600;

/** One tick. `impact` is the speed it hit something with, which decides whether it says ow. */
export function step(b: Body, dt: number, bounds: Bounds): { body: Body; hit: Hit; impact: number } {
  let { x, y, vx, vy, angle } = b;
  vy += GRAVITY * dt;
  x += vx * dt;
  y += vy * dt;
  angle += vx * dt * 0.6;
  let hit: Hit = null;
  let impact = 0;
  if (x < 0 || x > bounds.width) {
    x = x < 0 ? 0 : bounds.width;
    impact = Math.abs(vx);
    vx = -vx * WALL_KEEP;
    hit = 'wall';
  }
  if (y < bounds.ceiling) {
    y = bounds.ceiling;
    impact = Math.max(impact, Math.abs(vy));
    vy = Math.abs(vy) * CEILING_KEEP;
    hit = 'ceiling';
  }
  if (y >= bounds.ground) {
    y = bounds.ground;
    if (vy > BOUNCE_MIN) {
      impact = Math.max(impact, vy);
      vy = -vy * BOUNCE_KEEP;
      vx *= GROUND_FRICTION;
      hit = 'bounce';
    } else {
      return { body: { x, y, vx: 0, vy: 0, angle: 0 }, hit: 'settled', impact: vy };
    }
  }
  return { body: { x, y, vx, vy, angle }, hit, impact };
}

/** The speed of a throw from the pointer's last moves (time in ms, position in px): what the last ~80 ms say. */
export function velocityFrom(samples: { t: number; x: number; y: number }[]): { vx: number; vy: number } {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const last = samples[samples.length - 1];
  const first = samples.find((s) => last.t - s.t <= 80) ?? samples[0];
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) return { vx: 0, vy: 0 };
  let vx = (last.x - first.x) / dt;
  let vy = (last.y - first.y) / dt;
  const speed = Math.hypot(vx, vy);
  if (speed > MAX_SPEED) {
    vx *= MAX_SPEED / speed;
    vy *= MAX_SPEED / speed;
  }
  return { vx, vy };
}

/** How hard a throw was, which decides how it lands. */
export function powerOf(speed: number): Power {
  return speed >= 1600 ? 'huge' : speed >= 700 ? 'strong' : 'gentle';
}

/** How charged a held seed is, from 0 to 1 over a second and a half. */
export function chargeLevel(heldMs: number): number {
  return Math.max(0, Math.min(1, heldMs / 1500));
}

/** The jump a charge buys: straight up, harder the longer it was held. */
export function jumpSpeed(level: number): number {
  return -(600 + 1500 * Math.max(0, Math.min(1, level)));
}
