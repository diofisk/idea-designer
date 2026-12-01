// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Something to play with while waiting (2026-11-11, the author: "add something they can play with, drag and drop the
// icon, funny faces"): a strip with the seed standing on the ground. Pick it up and it gasps, let go and it falls and
// lands with a face; a click or Enter makes it pull another. It sits in one place only: at the bottom of the run
// screen while a step is at work, grown as far as the run. Nothing here is saved or sent anywhere, and it makes no sound.

import { buddy, type Face, type Growth } from './buddy';
import { t, type MsgKey } from './i18n';
import { esc } from './ui';

const SIZE = 46;
const LANDING: Face[] = ['dizzy', 'happy', 'love', 'tongue', 'grin'];
const CLICKS: Face[] = ['wink', 'tongue', 'grin', 'love', 'sleepy', 'happy', 'wow'];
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
 * Keeps one strip in `box` through every render of the screen around it, so a seed that is held or falling is not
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

const timers = new WeakMap<HTMLElement, number>();

function wear(toy: HTMLElement, face: Face | null, hold = 1800): void {
  const play = toy.closest<HTMLElement>('.seed-play');
  if (!play) return;
  const growth = Number(play.dataset.growth) as Growth;
  toy.innerHTML = buddy(growth, 'idle', SIZE, face ?? undefined);
  toy.dataset.face = face ?? '';
  const line = play.querySelector<HTMLElement>('.seed-say');
  if (face && line) line.textContent = say(face);
  window.clearTimeout(timers.get(toy));
  if (face && hold > 0) timers.set(toy, window.setTimeout(() => wear(toy, null), hold));
}

function bounce(toy: HTMLElement, cls: 'landed' | 'boing'): void {
  toy.classList.remove('landed', 'boing');
  void toy.offsetWidth; // restart the animation
  toy.classList.add(cls);
}

/** One listener for every strip on every screen, so a stage that is rebuilt needs nothing bound again. */
export function bindSeedPlay(): void {
  document.addEventListener('pointerdown', (ev) => {
    const toy = (ev.target as HTMLElement).closest<HTMLElement>('.seed-toy');
    const play = toy?.closest<HTMLElement>('.seed-play');
    if (!toy || !play || ev.button !== 0) return;
    ev.preventDefault();
    toy.setPointerCapture(ev.pointerId);
    const area = play.getBoundingClientRect();
    const start = toy.getBoundingClientRect();
    const dx = ev.clientX - start.left;
    const dy = ev.clientY - start.top;
    let moved = false;
    toy.style.transition = 'none';
    const move = (e: PointerEvent): void => {
      if (!moved && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 4) return;
      if (!moved) {
        moved = true;
        toy.classList.add('dragging');
        wear(toy, 'wow', 0);
      }
      const x = Math.max(0, Math.min(area.width - SIZE, e.clientX - area.left - dx));
      const y = Math.max(0, Math.min(area.height - SIZE, e.clientY - area.top - dy));
      toy.style.left = `${x}px`;
      toy.style.top = `${y}px`;
    };
    const up = (): void => {
      toy.removeEventListener('pointermove', move);
      toy.removeEventListener('pointerup', up);
      toy.removeEventListener('pointercancel', up);
      toy.classList.remove('dragging');
      if (!moved) {
        poke(toy);
        return;
      }
      // Let go, it falls back to the ground and lands with a face.
      const ground = play.clientHeight - SIZE;
      const land = (): void => {
        bounce(toy, 'landed');
        wear(toy, pick(LANDING));
      };
      if (reducedMotion()) {
        toy.style.top = `${ground}px`;
        land();
        return;
      }
      toy.style.transition = 'top 0.32s cubic-bezier(0.5, 0, 1, 0.6)';
      toy.style.top = `${ground}px`;
      window.setTimeout(land, 320);
    };
    toy.addEventListener('pointermove', move);
    toy.addEventListener('pointerup', up);
    toy.addEventListener('pointercancel', up);
  });
  document.addEventListener('keydown', (ev) => {
    const toy = (ev.target as HTMLElement).closest?.<HTMLElement>('.seed-toy');
    if (!toy || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault();
    poke(toy);
  });
}

/** A click or Enter: it bounces and pulls another face. */
function poke(toy: HTMLElement): void {
  bounce(toy, 'boing');
  wear(toy, pick(CLICKS, toy.dataset.face as Face));
}
