"""Construct the logo's outlines from Outfit and write them to logo_geometry.py.

Usage (from brand/, with the kit's venv, which needs skia-pathops for this script only):
    .venv/bin/python build_geometry.py

The logo is "tmiller" in Outfit 600 (fonts/Outfit.ttf, variable). The t is rebuilt out of the m's first
stem (one tm ligature), the ligature leans 11 degrees (an oblique around the baseline), "iller" stands
upright, and the i's round dot is replaced by an orange square exactly one i stem wide whose top sits
where the dot's top was. The icon is the same tm ligature at Outfit 700, 11/16 of the tile wide,
knocked out of a full-bleed square.

This script is the only one that reads Outfit and does boolean path operations. The other build scripts
(build_kit.py, build_og.py, build_cards.py) only read the path data it writes, so they run without
skia-pathops. Re-run it only to change the construction; the numbers below are the final ones.

Coordinates: size 100 = 1 em, baseline y = 0, y pointing down.
"""
import io, math, os
import pathops
import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts/Outfit.ttf")
OUT = os.path.join(HERE, "logo_geometry.py")

WORD_WEIGHT = 600      # the wordmark
ICON_WEIGHT = 700      # the icon's tm (heavier: it is seen small)
LEAN = 11.0            # degrees, the tm ligature only
LEAN_GAP = 3.5         # extra space after the leaning tm (1/100 em): the lean narrows the m-i gap at the top
ICON_FILL = 11 / 16    # the icon's tm is this share of the tile's width
ICON_NUDGE = (2.0, -4.0)  # optical centring in the 256 tile: the bbox-centred tm reads low and a hair left


# ---------- font access ----------
_cache = {}


def instance(wght):
    if wght not in _cache:
        tt = instantiateVariableFont(TTFont(FONT), {"wght": wght}, inplace=False)
        buf = io.BytesIO(); tt.save(buf)
        _cache[wght] = (tt, buf.getvalue())
    return _cache[wght]


def clean(p):
    try:
        return pathops.simplify(p, clockwise=True)
    except Exception:
        return p


def glyph(name, wght, x=0.0, y=0.0):
    tt, _ = instance(wght)
    s = 100 / tt["head"].unitsPerEm
    gs = tt.getGlyphSet()
    p = pathops.Path()
    gs[name].draw(TransformPen(p.getPen(glyphSet=gs), (s, 0, 0, -s, x, y)))
    return clean(p)


def cmap(ch, wght):
    return instance(wght)[0].getBestCmap()[ord(ch)]


def advance(ch, wght):
    tt, _ = instance(wght)
    return tt["hmtx"][cmap(ch, wght)][0] * 100 / tt["head"].unitsPerEm


def shape(text, wght, x0=0.0):
    """Glyphs of `text` shaped by HarfBuzz (kerning on), placed from pen x0."""
    tt, data = instance(wght)
    s = 100 / tt["head"].unitsPerEm
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hb.Font(hb.Face(data)), buf, {"kern": True, "liga": True})
    order = tt.getGlyphOrder()
    out, pen = [], x0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        x, y = pen + pos.x_offset * s, -pos.y_offset * s
        out.append({"char": text[info.cluster], "path": glyph(order[info.codepoint], wght, x, y)})
        pen += pos.x_advance * s
    return out


# ---------- path helpers (pathops booleans) ----------
def rect(x0, y0, x1, y1):
    p = pathops.Path(); x0, x1 = sorted((x0, x1)); y0, y1 = sorted((y0, y1))
    p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.close()
    return p


def poly(pts):
    p = pathops.Path(); p.moveTo(*pts[0])
    for q in pts[1:]:
        p.lineTo(*q)
    p.close(); return clean(p)


def union(*ps):
    acc = pathops.Path()
    for p in ps:
        acc = pathops.op(acc, p, pathops.PathOp.UNION, clockwise=True)
    return acc


def diff(a, b):
    return pathops.op(a, b, pathops.PathOp.DIFFERENCE, clockwise=True)


def inter(a, b):
    return pathops.op(a, b, pathops.PathOp.INTERSECTION, clockwise=True)


def xform(p, a, b, c, d, e, f):
    q = pathops.Path(); p.draw(TransformPen(q.getPen(), (a, b, c, d, e, f))); return q


def move(p, dx, dy=0.0):
    return xform(p, 1, 0, 0, 1, dx, dy)


def skew(p, deg):
    """Oblique: lean right by deg around the baseline."""
    return xform(p, 1, 0, -math.tan(math.radians(deg)), 1, 0, 0)


def hscan(p, y):
    """x runs of the shape in a thin horizontal strip at y."""
    s = inter(p, rect(-1e4, y - 0.1, 1e4, y + 0.1))
    return sorted((c.bounds[0], c.bounds[2]) for c in s.contours)


def vscan(p, x):
    s = inter(p, rect(x - 0.1, -1e4, x + 0.1, 1e4))
    return sorted((c.bounds[1], c.bounds[3]) for c in s.contours)


