import type { Lang } from '../i18n/ui';

/**
 * The hero's "Votre site ici" sketch: from a business name, which kind of small
 * site to draw (SiteSketch.astro, islands/fx/site-sketch.ts). Everything here is
 * pure and dependency-free: it runs in the browser, on what the visitor types.
 *
 * The colours are the sketched sites' own, like those in the real screenshots;
 * they are not part of this site's palette.
 */

export interface Trade {
  id: string;
  /** Matched against the name in lower case without accents. */
  match?: RegExp;
  layout: 'split' | 'poster' | 'band';
  pattern: 'stripes' | 'dots' | 'grid' | 'arcs';
  colors: { ground: string; ink: string; accent: string; onAccent: string };
  line: Record<Lang, string>;
  button: Record<Lang, string>;
}

// First match wins, so the narrower words come before the wider ones.
export const trades: Trade[] = [
  {
    id: 'bakery',
    match: /boulang|patisser|confiser|chocolat|bakery|\bcakes?\b|backerei/,
    layout: 'split',
    pattern: 'arcs',
    colors: { ground: '#fbf1e1', ink: '#3a2315', accent: '#d98a3a', onAccent: '#2a180d' },
    line: { en: 'Fresh from the oven', fr: 'Tout juste sorti du four' },
    button: { en: 'Order', fr: 'Commander' },
  },
  {
    id: 'food',
    match:
      /boucher|charcuter|fromag|laiter|epicer|traiteur|metzger|butcher|cheese|deli\b|ferme\b|farm\b/,
    layout: 'band',
    pattern: 'stripes',
    colors: { ground: '#f6efe6', ink: '#2b1714', accent: '#a5302a', onAccent: '#ffffff' },
    line: { en: 'Good things from nearby', fr: 'Les bons produits du coin' },
    button: { en: 'Our products', fr: 'Nos produits' },
  },
  {
    id: 'restaurant',
    match:
      /restau|pizz|bistro|brasserie|auberge|buvette|cafe|\bbars?\b|\bpub\b|tea.?room|cuisine|kitchen|burger|sushi|hotel|\bb&b\b|gite/,
    layout: 'poster',
    pattern: 'arcs',
    colors: { ground: '#1f3a30', ink: '#f7efdc', accent: '#e8b75a', onAccent: '#1f2a1f' },
    line: { en: 'Your table is waiting', fr: 'Votre table vous attend' },
    button: { en: 'Book', fr: 'Réserver' },
  },
  {
    id: 'garage',
    match:
      /garage|\bautos?\b|automobile|carross|\bmotos?\b|\bvelos?\b|\bcycles?\b|pneu|\bbikes?\b|\bcars?\b/,
    layout: 'band',
    pattern: 'grid',
    colors: { ground: '#eef1f4', ink: '#10202e', accent: '#1f63d6', onAccent: '#ffffff' },
    line: { en: 'Back on the road', fr: 'On vous remet sur la route' },
    button: { en: 'Make an appointment', fr: 'Prendre rendez-vous' },
  },
  {
    id: 'wood',
    match: /menuis|charpent|ebenis|\bbois\b|parquet|joiner|carpent|\bwood|schreiner/,
    layout: 'split',
    pattern: 'stripes',
    colors: { ground: '#efe6d8', ink: '#2c2119', accent: '#8a5a33', onAccent: '#ffffff' },
    line: { en: 'Made to measure, built to last', fr: 'Sur mesure, et fait pour durer' },
    button: { en: 'Ask for a quote', fr: 'Demander un devis' },
  },
  {
    id: 'garden',
    match: /paysag|jardin|fleur|horticol|pepinier|garden|landscap|flor(al|ist)|flower/,
    layout: 'poster',
    pattern: 'dots',
    colors: { ground: '#e4efd9', ink: '#1d3320', accent: '#3d8b45', onAccent: '#ffffff' },
    line: { en: 'Greener outside your door', fr: 'Du vert devant votre porte' },
    button: { en: 'See our gardens', fr: 'Voir nos jardins' },
  },
  {
    id: 'beauty',
    match: /coiff|barb(ier|er)|esthet|beaute|onglerie|\bspa\b|\bsalon\b|\bhair|beauty|\bnails?\b/,
    layout: 'split',
    pattern: 'dots',
    colors: { ground: '#fae9e6', ink: '#3b1a26', accent: '#c4476a', onAccent: '#ffffff' },
    line: { en: 'Take a moment for yourself', fr: 'Prenez un moment pour vous' },
    button: { en: 'Book', fr: 'Réserver' },
  },
  {
    id: 'health',
    match:
      /cabinet|physio|osteo|dent(ist|aire|al)|therap|massage|medec|psycho|naturo|\byoga\b|pilates|pharma|veterin|practice|clinic/,
    layout: 'split',
    pattern: 'arcs',
    colors: { ground: '#e6f2f1', ink: '#123237', accent: '#1d7f85', onAccent: '#ffffff' },
    line: { en: 'We take good care of you', fr: 'On prend soin de vous' },
    button: { en: 'Make an appointment', fr: 'Prendre rendez-vous' },
  },
  {
    id: 'club',
    match:
      /\bclub\b|associa|\bfc\b|\bhc\b|fitness|\bgym|sport|padel|tennis|\bski\b|societe de|choeur|fanfare/,
    layout: 'poster',
    pattern: 'stripes',
    colors: { ground: '#1b2a6b', ink: '#ffffff', accent: '#ffd23f', onAccent: '#151f4d' },
    line: { en: 'Come and play with us', fr: 'Venez jouer avec nous' },
    button: { en: 'Join us', fr: 'Nous rejoindre' },
  },
  {
    id: 'building',
    match:
      /peintur|macon|electric|sanitair|chauffage|toitur|couvreur|ferblant|construct|renovat|carrel|platr|plomb|\bbuild|plumb|paint|roof/,
    layout: 'band',
    pattern: 'grid',
    colors: { ground: '#f4f1ea', ink: '#1e1e1c', accent: '#f0b400', onAccent: '#1e1e1c' },
    line: { en: 'Clean work, on time', fr: 'Du travail propre, dans les délais' },
    button: { en: 'Ask for a quote', fr: 'Demander un devis' },
  },
  {
    id: 'studio',
    match: /architect|atelier|studio|design|photo|galerie|gallery|\bart\b/,
    layout: 'split',
    pattern: 'grid',
    colors: { ground: '#f2f2ef', ink: '#161616', accent: '#d9482b', onAccent: '#ffffff' },
    line: { en: 'See the latest work', fr: 'Découvrez nos réalisations' },
    button: { en: 'Projects', fr: 'Projets' },
  },
];

