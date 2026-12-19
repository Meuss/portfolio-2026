"""Build the Thomas Miller logo kit: the "tmiller" wordmark (Outfit 600, leaning tm ligature, orange
square tittle) and the tm icon (the leaning tm knocked out of an orange tile).

Usage (from brand/, with the kit's venv, see README.md):
    .venv/bin/python build_kit.py .

The outlines come from logo_geometry.py (written by build_geometry.py); the tagline is outlined here from
fonts/DMMono-Medium.ttf. Every SVG is outlined (no fonts needed). Writes svg/, png/, avatar/, favicon/,
social/, email/ and preview.png under the output directory, after clearing the generated folders so no
stale file survives a change of the variant list.
"""
import io, os, re, shutil, struct, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb
import resvg_py

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import logo_geometry as G  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else HERE

ORANGE, BLACK, WHITE, INK = "#ff6a13", "#121212", "#ffffff", "#f3f2ee"
GREY, LIGHT_GREY, ON_ORANGE_SOFT = "#6b6b67", "#a3a39e", "#5f2e12"
TAGLINE = "DÉVELOPPEUR WEB · BULLE"
TITLE = "Thomas Miller"


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


# ---------- the wordmark ----------
WX0, WY0, WX1, WY1 = G.WORD_BOX
WW, WH = WX1 - WX0, WY1 - WY0
CLEAR = 2 * G.STEM          # clear space: two tittle squares on every side
FOOT = G.FOOT_X              # the t's foot on the baseline: the tagline starts under it


def wordmark(x, y, k, ink, square):
    """The wordmark with its box's top-left at (x, y), scaled k (1 = 1/100 em units)."""
    sx0, sy0, sx1, sy1 = G.WORD_TITTLE
    return (f'<g transform="translate({f(x)} {f(y)}) scale({k:.5f}) translate({f(-WX0)} {f(-WY0)})">'
            f'<path d="{G.WORD_INK}" fill="{ink}"/>'
            f'<rect x="{f(sx0)}" y="{f(sy0)}" width="{f(sx1 - sx0)}" height="{f(sy1 - sy0)}" fill="{square}"/></g>')


# ---------- the icon (256 grid) ----------
TILE = "M0 0H256V256H0Z"


def icon(x, y, size, tile, letters=None, scale=1.0, shape="square"):
    """The tm icon. letters=None knocks the tm out of the tile (transparent); a colour fills it instead.
    scale shrinks the tm around the centre (for round crops); shape 'circle' makes the ground round."""
    k = size / 256
    tm = (f'<path d="{G.ICON_TM}" transform="translate(128 128) scale({scale}) translate(-128 -128)"'
          if scale != 1 else f'<path d="{G.ICON_TM}"')
    ground = (f'<circle cx="128" cy="128" r="128" fill="{tile}"/>' if shape == "circle"
              else f'<rect width="256" height="256" fill="{tile}"/>')
    if letters is None:
        if scale != 1 or shape != "square":
            raise ValueError("knockout icons are the plain tile")
        body = f'<path d="{TILE} {G.ICON_TM}" fill="{tile}" fill-rule="evenodd"/>'
    else:
        body = ground + tm + f' fill="{letters}"/>'
    return f'<g transform="translate({f(x)} {f(y)}) scale({k:.5f})">{body}</g>'


# ---------- the tagline (DM Mono, outlined) ----------
class Face:
    def __init__(self, path):
        data = open(path, "rb").read()
        self.tt = TTFont(io.BytesIO(data))
        self.gs = self.tt.getGlyphSet()
        self.order = self.tt.getGlyphOrder()
        self.upm = self.tt["head"].unitsPerEm
        self.cap = self.tt["OS/2"].sCapHeight
        self.hb = hb.Font(hb.Face(hb.Blob(data)))

    def run(self, text, size, tracking_em=0.0):
        """(path_d, width, cap_height) with the baseline at y=0. Width excludes the last letter's tracking."""
        buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
        hb.shape(self.hb, buf, {"kern": True, "liga": True})
        s, track = size / self.upm, tracking_em * self.upm
        pen = SVGPathPen(self.gs, ntos=f)
        x, n = 0.0, len(buf.glyph_infos)
        for i, (info, pos) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
            self.gs[self.order[info.codepoint]].draw(
                TransformPen(pen, (s, 0, 0, -s, (x + pos.x_offset) * s, -pos.y_offset * s)))
            x += pos.x_advance + (track if i < n - 1 else 0)
        return pen.getCommands(), x * s, self.cap * s


