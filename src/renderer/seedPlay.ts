// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Something to play with while waiting (2026-11-11, the author: "add something they can play with, drag and drop the
// icon, funny faces"): a strip with the seed standing on the ground. Pick it up and it gasps, let go and it falls and
// lands with a face; a click or Enter makes it pull another. It sits in one place only: at the bottom of the run
// screen while a step is at work, grown as far as the run. Nothing here is saved or sent anywhere, and it makes no sound.
// Since 2026-12-07 (the author: "more interactions and a better throwing, like it gains power etc, funny ones … don't
// swerve too much from it") it can be thrown over the page and bounces off the sides (seedPhysics.ts), lands by how
// hard it was thrown, charges a jump while held still, can be caught in the air for a juggling streak, dozes when left
// alone, giggles when rubbed, and does a roll on a double click.

import { buddy, type Face, type Growth } from './buddy';
import { t, tn, type MsgKey } from './i18n';
import { chargeLevel, jumpSpeed, powerOf, step, velocityFrom, type Body, type Bounds, type Power } from './seedPhysics';
import { esc } from './ui';

const SIZE = 46;
const LANDING: Face[] = ['dizzy', 'happy', 'love', 'tongue', 'grin'];
const CLICKS: Face[] = ['wink', 'tongue', 'grin', 'love', 'sleepy', 'happy', 'wow'];
/** How long untouched before it dozes off, and how hard a hit must be to hurt. */
const DOZE_MS = 25_000;
const BONK_SPEED = 900;
/** What the seed says with each face. */
const say = (face: Face): string => t(`seed.say.${face}` satisfies MsgKey);

/** The strip. `say` is what the seed says before anyone touches it. */
function seedPlayHtml(growth: Growth, say: string): string {
  return `<div class="seed-play" data-growth="${growth}">
    <span class="seed-toy" tabindex="0" role="button" aria-label="${esc(t('seed.aria'))}">${buddy(growth, 'idle', SIZE)}</span>
    <span class="seed-say">${esc(say)}</span>
  </div>`;
}

/**
 * Keeps one strip in `box` through every render of the screen around it, so a seed that is held or flying is not
 * replaced under the pointer; only its growth is redrawn. `growth` null takes the strip away.
 */
