/**
 * Every decided effect on the site: the module each slot runs and its
 * settings. This table is the only place they are chosen; to change an effect,
 * edit its entry (what each param does is documented at the top of its module).
 *
 * `runtime.ts` mounts an entry into every `[data-fx-slot~="<slot>"]` element
 * (the cursor on <body>) and imports its module on demand. A slot name in the
 * markup without an entry here does nothing: `effects.test.ts` keeps them in
 * step.
 */
import type { FxLoader, FxParams } from './types';

interface Fx {
  load: FxLoader;
  params: FxParams;
}

// The same tilt on the homepage's featured cards and on /work.
const tilt: Fx = { load: () => import('./media-tilt'), params: { angle: 8, glare: 0.5 } };

export const effects = {
  heroName: { load: () => import('./name-scramble'), params: { speed: 1.8 } },
  // The real mountain, above the cards.
  heroMoleson: {
    load: () => import('./hero-moleson'),
    params: {
      scale: 2.4,
      x: 0.47,
      top: 0.155,
      above: 112,
      stretch: 1.2,
      rise: 2.4,
      shift: 170,
      sway: 45,
    },
  },
  cursor: {
    load: () => import('./cursor-glow'),
    params: { intensity: 0.25, trail: 0.4, accent: 0.1 },
  },
  primaryButton: {
    load: () => import('./button-star'),
    params: { orbit: 3, intensity: 0.7, hover: 1 },
  },
  // The homepage's wall of projects opens with the scroll.
  projectWall: {
    load: () => import('./project-wall'),
    params: { hold: 0.1, end: 0.8, smooth: 11 },
  },
  featuredMedia: tilt,
  workMedia: tilt,
  // Pixels ripple in when the teaser scrolls into view; the pointer only swells them.
  workTeaser: {
    load: () => import('./card-pixel'),
    params: { gap: 5, speed: 35, accent: 0.15, spotlight: 0.5 },
  },
  aboutPortrait: { load: () => import('./portrait-lanyard'), params: { swing: 0.4, length: 4 } },
  notFound: {
    load: () => import('./text-fuzzy'),
    params: { intensity: 0.18, hover: 0.5, range: 30 },
  },
  heroWall: {
    load: () => import('./wall-swap'),
    params: {
      distance: 48,
      vertical: 19,
      depth: 157,
      skew: 0,
      radius: 10,
      delay: 2750,
      examplesDelay: 6500,
      speed: 1.05,
      bounce: 0,
      parallax: 0.6,
      spread: 0,
      dim: 0.7,
      autoplay: 1,
      pause: 1,
      drag: 1,
    },
  },
  // The "Votre site ici" card and its three drawn examples, in the deck and on phones.
  heroExamples: {
    load: () => import('./example-sites'),
    params: { rest: 2200, burst: 620 },
  },
  // The same deck on phones and tablets.
  heroStack: {
    load: () => import('./stack-swap'),
    params: { delay: 2750, examplesDelay: 6500 },
  },
  howTimeline: {
    load: () => import('./timeline-fill'),
    params: { start: 0.7, end: 0.5, smooth: 0.3 },
  },
  approachHeading: {
    load: () => import('./text-scroll-reveal'),
    params: { opacity: 0.1, blur: 4, rotation: 3, start: 0.9, end: 0.7 },
  },
  // The light in the homepage's service tiles (the tiles themselves are markup).
  servicesTiles: {
    load: () => import('./services-tiles'),
    params: { spotlight: 300, glow: 0.7, particles: 24 },
  },
  // The approach section's top light (static markup) leaning toward the pointer.
  approachLight: { load: () => import('./approach-light'), params: {} },
} satisfies Record<string, Fx>;

export type FxSlot = keyof typeof effects;
