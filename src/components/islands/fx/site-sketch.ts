/**
 * Site sketch: the hero's "Votre site ici" card. Until someone types, it tries a
 * few names by itself ("Votre boulangerie", …), letter by letter. Typing in the
 * field takes over for good: the name, the address and the layout follow, the
 * deck (wall-swap) brings the card to the front and holds it, and the hero's
 * buttons take the name to the contact page. When the kind of business changes,
 * the page is redrawn through a burst of pixels.
 *
 * Params: `type` ms per letter; `rest` ms a finished name stays; `burst` ms of the pixel change.
 *
 * Phones play the names once and stop; in the deck they play while the card is
 * in front. Nothing plays off-screen. Reduced motion: no names by
 * themselves and no pixels; the card still follows what is typed. The name never
 * leaves the browser until the visitor sends the contact form.
 */
import {
  cleanName,
  defaultTrade,
  demoNames,
  initial,
  placeholderName,
  siteFragment,
  sketchAddress,
  tradeFor,
  type Trade,
} from '../../../data/sketch';
import type { Lang } from '../../../i18n/ui';
import { prefersReducedMotion, type FxMount } from './types';

const COLS = 24;
const ROWS = 15;

export const mount: FxMount = (host, params) => {
  const form = host.querySelector<HTMLFormElement>('[data-sketch-form]');
  const input = form?.querySelector('input');
  const sketches = [...host.querySelectorAll<HTMLElement>('[data-sketch]')];
  if (!form || !input || !sketches.length) return;

  const lang: Lang = document.documentElement.lang === 'fr' ? 'fr' : 'en';
  const reduce = prefersReducedMotion();
  const mainButton = document.querySelector<HTMLAnchorElement>('[data-hero] a.btn-primary');
  const contactHref = form.getAttribute('action') ?? '';
  let shownTrade: Trade = defaultTrade;

  // --- Drawing ----------------------------------------------------------------
  const setText = (name: string) => {
    const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
    // The longest word must fit its line (half the card in the split layout, all of
    // it in the others) and a long name must fit three lines.
    const room = tradeFor(name).layout === 'split' ? 8.2 : 15;
    const fit = Math.min(1, room / longest, (room * 2.6) / Math.max(name.length, 1));
    for (const el of sketches) {
      el.querySelector('[data-sketch-name]')!.textContent = name;
      el.querySelector('[data-sketch-address]')!.textContent = sketchAddress(name);
      el.querySelector('[data-sketch-initial]')!.textContent = initial(name);
      el.style.setProperty('--fit', String(Math.max(0.42, fit)));
    }
  };

  const setTrade = (trade: Trade) => {
    for (const el of sketches) {
      el.dataset.layout = trade.layout;
      el.dataset.pattern = trade.pattern;
      el.style.setProperty('--s-ground', trade.colors.ground);
      el.style.setProperty('--s-ink', trade.colors.ink);
      el.style.setProperty('--s-accent', trade.colors.accent);
      el.style.setProperty('--s-on', trade.colors.onAccent);
      el.querySelector('[data-sketch-line]')!.textContent = trade.line[lang];
      el.querySelector('[data-sketch-button]')!.textContent = trade.button[lang];
    }
  };

  /** Pixels in the new site's colours cover the card, `swap` runs under them, they clear. */
  let raf = 0;
  const burst = (trade: Trade, swap: () => void) => {
    cancelAnimationFrame(raf);
    const canvas = sketches
      .find((el) => el.offsetParent !== null)
      ?.querySelector<HTMLCanvasElement>('[data-sketch-pixels]');
    const ctx = canvas?.getContext('2d');
    if (reduce || !canvas || !ctx) return swap();
    canvas.width = COLS;
    canvas.height = ROWS;
    canvas.style.imageRendering = 'pixelated';
    const { ground, accent, ink } = trade.colors;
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
      for (const cell of cells) {
        if (t < 1 ? t < cell.at : t - 1 > cell.at) continue;
        ctx.fillStyle = cell.c;
        ctx.fillRect(cell.x, cell.y, 1, 1);
      }
      if (t < 2) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, COLS, ROWS);
    };
    raf = requestAnimationFrame(frame);
  };

  const show = (name: string) => {
    setText(name || placeholderName[lang]);
    const trade = tradeFor(name);
    if (trade === shownTrade) return;
    shownTrade = trade;
    // Always the latest trade, should another change land mid-burst.
    burst(trade, () => setTrade(shownTrade));
  };

  // --- By itself, until someone types -------------------------------------------
  const names = demoNames[lang];
  let next = 0;
  let taken = false;
  let timer = 0;
  const play = (then?: () => void) => {
    clearTimeout(timer);
    const name = names[next++ % names.length];
    // "Votre " stays, the trade is typed.
    let at = name.indexOf(' ') + 2;
    const key = () => {
      if (taken) return;
      setText(name.slice(0, at));
      if (at++ < name.length) timer = window.setTimeout(key, params.type ?? 70);
      else {
        show(name);
        if (then) timer = window.setTimeout(then, params.rest ?? 1700);
      }
    };
    key();
  };

  if (!reduce) {
    // The deck says when the card is in front…
    const deckCard = host.querySelector<HTMLElement>('[data-deck-sketch]');
    const runInDeck = () => {
      if (!taken && deckCard?.classList.contains('is-front')) play(runInDeck);
    };
    host.addEventListener('deck:sketch', runInDeck);
    // (it may have been dealt before this module arrived)…
    runInDeck();
    // …and on phones the names run once, when the card is on screen.
    const phoneCard = host.querySelector<HTMLElement>('[data-sketch-stack]');
    if (phoneCard) {
      const run = () => {
        if (!taken && next < names.length) play(run);
      };
      const io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return clearTimeout(timer);
          run();
        },
        { threshold: 0.5 },
      );
      io.observe(phoneCard);
    }
  }

  // --- The visitor's own name -----------------------------------------------------
  const take = () => {
    if (!taken) {
      taken = true;
      clearTimeout(timer);
    }
    host.dispatchEvent(new CustomEvent('sketch:hold'));
  };
  const update = () => {
    const name = cleanName(input.value);
    show(name);
    if (mainButton) mainButton.href = contactHref + siteFragment(name);
  };
  input.addEventListener('focus', () => {
    take();
    update();
  });
  input.addEventListener('input', () => {
    take();
    update();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    window.location.href = contactHref + siteFragment(input.value);
  });
  // Back from the contact page: the browser may have kept the name in the field.
  if (input.value) {
    take();
    update();
  }
};
