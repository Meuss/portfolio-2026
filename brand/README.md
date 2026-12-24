# Thomas Miller · brand kit

**Wordmark: `tmiller`** in Outfit SemiBold (600), lowercase. The t grows out of the m's first stem (one
tm ligature, the initials), that ligature leans 11°, `iller` stands upright, and the i's dot is an
orange square exactly one stem wide.
**Icon:** the leaning tm knocked out of a full-bleed orange square.
**Lockup:** the wordmark over the tagline "Développeur web · Bulle".

All type is outlined, so the SVGs render the same everywhere without fonts installed.
`preview.png` shows every variant at a glance.

## Colours

| Name   | Hex       | Use                                                       |
|--------|-----------|-----------------------------------------------------------|
| Orange | `#ff6a13` | The square tittle, the icon's tile, accents. Close to Pantone 1585 C. |
| Black  | `#121212` | Letters on light grounds, dark backgrounds                |
| Ink    | `#f3f2ee` | Letters on black (the website's text colour)              |
| White  | `#ffffff` | Backgrounds, letters in one-colour white                  |
| Grey   | `#6b6b67` | Tagline on white (`#a3a39e` on black)                     |

Orange is for shapes and large accents. Don't use it for small text on white: it's too light to read.

## Fonts

- Wordmark: **Outfit** SemiBold (600), outlined and modified: only the logo uses it, never the website.
- Website headings and body: **Schibsted Grotesk** (headings 700/800, body 400).
- Tagline, labels: **DM Mono** Medium, uppercase, tracking +0.12em.

All three are free (SIL Open Font License; Outfit's licence is `fonts/Outfit-OFL.txt`). The website loads
Schibsted Grotesk and DM Mono from Fontsource; the logo files need no font at all.

The full website styleguide (dark colour tokens, type scale): https://claude.ai/artifact/Sn8r8BG7e8FA6TNQPVU1iu

## Which file where

| Need                             | File                                                         |
|----------------------------------|--------------------------------------------------------------|
| Main logo                        | `svg/logo-*.svg` (wordmark over the tagline)                 |
| Wordmark alone, website header   | `svg/wordmark-*.svg`                                         |
| Icon, app tile                   | `svg/icon-orange.svg` (also `-black`, `-white`); the tm is cut out, the ground shows through |
| LinkedIn, GitHub, Google         | `avatar/avatar-orange-square.png` (the sites crop it round)  |
| Already-round avatar             | `avatar/avatar-*-circle.png`                                 |
| Link previews (1200×630)         | `social/og-image-light.png`, `-dark`, `-orange` (generic); the website's own, per page, are in `../public/og/` (`build_og.py`) |
| LinkedIn banner (1584×396)       | `social/linkedin-banner-moleson.png` (logo) or `-headline` (the homepage's headline), drawn by `build_banner.py`; `-dark` is the plain logo |
| Google Business Profile photos   | `google-business/` (logo, cover, portrait, website, full logo) |
| Email signature                  | `email-signature.html` (Thunderbird and Gmail; paste it again there after a change), with `email/mark.png` (copied to `../public/email/mark.png`) |

Colour suffixes: `color` = on white (black letters, orange square), `dark` = on black (ink letters,
orange square), `orange` = on orange (black letters, white square), `ink` / `black` / `white` = one
colour (stamps, engraving, one-colour print). Avatars are named after their ground: `orange` (black
tm), `black` and `white` (orange tm).

## Favicons

Copy everything in `favicon/` to the site root (`../public/`), then in `<head>`:

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#121212">
```

Every favicon is the orange tile with the tm filled in black (not cut out), so it reads the same on
light and dark tabs. `favicon.ico` holds 16, 32 and 48 px. `icon-maskable-512.png` keeps the tm inside
the central 80% circle that launchers never crop.

## The logo

**Construction** (Outfit 600; units are 1/100 em, the wordmark is 259.6 × 73.35):

- **tm ligature.** The t's ascender is rebuilt at the width of the m's first stem, keeping the t's
  own slanted top cut, and the t's left arm is attached to it: the m's first stem is the t's stem.
  The right arm of the t is dropped (the m's shoulder takes its place).
- **Lean.** The tm ligature alone is slanted 11° around the baseline (an oblique, not Outfit's
  italic), then followed by 3.5 units of extra space, because the lean closes the m–i gap at the top.
  `iller` is upright, with Outfit's own spacing and kerning.
- **Tittle.** The i's round dot becomes a square exactly one i stem wide (13.15 units), its top where
  the dot's top was. Orange on light and dark grounds, white on orange, the letter colour in
  one-colour versions.
- **Icon.** The same ligature at Outfit 700 (heavier, because it is seen small), 11/16 of the tile
  wide, cut out of a full-bleed square. It is centred on its bounding box, then nudged 2/256 right
  and 4/256 up, because the bbox-centred tm reads low (its weight sits in the x-height).

**Clear space:** two tittle squares (two stem widths) on every side; the SVGs carry it.
**Smallest sizes:** wordmark 16 px tall on screen (the square stays about 3 px), 5 mm tall in print;
icon 16 px. Below that, use the icon.

**Don't:** set `tmiller` in a live font or another typeface, lean `iller` or straighten the tm,
round the square or change its size, recolour the letters (orange is for the square only),
stretch, rotate, outline or add effects, or put the orange square on orange.

## Rebuilding

The outlines are built once from `fonts/Outfit.ttf` by `build_geometry.py`, which writes
`logo_geometry.py` (path data). Everything else reads that file, so only `build_geometry.py` needs
skia-pathops. With Python 3:

```sh
python3 -m venv .venv && .venv/bin/pip install fonttools uharfbuzz resvg-py skia-pathops
.venv/bin/python build_geometry.py   # only after changing the construction
.venv/bin/python build_kit.py .      # svg/ png/ avatar/ favicon/ social/ email/ preview.png
cp favicon/* ../public/ && cp email/mark.png ../public/email/mark.png
```

`build_kit.py` clears the folders it writes first, so a dropped variant leaves no stale file. The
tagline is outlined from `fonts/DMMono-Medium.ttf`.

## Link previews for the website (`build_og.py`)

The website's Open Graph images, one per page and language (`../public/og/<lang>-<page>.png`,
1200×630 PNG), are drawn by `build_og.py`. Each page has a layout (`LAYOUTS` in the script): most
show the lockup (wordmark over tagline) and the page's headline; home shows only the
lockup, large; about shows the lockup over the portrait (`src/assets/profile.jpeg`, cropped
by `PORTRAIT_CROP`). It reads everything from the site: the pages are `sharePages` in
`src/data/share.ts`, each headline is `og.<page>.headline` in `src/i18n/ui.ts` (both locales), the
label is `brand.tagline`, the colours are the `--color-*` tokens in `src/styles/global.css`, and the
work card's screenshots are the first four projects on `/work` (`src/assets/projects/<slug>.jpg`).
Every card stands on the homepage's mountain, Le Moléson, drawn by `render_moleson.mjs` (Node and the
root `node_modules`: run `pnpm install` first) from the website's own heights. The wordmark comes from `logo_geometry.py`; the rest of the type is outlined from `fonts/`. Everything essential sits in the centre 630×630
square, because some apps crop previews to a square, and the text stays readable at 300 px wide.

The PNGs are committed; the site build never runs the script. Re-run it after changing a headline,
the tagline, the palette, the portrait or the project order (same venv as above, plus `pngquant`, which shrinks
the work and about cards: `brew install pngquant` on macOS):

```sh
cd brand
.venv/bin/python build_og.py                        # writes ../public/og/*.png
.venv/bin/python build_og.py --preview /tmp/og      # also 300 px wide and centre-square previews
```

To add a page: add its `og.<page>.headline` in both locales of `ui.ts`, add it to `sharePages` in
`src/data/share.ts`, pass `shareImage="<page>"` to `BaseLayout`, and run the script. A page with a
headline-less layout (`LAYOUTS`) has an `og.<page>.imageAlt` instead of a headline (the script
refuses a mismatch), used as its `og:image:alt`. `src/data/share.test.ts` fails if an image is
missing or shows an old headline (or, on the headline-less ones, an old tagline: a new portrait is
not detected).

## Business cards

The card is layout K2 "Noir" from `explorations/05-business-cards.html` (drawn there with the old
symbol): black on both sides, the lockup (wordmark over tagline) centred on the front; name, role,
the tm icon (top right, as tall as the name and role) and contact details on the back (Swiss 85 × 55 mm).

The print files in `print/` are drawn by `build_cards.py` (same venv as above):

```sh
.venv/bin/python build_cards.py              # Vistaprint: 1.5 mm bleed, 88 × 58 mm pages
.venv/bin/python build_cards.py --bleed 3    # most other printers: 91 × 61 mm pages
```

- `business-card-front.pdf`, `business-card-back.pdf`, and `business-card.pdf` (both, two pages)
- `preview-front.png`, `preview-back.png`: the trimmed card, for a quick look

The PDFs are vector CMYK with all text outlined (no fonts), TrimBox on the cut. Black is a rich black
(C60 M40 Y40 K100), orange is Pantone 1585 C's CMYK (C0 M61 Y97 K0), white is unprinted paper.
The copy (tagline, role, contact details) is at the top of the script. Tracked in
https://github.com/Meuss/portfolio-2026/issues/1.