MONO = Face(os.path.join(HERE, "fonts/DMMono-Medium.ttf"))
TAG_TRACK = 0.12


def lockup(ink, square, tag):
    """Wordmark over the tagline, both in wordmark units; the tagline runs from the t's foot to the r's
    end, a stem and a half under the baseline. Returns (width, height, body) with the box at 0,0."""
    probe = MONO.run(TAGLINE, 100, TAG_TRACK)[1]
    size = 100 * (WW - FOOT) / probe
    d, w, cap = MONO.run(TAGLINE, size, TAG_TRACK)
    gap = 1.5 * G.STEM
    base = -WY0 + gap + cap               # tagline baseline, from the top of the box
    body = wordmark(0, 0, 1, ink, square) + f'<path transform="translate({f(FOOT)} {f(base)})" d="{d}" fill="{tag}"/>'
    return WW, base, body


# ---------- output helpers ----------
def svg(w, h, body, bg=None, pad=0.0):
    W, H = w + 2 * pad, h + 2 * pad
    bgr = f'<rect width="{f(W)}" height="{f(H)}" fill="{bg}"/>' if bg else ""
    inner = f'<g transform="translate({f(pad)} {f(pad)})">{body}</g>' if pad else body
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(W)} {f(H)}" width="{W:.0f}" '
            f'height="{H:.0f}" role="img" aria-label="{TITLE}"><title>{TITLE}</title>{bgr}{inner}</svg>\n')


def write(rel, content):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as fh:
        fh.write(content)


def render(svg_src, width):
    return bytes(resvg_py.svg_to_bytes(svg_string=svg_src, width=width))


def png(svg_src, rel, width):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "wb") as fh:
        fh.write(render(svg_src, width))


def ico(rel, images):
    """A .ico holding PNG images ({size: png bytes}), as browsers and Windows accept."""
    head = struct.pack("<HHH", 0, 1, len(images))
    entries, data, off = b"", b"", 6 + 16 * len(images)
    for size, blob in sorted(images.items()):
        entries += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(blob), off)
        data += blob; off += len(blob)
    with open(os.path.join(OUT, rel), "wb") as fh:
        fh.write(head + entries + data)


for folder in ("svg", "png", "avatar", "favicon", "social", "email"):
    shutil.rmtree(os.path.join(OUT, folder), ignore_errors=True)

# ---------- wordmarks and lockups ----------
# scheme: (ink, square, tagline, background of the preview / social files)
SCHEMES = {
    "color":  (BLACK, ORANGE, GREY, WHITE),          # on white and light grounds
    "dark":   (INK, ORANGE, LIGHT_GREY, BLACK),      # on black: the website's
    "orange": (BLACK, WHITE, ON_ORANGE_SOFT, ORANGE),  # on orange: the square turns white
    "ink":    (INK, INK, INK, BLACK),                # one colour, the site's off-white
    "black":  (BLACK, BLACK, BLACK, WHITE),          # one colour: stamps, engraving, fax
    "white":  (WHITE, WHITE, WHITE, BLACK),
}
for scheme, (ink, square, tag, _) in SCHEMES.items():
    s = svg(WW, WH, wordmark(0, 0, 1, ink, square), pad=CLEAR)
    write(f"svg/wordmark-{scheme}.svg", s); png(s, f"png/wordmark-{scheme}.png", 1600)
    w, h, body = lockup(ink, square, tag)
    s = svg(w, h, body, pad=CLEAR)
    write(f"svg/logo-{scheme}.svg", s); png(s, f"png/logo-{scheme}.png", 1600)

# ---------- icons: the tm knocked out of a tile (transparent letters) ----------
ICONS = {"orange": ORANGE, "black": BLACK, "white": WHITE}
for nm, tile in ICONS.items():
    s = svg(256, 256, icon(0, 0, 256, tile))
    write(f"svg/icon-{nm}.svg", s); png(s, f"png/icon-{nm}.png", 1024)

# ---------- avatars: solid letters on a full-bleed ground, sized for a round crop ----------
AVATARS = {"orange": (ORANGE, BLACK), "black": (BLACK, ORANGE), "white": (WHITE, ORANGE)}
AVATAR_SCALE = 0.84          # the tm's corners stay 10% inside the circle
for nm, (ground, letters) in AVATARS.items():
    for shape in ("square", "circle"):
        s = svg(256, 256, icon(0, 0, 256, ground, letters, AVATAR_SCALE, shape))
        write(f"avatar/avatar-{nm}-{shape}.svg", s); png(s, f"avatar/avatar-{nm}-{shape}.png", 1024)