def d(p, dx=0.0, dy=0.0):
    def num(v):
        s = f"{v:.2f}".rstrip("0").rstrip(".")
        return "0" if s in ("-0", "") else s
    pen = SVGPathPen(None, ntos=num)
    move(p, dx, dy).draw(pen)
    return pen.getCommands()


# ---------- the tm ligature ----------
def tm(wght):
    """The t grown out of the m's first stem: the t's ascender rebuilt at the m's stem width, keeping
    the t's own top cut, with the t's left arm (crossbar) attached. Returns (path, advance)."""
    xh = -glyph(cmap("x", wght), wght).bounds[1]
    t = glyph(cmap("t", wght), wght)
    m = glyph(cmap("m", wght), wght)
    ts = hscan(t, -xh * 0.4)[0]                 # the t's stem
    cy0, cy1 = vscan(t, ts[1] + 1.0)[0]         # its crossbar, top and bottom
    bar = hscan(t, (cy0 + cy1) / 2)
    tl = bar[0][0]                              # the crossbar's left end
    a0, a1 = hscan(m, -xh * 0.4)[0]             # the m's first stem
    yl = vscan(t, ts[0] + 0.25)[0][0]; yr = vscan(t, ts[1] - 0.25)[0][0]
    asc = poly([(a0, yl), (a1, yr), (a1, -xh * 0.5), (a0, -xh * 0.5)])
    arm = inter(t, rect(-1e3, cy0 - 0.5, ts[0] + 0.02, cy1 + 0.5))
    arm = inter(move(arm, a0 - ts[0]), rect(-1e3, cy0, a0 + 0.5, cy1))
    top = union(asc, arm)
    sh = tl - top.bounds[0]                     # keep the t's left edge where the font has it
    return move(union(m, top), sh), advance("m", wght) + sh


def wordmark():
    lig, adv = tm(WORD_WEIGHT)
    ink = [skew(lig, LEAN)]
    xh = -glyph(cmap("x", WORD_WEIGHT), WORD_WEIGHT).bounds[1]
    square = None
    for g in shape("iller", WORD_WEIGHT, adv + LEAN_GAP):
        if g["char"] == "i" and square is None:
            cs = sorted(g["path"].contours, key=lambda c: c.bounds[1])
            dot, stem = cs[0].bounds, union(*[contour_path(c) for c in cs[1:]])
            s0, s1 = hscan(stem, -xh * 0.5)[0]
            square = (s0, dot[1], s1, dot[1] + (s1 - s0))   # one stem wide, top on the old dot's top
            ink.append(stem)
        else:
            ink.append(g["path"])
    return union(*ink), square, xh


def contour_path(c):
    q = pathops.Path(); c.draw(q.getPen()); return clean(q)


def icon_tm():
    lig, _ = tm(ICON_WEIGHT)
    p = skew(lig, LEAN)
    b = p.bounds
    s = 256 * ICON_FILL / (b[2] - b[0])
    return xform(p, s, 0, 0, s, 128 - s * (b[0] + b[2]) / 2 + ICON_NUDGE[0],
                 128 - s * (b[1] + b[3]) / 2 + ICON_NUDGE[1])


def main():
    ink, sq, xh = wordmark()
    b = ink.bounds
    dx = -b[0]                                  # ink starts at x = 0
    sq = tuple(round(v, 2) for v in (sq[0] + dx, sq[1], sq[2] + dx, sq[3]))
    box = (0.0, round(min(b[1], sq[1]), 2), round(b[2] + dx, 2), round(b[3], 2))
    foot = round(hscan(ink, -0.5)[0][0] + dx, 2)   # the leaning t's foot, where a line under the mark starts
    icon = icon_tm()
    src = f'''"""The logo's outlines. GENERATED by build_geometry.py from fonts/Outfit.ttf: do not edit by hand.

Wordmark units: 1/100 em of Outfit {WORD_WEIGHT}, baseline y = 0, y pointing down, ink starting at x = 0.
WORD_INK is everything drawn in ink (the leaning tm and "iller" without the i's dot); WORD_TITTLE is the
square that replaces the dot (x0, y0, x1, y1), drawn in orange. WORD_BOX is (x0, y0, x1, y1) of the
whole mark: y0 is the top of the l, y1 the lowest overshoot (the e) just under the baseline.
ICON_TM is the icon's tm in a 0..256 tile; the icon is the tile minus this shape.
"""

WORD_INK = "{d(ink, dx)}"
WORD_TITTLE = {sq}
WORD_BOX = {box}
STEM = {round(sq[2] - sq[0], 2)}          # the i's stem width = the square's side
FOOT_X = {foot}         # left edge of the t's foot on the baseline
X_HEIGHT = {round(xh, 2)}
LEAN = {LEAN}

ICON_TM = "{d(icon)}"
'''
    with open(OUT, "w") as f:
        f.write(src)
    print(f"wrote {os.path.relpath(OUT, HERE)}: word box {box}, square {sq}, icon tm {tuple(round(v, 2) for v in icon.bounds)}")


if __name__ == "__main__":
    main()
