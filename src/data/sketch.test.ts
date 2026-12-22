import { describe, expect, it } from 'vitest';
import {
  defaultTrade,
  demoNames,
  initial,
  NAME_MAX,
  nameFromFragment,
  siteFragment,
  sketchAddress,
  tradeFor,
  trades,
} from './sketch';

describe('tradeFor', () => {
  it.each([
    ['Boulangerie du Village', 'bakery'],
    ['Pâtisserie Rime', 'bakery'],
    ['Boucherie Morand', 'food'],
    ['Café de l’Étoile', 'restaurant'],
    ['Garage de la Gare', 'garage'],
    ['Menuiserie Dupont', 'wood'],
    ['Ébénisterie Favre', 'wood'],
    ['Salon Léa', 'beauty'],
    ['Cabinet dentaire', 'health'],
    ['FC Bulle', 'club'],
    ['Électricité Romande SA', 'building'],
    ['Joe’s Plumbing', 'building'],
    ['Atelier 12', 'studio'],
  ])('%s → %s', (name, id) => expect(tradeFor(name).id).toBe(id));

  // Short words must not match inside others.
  it.each(['Barbara Weber', 'Dupont SA', 'Autour du monde', 'Oscar Martin', ''])(
    '%s → default',
    (name) => expect(tradeFor(name)).toBe(defaultTrade),
  );

  it('recognises every name the sketch tries by itself', () => {
    for (const name of Object.values(demoNames).flat())
      expect(tradeFor(name), name).not.toBe(defaultTrade);
  });
});

describe('the sketched site', () => {
  it('has an address without accents or stray dashes', () => {
    expect(sketchAddress('Café de l’Étoile !')).toBe('cafe-de-l-etoile.ch');
    expect(sketchAddress('***')).toBe('');
  });
  it('takes its letter from the name itself', () => {
    expect(initial('Votre garage')).toBe('G');
    expect(initial('L’Étoile')).toBe('É');
    expect(initial('Lefèvre')).toBe('L');
    expect(initial('!')).toBe('');
  });
  it('keeps its button and text readable', () => {
    const lum = (hex: string) =>
      [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const { id, colors: c } of [...trades, defaultTrade]) {
      expect(contrast(c.ground, c.ink), id).toBeGreaterThan(4.5);
      expect(contrast(c.accent, c.onAccent), id).toBeGreaterThan(4);
    }
  });
});

describe('the name on its way to the contact page', () => {
  it('survives the trip', () => {
    for (const name of ['Menuiserie Dupont', 'Café & Thé 100%', 'L’Étoile #1'])
      expect(nameFromFragment(siteFragment(name))).toBe(name);
  });
  it('is one short line, or nothing', () => {
    expect(siteFragment('   ')).toBe('');
    expect(nameFromFragment('#main-content')).toBe('');
    expect(nameFromFragment('#site=%E0%A4%A')).toBe('');
    expect(nameFromFragment('#site=a%0Ab')).toBe('a b');
    expect(nameFromFragment(`#site=${'x'.repeat(500)}`)).toHaveLength(NAME_MAX);
  });
});
