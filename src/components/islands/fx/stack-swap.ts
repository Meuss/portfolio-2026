/**
 * Stack swap: the hero's deck on phones and tablets (the 3D one, wall-swap.ts,
 * starts at 1024px). The front card drops away and fades while the ones behind
 * step forward, then it waits its turn at the end of the line.
 *
 * Params: `delay` ms a project stays in front; `examplesDelay` ms for the
 * "Votre site ici" card, which example-sites.ts runs (told by `deck:examples`).
 *
 * The looks of the depths are CSS in Hero.astro (`data-depth`, 0 = front). Only
 * the first four cards are laid out, so a picture is downloaded just before it
 * is needed. Stops off-screen and in hidden tabs. Reduced motion: still.
 */
import { prefersReducedMotion, type FxMount } from './types';

const DEPTHS = 4;
/** The drop in Hero.astro's `.is-leaving`, and a little margin. */
const LEAVE = 560;

export const mount: FxMount = (host, params) => {
  let order = [...host.querySelectorAll<HTMLElement>('[data-stack-card]')];
  if (order.length < 2 || prefersReducedMotion()) return;
  const examples = host.querySelector<HTMLElement>('[data-stack-examples]');
  let timer = 0;
  let onScreen = false;

  const place = () =>
    order.forEach((card, i) => {
      card.classList.toggle('is-front', i === 0);
      if (card.classList.contains('is-leaving')) return;
      if (i < DEPTHS) card.dataset.depth = String(i);
      else delete card.dataset.depth;
    });

  const swap = () => {
    const [front, ...rest] = order;
    order = [...rest, front];
    front.classList.add('is-leaving');
    place();
    window.setTimeout(() => {
      front.classList.remove('is-leaving');
      place();
    }, LEAVE);
  };

  const schedule = () => {
    clearTimeout(timer);
    const running = onScreen && !document.hidden;
    host.classList.toggle('is-running', running);
    if (!running) return;
    const isExamples = order[0] === examples;
    if (isExamples) host.dispatchEvent(new CustomEvent('deck:examples', { bubbles: true }));
    const next = () => {
      // Never bring an empty frame to the front: wait for its picture.
      const img = order[1].querySelector('img');
      if (img && !img.complete) {
        timer = window.setTimeout(next, 300);
        return;
      }
      swap();
      schedule();
    };
    timer = window.setTimeout(
      next,
      (isExamples ? params.examplesDelay : params.delay) ?? params.delay ?? 2750,
    );
  };

  place();
  new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting;
      schedule();
    },
    { threshold: 0.4 },
  ).observe(host);
  document.addEventListener('visibilitychange', schedule);
};
