// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargeLevel, jumpSpeed, powerOf, step, velocityFrom, type Body, type Bounds } from '../src/renderer/seedPhysics';

const room: Bounds = { width: 600, ground: 24, ceiling: -200 };
const dt = 1 / 60;

/** Runs the body until it settles, or gives up after ten seconds of flight. */
function flyOut(start: Body, bounds = room): { body: Body; ticks: number; hits: string[] } {
  let body = start;
  const hits: string[] = [];
  for (let ticks = 1; ticks <= 600; ticks++) {
    const r = step(body, dt, bounds);
    body = r.body;
    if (r.hit) hits.push(r.hit);
    if (r.hit === 'settled') return { body, ticks, hits };
  }
  return { body, ticks: Infinity, hits };
}

test('a seed let go in the air falls and settles on the ground, upright and still', () => {
  const { body, ticks } = flyOut({ x: 100, y: -150, vx: 0, vy: 0, angle: 0 });
  assert.ok(ticks < 600);
  assert.equal(body.y, room.ground);
  assert.deepEqual([body.vx, body.vy, body.angle], [0, 0, 0]);
});

test('a hard throw bounces off the walls and the ground, loses speed, and still settles inside the room', () => {
  const { body, ticks, hits } = flyOut({ x: 300, y: 0, vx: 2600, vy: -1800, angle: 0 });
  assert.ok(ticks < 600, 'it settles');
  assert.ok(hits.includes('wall'));
  assert.ok(hits.includes('bounce'));
  assert.ok(body.x >= 0 && body.x <= room.width);
});

test('a wall sends it back slower, and the ceiling holds', () => {
  const wall = step({ x: 598, y: 0, vx: 1000, vy: 0, angle: 0 }, dt, room);
  assert.equal(wall.hit, 'wall');
  assert.equal(wall.body.x, room.width);
  assert.ok(wall.body.vx < 0 && Math.abs(wall.body.vx) < 1000);
  assert.equal(wall.impact, 1000);
  const roof = step({ x: 100, y: -199, vx: 0, vy: -2000, angle: 0 }, dt, room);
  assert.equal(roof.hit, 'ceiling');
  assert.equal(roof.body.y, room.ceiling);
  assert.ok(roof.body.vy > 0);
});

test('a throw speed comes from the last moves of the pointer, and has a limit', () => {
  assert.deepEqual(velocityFrom([{ t: 0, x: 0, y: 0 }]), { vx: 0, vy: 0 });
  const v = velocityFrom([{ t: 0, x: 0, y: 0 }, { t: 100, x: 10, y: 0 }, { t: 150, x: 60, y: -25 }]);
  // Only the last 80 ms count: from t=100 to t=150, 50 px right and 25 px up.
  assert.ok(Math.abs(v.vx - 1000) < 1e-9);
  assert.ok(Math.abs(v.vy - -500) < 1e-9);
  const fast = velocityFrom([{ t: 0, x: 0, y: 0 }, { t: 10, x: 500, y: 0 }]);
  assert.ok(Math.hypot(fast.vx, fast.vy) <= 2600 + 1e-9);
});

test('power, charge and jump follow their thresholds', () => {
  assert.equal(powerOf(300), 'gentle');
  assert.equal(powerOf(700), 'strong');
  assert.equal(powerOf(1600), 'huge');
  assert.equal(chargeLevel(-5), 0);
  assert.equal(chargeLevel(750), 0.5);
  assert.equal(chargeLevel(9000), 1);
  assert.equal(jumpSpeed(0), -600);
  assert.equal(jumpSpeed(1), -2100);
  assert.equal(jumpSpeed(3), -2100);
});
