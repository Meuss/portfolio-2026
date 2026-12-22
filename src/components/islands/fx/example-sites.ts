/**
 * Example sites: the hero's "Votre site ici" card goes through its two
 * homepages and internal tool (ExampleSites.astro), caption included, each change
 * covered by a burst of pixels in the next one's colours.
 *
 * Params: `rest` ms an example stays; `burst` ms of the pixel change.
 *
 * In the deck (wall-swap) they run while the card is in front; on phones they
 * run once, while on screen, and stop on the last. Reduced motion: the first
 * example, still.
 */
import { prefersReducedMotion, type FxMount } from './types';

const COLS = 24;
const ROWS = 15;

export const mount: FxMount = (host, params) => {
  // The same card twice: in the deck and on phones, only one of them shown.
  const cards = [...host.querySelectorAll<HTMLElement>('[data-examples]')].map((el) => ({
    el,
    // In the order of their numbers: website, tool, website.
    sites: [...el.querySelectorAll<HTMLElement>('[data-example]')].sort(
      (a, b) => Number(a.dataset.example) - Number(b.dataset.example),
    ),
    caption: el.closest('figure')?.querySelector('[data-example-caption]'),
    canvas: el.querySelector<HTMLCanvasElement>('[data-examples-pixels]'),
  }));
  if (!cards.length || prefersReducedMotion()) return;
  const count = cards[0].sites.length;
  let current = 0;

  const swap = () =>
    cards.forEach(({ sites, caption }) => {
      sites.forEach((site, i) => site.classList.toggle('is-on', i === current));
      if (caption) caption.textContent = sites[current].dataset.caption ?? '';
    });

  /** Pixels cover the card, the example changes under them, they clear. */
  let raf = 0;
  const change = () => {
    cancelAnimationFrame(raf);
    current = (current + 1) % count;
    const card = cards.find(({ el }) => el.offsetParent !== null);
    const ctx = card?.canvas?.getContext('2d');
    if (!card?.canvas || !ctx) return swap();
    card.canvas.width = COLS;
    card.canvas.height = ROWS;
    const [ground, accent, ink] = (card.sites[current].dataset.pixels ?? '').split(' ');
    const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
      const x = i % COLS;
      const y = Math.floor(i / COLS);
      const far = Math.hypot(x / COLS - 0.35, y / ROWS - 0.5) / 0.85;
      const r = Math.random();
      return {
        x,
        y,
        at: far * 0.6 + Math.random() * 0.4,
        c: r < 0.2 ? accent : r < 0.26 ? ink : ground,
      };
    });
    const half = (params.burst ?? 620) / 2;
    const t0 = performance.now();
    let swapped = false;
    const frame = (now: number) => {
      const t = (now - t0) / half;
      if (t >= 1 && !swapped) {
        swapped = true;
        swap();
      }
      ctx.clearRect(0, 0, COLS, ROWS);
      if (t >= 2) return;
      for (const cell of cells) {
        if (t < 1 ? t < cell.at : t - 1 > cell.at) continue;
        ctx.fillStyle = cell.c;
        ctx.fillRect(cell.x, cell.y, 1, 1);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };

  let timer = 0;
  /** Change every `rest` ms for as long as `on()` holds. */
  const run = (on: () => boolean) => {
    clearTimeout(timer);
    if (!on()) return;
    timer = window.setTimeout(() => {
      if (!on()) return;
      change();
      run(on);
    }, params.rest ?? 2600);
  };

  // The deck says when the card is in front (it may have been dealt already).
  const deckCard = host.querySelector<HTMLElement>('[data-deck-examples]');
  const inFront = () => Boolean(deckCard?.classList.contains('is-front'));
  host.addEventListener('deck:examples', () => run(inFront));
  run(inFront);

  const stack = host.querySelector<HTMLElement>('[data-examples-stack]');
  if (!stack) return;
  let onScreen = false;
  new IntersectionObserver(
    ([entry]) => {
      // Not shown at all beside the deck, whose timer it must leave alone.
      if (!stack.offsetParent) return;
      onScreen = entry.isIntersecting;
      run(() => onScreen && current < count - 1);
    },
    { threshold: 0.5 },
  ).observe(stack);
};