export const defaultTrade: Trade = {
  id: 'default',
  layout: 'split',
  pattern: 'dots',
  colors: { ground: '#f1ede4', ink: '#1c1b19', accent: '#e0592a', onAccent: '#1c1b19' },
  line: { en: 'Your website, here', fr: 'Votre site, ici' },
  button: { en: 'Contact', fr: 'Contact' },
};

/** What the sketch shows before anyone types, and the names it tries by itself. */
export const placeholderName: Record<Lang, string> = {
  en: 'Your business',
  fr: 'Votre entreprise',
};
export const demoNames: Record<Lang, string[]> = {
  en: ['Your bakery', 'Your garage', 'Your restaurant', 'Your practice', 'Your club'],
  fr: ['Votre boulangerie', 'Votre garage', 'Votre restaurant', 'Votre cabinet', 'Votre club'],
};

export const NAME_MAX = 40;

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** One line, no control characters, no longer than the field allows. */
export const cleanName = (name: string) =>
  name
    .replace(/[\p{C}\s]+/gu, ' ')
    .trim()
    .slice(0, NAME_MAX);

export const tradeFor = (name: string): Trade =>
  trades.find((t) => t.match!.test(plain(name))) ?? defaultTrade;

/** The site's address in the sketch: "Café de l’Étoile" → "cafe-de-l-etoile.ch". */
export function sketchAddress(name: string) {
  const slug = plain(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '');
  return slug ? `${slug}.ch` : '';
}

/** The big letter: the first one, past "Votre", "Your" or an article. */
export function initial(name: string) {
  const rest = name.replace(/^(?:(?:votre|your|le|la|les|the)\s+|l[’'])/i, '');
  return ([...rest].find((c) => /[\p{L}\p{N}]/u.test(c)) ?? '').toUpperCase();
}

/** The name travels to the contact page in the URL fragment, which browsers
    never send to a server. */
const KEY = '#site=';
export const siteFragment = (name: string) => {
  const clean = cleanName(name);
  return clean ? KEY + encodeURIComponent(clean) : '';
};
export function nameFromFragment(hash: string) {
  if (!hash.startsWith(KEY)) return '';
  try {
    return cleanName(decodeURIComponent(hash.slice(KEY.length)));
  } catch {
    return '';
  }
}
