/**
 * Scaffolding for the hero-name entrance (`name-scramble.ts`).
 *
 * Splits an element's text into fixed-width cells (each exactly as wide as its
 * letter is in the real text, kerning included, so nothing moves when the plain
 * text comes back), keeps words unbreakable so the board wraps
 * like the real text, and hands back the plain text when asked.
 *
 * Accessibility: the element gets an `aria-label` with the real text and the
 * board is `aria-hidden`, so assistive tech reads the name once.
 */

export const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LOWER = 'abcdefghijklmnopqrstuvwxyz';

export interface Cell {
  final: string;
  index: number;
  /** Same-case letters close in width to `final`, so stand-ins never spill out of the cell. */
  pool: string;
  el: HTMLElement;
  random(): string;
}

/** Same-case letters ordered by how close their width is to each final glyph. */
function makePool(el: HTMLElement) {
  const style = getComputedStyle(el);
  const ctx = document.createElement('canvas').getContext('2d');
  const width = (c: string) => (ctx ? ctx.measureText(c).width : 0);
  if (ctx) ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return (ch: string) => {
    // An accented letter flickers through plain ones; punctuation stands in for itself.
    const base = ch.normalize('NFD')[0];
    const set = UPPER.includes(base) ? UPPER : LOWER.includes(base) ? LOWER : ch;
    if (set === ch || !ctx) return set;
    const w = width(ch);
    return [...set]
      .sort((a, b) => Math.abs(width(a) - w) - Math.abs(width(b) - w))
      .slice(0, 7)
      .join('');
  };
}

export function layer(className: string, ch = '') {
  const el = document.createElement('span');
  el.className = className;
  el.textContent = ch;
  return el;
}

/** The element's original text, remembered while the board stands in for it. */
export function originalText(el: HTMLElement) {
  el.dataset.fxText ??= el.textContent?.trim() ?? '';
  return el.dataset.fxText;
}

/** How far each character advances in the laid-out text; 0 where the line ends. */
function measureAdvances(el: HTMLElement, text: string) {
  el.textContent = text;
  const node = el.firstChild!;
  const range = document.createRange();
  const rects = [...text].map((_, i) => {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    return range.getBoundingClientRect();
  });
  return rects.map((r, i) => {
    const next = rects[i + 1];
    return next && next.top === r.top ? next.left - r.left : r.width;
  });
}

export function restore(el: HTMLElement) {
  el.replaceChildren(originalText(el));
}

export function buildBoard(el: HTMLElement, decorate: (cell: HTMLElement, final: string) => void) {
  const text = originalText(el);
  el.setAttribute('aria-label', text);
  const pool = makePool(el);
  const advances = measureAdvances(el, text);
  let at = 0;
  const board = layer('fx-board');
  board.setAttribute('aria-hidden', 'true');
  const cells: Cell[] = [];

  for (const word of text.split(/(\s+)/)) {
    if (!word) continue;
    if (/^\s+$/.test(word)) {
      board.append(word);
      at += word.length;
      continue;
    }
    const wordEl = layer('fx-word');
    for (const ch of word) {
      const letters = pool(ch);
      const cellEl = layer('fx-cell');
      cellEl.style.width = `${advances[at++]}px`;
      cellEl.append(layer('fx-ghost', ch));
      decorate(cellEl, ch);
      wordEl.append(cellEl);
      cells.push({
        final: ch,
        index: cells.length,
        pool: letters,
        el: cellEl,
        random: () => letters[Math.floor(Math.random() * letters.length)],
      });
    }
    board.append(wordEl);
  }
  el.replaceChildren(board);
  return cells;
}