export function syncSeedPlay(box: HTMLElement, growth: Growth | null, say: string): void {
  box.classList.toggle('hidden', growth === null);
  if (growth === null) {
    box.innerHTML = '';
    return;
  }
  const play = box.querySelector<HTMLElement>('.seed-play');
  if (!play) {
    box.innerHTML = seedPlayHtml(growth, say);
    const toy = box.querySelector<HTMLElement>('.seed-toy');
    if (toy) armDoze(toy);
    return;
  }
  if (play.dataset.growth === String(growth)) return;
  play.dataset.growth = String(growth);
  const toy = play.querySelector<HTMLElement>('.seed-toy');
  if (toy) toy.innerHTML = buddy(growth, 'idle', SIZE, (toy.dataset.face as Face) || undefined);
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = <T,>(list: T[], not?: T): T => {
  const from = list.filter((x) => x !== not);
  return from[Math.floor(Math.random() * from.length)];
};

/** What one seed is doing: where it is, whether it flies, its juggling streak, and its timers. */
type Toy = {
  body: Body;
  raf: number;
  flying: boolean;
  power: Power;
  juggle: number;
  lastPoke: number;
  doze: number;
  dozing: boolean;
  rub: { x: number; dir: number; turns: number[]; quietUntil: number };
};
const toys = new WeakMap<HTMLElement, Toy>();
/** The longest juggling streak since the app opened; never saved. */
let bestJuggle = 0;

function stateOf(toy: HTMLElement): Toy {
  let s = toys.get(toy);
  if (!s) {
    s = { body: { x: 0, y: 0, vx: 0, vy: 0, angle: 0 }, raf: 0, flying: false, power: 'gentle', juggle: 0, lastPoke: 0, doze: 0, dozing: false, rub: { x: 0, dir: 0, turns: [], quietUntil: 0 } };
    toys.set(toy, s);
  }
  return s;
}

/** Where the seed stands now, from the page, in the strip's own coordinates. */
function readBody(toy: HTMLElement, play: HTMLElement): Body {
  const a = play.getBoundingClientRect();
  const r = toy.getBoundingClientRect();
  return { x: r.left - a.left, y: r.top - a.top, vx: 0, vy: 0, angle: 0 };
}

/** The room it flies in: the strip's width, its ground, and up to 280 px over the page above it. */
function boundsOf(play: HTMLElement): Bounds {
  const stage = document.getElementById('stage');
  const room = stage ? play.getBoundingClientRect().top - stage.getBoundingClientRect().top : 0;
  return { width: Math.max(0, play.clientWidth - SIZE), ground: play.clientHeight - SIZE, ceiling: -Math.min(280, Math.max(0, room - 40)) };
}

function place(toy: HTMLElement, b: Body): void {
  toy.style.left = `${b.x}px`;
  toy.style.top = `${b.y}px`;
  toy.style.setProperty('--spin', `${b.angle}deg`);
}

const timers = new WeakMap<HTMLElement, number>();

/** Puts on a face for `hold` ms (0: until the next one), saying its line or the one given. */
function wear(toy: HTMLElement, face: Face | null, hold = 1800, line?: string): void {
  const play = toy.closest<HTMLElement>('.seed-play');
  if (!play) return;
  const growth = Number(play.dataset.growth) as Growth;
  toy.innerHTML = buddy(growth, 'idle', SIZE, face ?? undefined);
  toy.dataset.face = face ?? '';
  const text = play.querySelector<HTMLElement>('.seed-say');
  if (text && (line || face)) text.textContent = line ?? say(face!);
  window.clearTimeout(timers.get(toy));
  if (face && hold > 0) timers.set(toy, window.setTimeout(() => wear(toy, null), hold));
}

function restart(toy: HTMLElement, cls: 'landed' | 'boing' | 'roll'): void {
  toy.classList.remove('landed', 'boing', 'roll');
  void toy.offsetWidth; // restart the animation
  toy.classList.add(cls);
}

/** Left alone long enough on the ground, it falls asleep. */
function armDoze(toy: HTMLElement): void {
  const s = stateOf(toy);
  window.clearTimeout(s.doze);
  s.doze = window.setTimeout(() => {
    if (!toy.isConnected || s.flying) return;
    s.dozing = true;
    toy.classList.add('dozing');
    wear(toy, 'sleepy', 0, t('seed.say.doze'));
  }, DOZE_MS);
}

function wake(toy: HTMLElement): void {
  const s = stateOf(toy);
  window.clearTimeout(s.doze);
  if (!s.dozing) return;
  s.dozing = false;
  toy.classList.remove('dozing');
  wear(toy, 'wow', 1400, t('seed.say.wake'));
}

/** A small burst of dots where it hit something. Plain circles: no spark shapes. */
function burst(toy: HTMLElement, play: HTMLElement): void {
  const b = stateOf(toy).body;
  const el = document.createElement('span');
  el.className = 'seed-burst';
  el.style.left = `${b.x + SIZE / 2}px`;
  el.style.top = `${b.y + SIZE / 2}px`;
  el.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
  play.appendChild(el);
  window.setTimeout(() => el.remove(), 650);
}

/** Lands on the ground with a face that says how it got there: the streak it ends, or how hard it was thrown. */
function land(toy: HTMLElement): void {
  const s = stateOf(toy);
  restart(toy, 'landed');
  if (s.juggle >= 2) {
    bestJuggle = Math.max(bestJuggle, s.juggle);
    wear(toy, 'grin', 2800, tn('seed.say.juggleEnd', s.juggle, { best: bestJuggle }));
  } else if (s.power === 'huge') {
    wear(toy, 'dizzy', 2400, t('seed.say.huge'));
  } else if (s.power === 'strong') {
    wear(toy, 'grin', 2000, t('seed.say.power'));
  } else {
    wear(toy, pick(LANDING));
  }
  s.juggle = 0;
  armDoze(toy);
}

/** Lets it fly from where it is with the speed in its body, until it settles on the ground. */
function fly(toy: HTMLElement, play: HTMLElement, power: Power, line?: string): void {
  const s = stateOf(toy);
  s.power = power;
  window.clearTimeout(s.doze);
  if (reducedMotion()) {
    s.body = { ...s.body, y: boundsOf(play).ground, vx: 0, vy: 0, angle: 0 };
    place(toy, s.body);
    land(toy);
    return;
  }
  s.flying = true;
  toy.classList.add('flying');
  toy.classList.toggle('zoom', power === 'huge');
  wear(toy, power === 'huge' ? 'cool' : 'wow', 0, line ?? (power === 'huge' ? say('cool') : undefined));
  let last = performance.now();
  let bonked = 0;
  const tick = (now: number): void => {
    if (!toy.isConnected || !s.flying) return;
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const r = step(s.body, dt, boundsOf(play));
    s.body = r.body;
    place(toy, r.body);
    if ((r.hit === 'wall' || r.hit === 'ceiling') && r.impact > BONK_SPEED && now - bonked > 400) {
      bonked = now;
      burst(toy, play);
      wear(toy, 'bonk', 0, t(r.hit === 'wall' ? 'seed.say.bonk' : 'seed.say.ceiling'));
    }
    if (r.hit === 'settled') {
      s.flying = false;
      toy.classList.remove('flying', 'zoom');
      land(toy);
      return;
    }
    s.raf = requestAnimationFrame(tick);
  };
  s.raf = requestAnimationFrame(tick);
}

/** Straight up with the power of a charge (0 to 1). */
function jump(toy: HTMLElement, play: HTMLElement, level: number): void {
  const s = stateOf(toy);
  s.body = { ...readBody(toy, play), vx: (Math.random() - 0.5) * 160, vy: jumpSpeed(level) };
  fly(toy, play, level >= 0.95 ? 'huge' : level >= 0.4 ? 'strong' : 'gentle', t('seed.say.launch'));
}

/** One listener for every strip on every screen, so a stage that is rebuilt needs nothing bound again. */
export function bindSeedPlay(): void {
  document.addEventListener('pointerdown', (ev) => {
    const toy = (ev.target as HTMLElement).closest<HTMLElement>('.seed-toy');
    const play = toy?.closest<HTMLElement>('.seed-play');
    if (!toy || !play || ev.button !== 0) return;
    ev.preventDefault();
    toy.setPointerCapture(ev.pointerId);
    const s = stateOf(toy);
    wake(toy);
    // Grabbed in the air: a catch, and the streak goes on.
    let caught = false;
    if (s.flying) {
      cancelAnimationFrame(s.raf);
      s.flying = false;
      toy.classList.remove('flying', 'zoom');
      s.juggle += 1;
      caught = true;
      wear(toy, 'happy', 0, s.juggle === 1 ? t('seed.say.catch') : t('seed.say.juggle', { n: s.juggle }));
    }
    const area = play.getBoundingClientRect();
    const start = toy.getBoundingClientRect();
    const dx = ev.clientX - start.left;
    const dy = ev.clientY - start.top;
    const samples = [{ t: ev.timeStamp, x: ev.clientX, y: ev.clientY }];
    let moved = false;
    // Held still, it charges a jump.
    let chargeStart = 0;
    let chargeTick = 0;
    const stopCharge = (): void => {
      window.clearTimeout(chargeWait);
      window.clearInterval(chargeTick);
      toy.classList.remove('charging');
      toy.style.removeProperty('--charge');
    };
    const chargeWait = caught
      ? 0
      : window.setTimeout(() => {
          if (reducedMotion()) return;
          chargeStart = performance.now();
          toy.classList.add('charging');
          let said = '';
          const update = (): void => {
            const level = chargeLevel(performance.now() - chargeStart);
            toy.style.setProperty('--charge', level.toFixed(2));
            const line = level >= 1 ? 'seed.say.chargeMax' : level >= 0.34 ? 'seed.say.chargeMore' : 'seed.say.charge';
            if (line !== said) {
              said = line;
              wear(toy, 'charge', 0, t(line));
            }
          };
          update();
          chargeTick = window.setInterval(update, 50);
        }, 250);
    const move = (e: PointerEvent): void => {
      samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
      if (samples.length > 12) samples.shift();
      if (!moved && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 4) return;
      if (!moved) {
        moved = true;
        stopCharge();
        chargeStart = 0;
        toy.classList.add('dragging');
        if (!caught) wear(toy, 'wow', 0);
      }
      const b = boundsOf(play);
      const x = Math.max(0, Math.min(b.width, e.clientX - area.left - dx));
      const y = Math.max(b.ceiling, Math.min(b.ground, e.clientY - area.top - dy));
      s.body = { x, y, vx: 0, vy: 0, angle: 0 };
      place(toy, s.body);
    };
    const up = (): void => {
      toy.removeEventListener('pointermove', move);
      toy.removeEventListener('pointerup', up);
      toy.removeEventListener('pointercancel', up);
      toy.classList.remove('dragging');
      const charged = chargeStart ? chargeLevel(performance.now() - chargeStart) : 0;
      stopCharge();
      if (moved) {
        // Let go, it flies on with the speed it was thrown at.
        const v = velocityFrom(samples);
        s.body = { ...s.body, vx: v.vx, vy: v.vy };
        fly(toy, play, powerOf(Math.hypot(v.vx, v.vy)));
      } else if (charged > 0) {
        jump(toy, play, charged);
      } else if (caught) {
        s.body = readBody(toy, play);
        fly(toy, play, 'gentle');
      } else {
        poke(toy);
      }
    };
    toy.addEventListener('pointermove', move);
    toy.addEventListener('pointerup', up);
    toy.addEventListener('pointercancel', up);
  });
  // Rubbed: the pointer going back and forth over it, not pressed.
  document.addEventListener('pointermove', (ev) => {
    if (ev.buttons !== 0) return;
    const toy = (ev.target as HTMLElement).closest?.<HTMLElement>('.seed-toy');
    if (!toy) return;
    const s = stateOf(toy);
    const now = ev.timeStamp;
    if (s.flying || now < s.rub.quietUntil) return;
    const dir = Math.sign(ev.clientX - s.rub.x);
    s.rub.x = ev.clientX;
    if (!dir) return;
    if (s.rub.dir && dir !== s.rub.dir) s.rub.turns = [...s.rub.turns.filter((x) => now - x < 1000), now];
    s.rub.dir = dir;
    if (s.rub.turns.length >= 4) {
      s.rub.turns = [];
      s.rub.quietUntil = now + 1500;
      wake(toy);
      restart(toy, 'boing');
      wear(toy, 'love', 2000, t('seed.say.rub'));
      armDoze(toy);
    }
  });
  document.addEventListener('keydown', (ev) => {
    const toy = (ev.target as HTMLElement).closest?.<HTMLElement>('.seed-toy');
    if (!toy) return;
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      wake(toy);
      poke(toy);
    } else if (ev.key === 'ArrowUp') {
      const play = toy.closest<HTMLElement>('.seed-play');
      if (!play || stateOf(toy).flying) return;
      ev.preventDefault();
      wake(toy);
      jump(toy, play, 0.5);
    }
  });
}

