/**
 * The grid of heights behind `hero-moleson.ts`, shared with the script that
 * fetches them (`scripts/build-moleson.mjs`). It fans out from one viewpoint:
 * each column is a direction, each row a distance, with most rows on the
 * mountain itself. Metres throughout. No dependencies: Node runs this file too.
 */

/** Where we stand: near Moléson-sur-Gruyères, 2.7 km north-east of the summit (LV95). */
export const VIEW = { east: 2570079, north: 1156674, height: 1305, bearing: 243.4 };
/** The summit seen from there: metres to the right, metres ahead, height. */
export const SUMMIT = { side: -131, ahead: 2737, height: 2002 };

export const COLS = 401;
export const ROWS = 166;
/** Leftmost and rightmost columns, as sideways metres per metre ahead. */
export const LEFT = -1.3;
export const RIGHT = 1.1;

/** Distance ahead of a row. */
export const ahead = (row: number) =>
  row < 20 ? 400 + row * 50 : row < 145 ? 1400 + (row - 20) * 16 : 3400 + (row - 145) * 150;
/** Direction of a column. */
export const slant = (col: number) => LEFT + ((RIGHT - LEFT) * col) / (COLS - 1);

/** Heights are stored in half metres. */
export const UNIT = 0.5;
