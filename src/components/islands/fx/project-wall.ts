/**
 * Project wall: the homepage's wall of screenshots (ProjectWall.astro) stands up
 * as it scrolls in, then opens with the scroll: the tiles in the middle fly past
 * the visitor, the others move to the edge, and the headline appears in the space
 * they leave. Inspired by React Bits Pro "Tile Reveal", own code.
 *
 * It only sets two CSS variables, `--enter` and `--open` (0–1); the tiles' places
 * and moves are in the component's CSS. Scrolling back closes it again.
 *
 * Params: `hold` part of the scroll during which the wall stays closed; `end`
 * part at which it is fully open; `smooth` how fast it follows the scroll
 * (per second).
 *
 * Reduced motion: nothing runs, the wall is already open. Frames run only while
 * the section is on screen and something still moves.
 */
import { prefersReducedMotion, type FxMount } from './types';

const clamp = (v: number) => Math.min(Math.max(v, 0), 1);

export const mount: FxMount = (host, params) => {
  if (prefersReducedMotion()) return;
  const { hold = 0.1, end = 0.8, smooth = 11 } = params;
  const now = { enter: 0, open: 0 };
  let raf = 0;
  let last = 0;
  let visible = false;

  const target = () => {
    const { top, height } = host.getBoundingClientRect();
    const screen = window.innerHeight;
    const along = clamp(-top / Math.max(1, height - screen));
    const t = clamp((along - hold) / (end - hold));
    return { enter: clamp(1 - top / screen), open: t * t * (3 - 2 * t) };
  };
  const apply = () => {
    host.style.setProperty('--enter', now.enter.toFixed(4));
    host.style.setProperty('--open', now.open.toFixed(4));
  };
  const frame = (time: number) => {
    const dt = last ? Math.min((time - last) / 1000, 0.05) : 0.016;
    last = time;
    const to = target();
    const k = 1 - Math.exp(-dt * smooth);
    now.enter += (to.enter - now.enter) * k;
    now.open += (to.open - now.open) * k;
    const moving = Math.abs(to.enter - now.enter) + Math.abs(to.open - now.open) > 0.0008;
    if (!moving) Object.assign(now, to);
    apply();
    raf = moving && visible ? requestAnimationFrame(frame) : 0;
    if (!raf) last = 0;
  };
  const wake = () => {
    if (!raf && visible) raf = requestAnimationFrame(frame);
  };

  Object.assign(now, target());
  apply();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    // Jumped here (a link, the End key): no catching up from far away.
    if (!visible) {
      Object.assign(now, target());
      apply();
    } else wake();
  }).observe(host);
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', wake);
};