# ---------- favicons: the orange tile with the tm in black (the site's look, legible on any tab) ----------
fav = svg(256, 256, icon(0, 0, 256, ORANGE, BLACK))
write("favicon/favicon.svg", fav)
ico("favicon/favicon.ico", {sz: render(fav, sz) for sz in (16, 32, 48)})
for sz in (16, 32, 48):
    png(fav, f"favicon/favicon-{sz}.png", sz)
png(fav, "favicon/apple-touch-icon.png", 180)
png(fav, "favicon/icon-192.png", 192)
png(fav, "favicon/icon-512.png", 512)
# maskable: the tm inside the central 80% circle every launcher keeps
png(svg(256, 256, icon(0, 0, 256, ORANGE, BLACK, 0.78)), "favicon/icon-maskable-512.png", 512)
write("favicon/site.webmanifest", """{
  "name": "Thomas Miller · Développeur web",
  "short_name": "Thomas Miller",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" },
    {
      "src": "/icon-maskable-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ],
  "theme_color": "#121212",
  "background_color": "#121212",
  "display": "browser"
}
""")

# ---------- email signature mark (served from the site as /email/mark.png) ----------
png(fav, "email/mark.png", 128)


# ---------- social ----------
def social(w, h, scheme, rel, width_share):
    ink, square, tag, bg = SCHEMES[scheme]
    lw, lh, body = lockup(ink, square, tag)
    k = w * width_share / lw
    body = f'<g transform="translate({f((w - lw * k) / 2)} {f((h - lh * k) / 2)}) scale({k:.5f})">{body}</g>'
    s = svg(w, h, body, bg=bg); write(rel.replace(".png", ".svg"), s); png(s, rel, w)


social(1200, 630, "color", "social/og-image-light.png", 0.42)
social(1200, 630, "dark", "social/og-image-dark.png", 0.42)
social(1200, 630, "orange", "social/og-image-orange.png", 0.42)
social(1584, 396, "dark", "social/linkedin-banner-dark.png", 0.3)


# ---------- preview.png: every variant at a glance ----------
def preview():
    cw, ch, gap = 500, 270, 10
    cells = []
    for scheme in ("color", "dark", "orange", "black", "white", "ink"):
        ink, square, tag, bg = SCHEMES[scheme]
        lw, lh, body = lockup(ink, square, tag)
        k = cw * 0.6 / lw
        cells.append((bg, f'<g transform="translate({f((cw - lw * k) / 2)} {f((ch - lh * k) / 2)}) scale({k:.5f})">{body}</g>'))
    for scheme in ("dark", "color"):
        ink, square, _, bg = SCHEMES[scheme]
        k = cw * 0.66 / WW
        cells.append((bg, wordmark((cw - WW * k) / 2, (ch - WH * k) / 2, k, ink, square)))
    for nm, bg in (("orange", BLACK), ("orange", WHITE), ("black", WHITE), ("white", BLACK)):
        cells.append((bg, icon((cw - 180) / 2, (ch - 180) / 2, 180, ICONS[nm])))
    for nm in ("orange", "black", "white"):
        ground, letters = AVATARS[nm]
        cells.append(("#e6e6e2", icon((cw - 220) / 2, (ch - 220) / 2, 220, ground, letters, AVATAR_SCALE, "circle")))
    # the favicon at its real sizes, and the header size of the wordmark
    small = "".join(icon(178 + x, 104 - sz, sz, ORANGE, BLACK) for x, sz in ((0, 16), (40, 32), (96, 48)))
    k = 22 / WH
    small += wordmark((cw - WW * k) / 2, 150, k, INK, ORANGE)
    cells.append((BLACK, small))
    cols = 4
    rows = (len(cells) + cols - 1) // cols
    W, H = cols * cw + (cols + 1) * gap, rows * ch + (rows + 1) * gap
    out = [f'<rect width="{W}" height="{H}" fill="#8a8a86"/>']
    for i, (bg, body) in enumerate(cells):
        x, y = gap + (i % cols) * (cw + gap), gap + (i // cols) * (ch + gap)
        out.append(f'<g transform="translate({x} {y})"><rect width="{cw}" height="{ch}" fill="{bg}"/>{body}</g>')
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{"".join(out)}</svg>'
    png(s, "preview.png", W)


preview()
print("done")
