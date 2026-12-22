"""Draw the LinkedIn banners with the homepage's mountain (1584×396, saved twice as large for sharp screens).

Usage (from brand/, same setup as build_og.py):
    .venv/bin/python build_banner.py    # writes social/linkedin-banner-moleson.png and -headline.png

LinkedIn lays the profile photo over the bottom left (roughly the first 430px, lower half) and phones show a
little less of the sides: the text stays clear of both. "moleson" carries the logo, "headline" the homepage's
French headline (`hero.title` in ui.ts). swisstopo's credit for the relief is in the top right corner.
"""
import os, subprocess

import resvg_py

from build_og import ACCENT, DISPLAY, HEAD_TRACK, HERE, INK, MONO, MUTED, PAPER, UI, lockup, mountain, path

W, H = 1584, 396
SCALE = 2


def text(face, words, size, x, y, fill, tracking=0.0):
    return path(face.run(words, size, tracking)[0], x, y, fill)


def banner(name, body):
    credit = "RELIEF © SWISSTOPO"
    width = MONO.width(credit, 9, 0.12)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W * SCALE}" height="{H * SCALE}">'
           f'<rect width="{W}" height="{H}" fill="{PAPER}"/>{"".join(body)}'
           f'{text(MONO, credit, 9, W - width - 18, 24, MUTED, 0.12)}</svg>')
    dest = os.path.join(HERE, "social", f"linkedin-banner-{name}.png")
    with open(dest, "wb") as f:
        f.write(bytes(resvg_py.svg_to_bytes(svg_string=svg, width=W * SCALE)))
    print(f"{os.path.relpath(dest, HERE)}  {os.path.getsize(dest) / 1024:.0f} KB")


def land(x, y, zoom):
    """The mountain, rendered at the saved size."""
    image = mountain(x * SCALE, y * SCALE, zoom * SCALE, W * SCALE, H * SCALE, line=1.15 * SCALE)
    return f'<g transform="scale({1 / SCALE})">{image}</g>'


tagline = UI["fr"]["brand.tagline"].upper()
logo, _ = lockup(tagline, 330, 0)  # centred on build_og's 1200px card
banner("moleson", [land(1130, 74, 1650), f'<g transform="translate(-10 112)">{logo}</g>'])

words = UI["fr"]["hero.title"].rstrip(".").split(" ")
half = next(i for i in range(1, len(words)) if len(" ".join(words[:i])) * 2 >= len(" ".join(words)) - 2)
lines = [" ".join(words[:half]), " ".join(words[half:]) + "."]
banner("headline", [
    land(1190, 74, 1650),
    *[text(DISPLAY, line, 54, 92, 88 + i * 56, INK, HEAD_TRACK) for i, line in enumerate(lines)],
    text(MONO, "THOMASMILLER.CH", 18, 94, 188, ACCENT, 0.12),
])