/**
 * For the self-check (--demo-seed): the strip on the screen in view, the seed held still in the air over the page in
 * its sunglasses, so a screenshot shows it flying without anyone throwing it. Nothing runs.
 */
export function demoSeed(box: HTMLElement): void {
  syncSeedPlay(box, 2, t('seed.waiting'));
  const toy = box.querySelector<HTMLElement>('.seed-toy');
  const play = box.querySelector<HTMLElement>('.seed-play');
  if (!toy || !play) return;
  const b = boundsOf(play);
  stateOf(toy).body = { x: b.width / 2, y: Math.max(b.ceiling, -150), vx: 0, vy: 0, angle: -14 };
  place(toy, stateOf(toy).body);
  toy.classList.add('flying', 'zoom');
  wear(toy, 'cool', 0);
}

/** A click or Enter: it bounces and pulls another face; two in quick succession and it does a roll. */
function poke(toy: HTMLElement): void {
  const s = stateOf(toy);
  const now = performance.now();
  if (now - s.lastPoke < 300 && !reducedMotion()) {
    s.lastPoke = 0;
    restart(toy, 'roll');
    wear(toy, 'dizzy', 2200, t('seed.say.roll'));
  } else {
    s.lastPoke = now;
    restart(toy, 'boing');
    wear(toy, pick(CLICKS, toy.dataset.face as Face));
  }
  armDoze(toy);
}
