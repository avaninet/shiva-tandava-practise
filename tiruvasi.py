"""Tiruvasi: a ring of fire on a plinth, enclosing a hand drum (damaru) and the young crescent.

One geometry, several colourings. viewBox 0 0 240 236.
Angles are measured clockwise from straight up, in degrees.
"""
import math
import sys

CX, CY = 120.0, 122.0
R_IN, R_OUT = 67.0, 79.0
PLINTH_TOP = CY + R_OUT - 1.0
VB_W, VB_H = 240, 236


def f(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def polar(r, deg, cx=CX, cy=CY):
    a = math.radians(deg)
    return cx + r * math.sin(a), cy - r * math.cos(a)


def path(pts):
    return " ".join(op + " ".join(f"{f(x)} {f(y)}" for x, y in ps) for op, ps in pts) + " Z"


def mirror(pts):
    return [(op, [(-x, y) for x, y in ps]) for op, ps in pts]


# ---------- flames ----------
def tongue_main(w, L):
    """Leaning teardrop: base on y=0, tip toward -y, leaning and curling to +x."""
    return [("M", [(-w / 2, 0)]),
            ("C", [(-w * 0.75, -0.38 * L), (-0.12 * L, -0.72 * L), (0.24 * L, -L)]),
            ("C", [(0.04 * L, -0.80 * L), (0.26 * L, -0.55 * L), (w * 0.52, -0.22 * L)]),
            ("C", [(w * 0.58, -0.10 * L), (w * 0.50, -0.03 * L), (w / 2, 0)])]


def tongue_second(w, L):
    """Smaller tongue rising from the shoulder on the curl side."""
    return [("M", [(w * 0.05, -0.10 * L)]),
            ("C", [(w * 0.10, -0.40 * L), (w * 0.55, -0.52 * L), (w * 0.95, -0.68 * L)]),
            ("C", [(w * 0.70, -0.46 * L), (w * 0.85, -0.30 * L), (w * 0.55, -0.02 * L)]),
            ("L", [(w * 0.05, -0.02 * L)])]


def tongue_inner(w, L):
    return [("M", [(-w * 0.18, 0)]),
            ("C", [(-w * 0.35, -0.25 * L), (-0.04 * L, -0.48 * L), (0.10 * L, -0.68 * L)]),
            ("C", [(0.02 * L, -0.50 * L), (0.12 * L, -0.35 * L), (w * 0.22, -0.12 * L)]),
            ("L", [(w * 0.20, 0)])]


def tongue_top(w, L):
    """The crowning flame at the apex: symmetric, three tongues."""
    side = tongue_second(w * 0.95, L * 0.92)
    centre = [("M", [(-w * 0.42, 0)]),
              ("C", [(-w * 0.62, -0.36 * L), (-w * 0.16, -0.70 * L), (0, -L)]),
              ("C", [(w * 0.16, -0.70 * L), (w * 0.62, -0.36 * L), (w * 0.42, 0)])]
    inner = [("M", [(-w * 0.14, 0)]),
             ("C", [(-w * 0.26, -0.28 * L), (-w * 0.06, -0.50 * L), (0, -0.66 * L)]),
             ("C", [(w * 0.06, -0.50 * L), (w * 0.26, -0.28 * L), (w * 0.14, 0)])]
    return [side, mirror(side)], centre, inner


FLAME_STEP = 15.0
FLAME_SPAN = 120.0


def flame_set(w=17.0, L=31.0, top_w=19.0, top_L=40.0):
    """Yield (angle, [back paths], main path, inner path)."""
    n = int(round(FLAME_SPAN / FLAME_STEP))
    for k in range(-n, n + 1):
        th = k * FLAME_STEP
        if k == 0:
            backs, main, inner = tongue_top(top_w, top_L)
            yield th, [path(b) for b in backs], path(main), path(inner)
            continue
        # tips curl toward world-up: right half curls to local -x, left half to local +x
        flip = th > 0
        m, s, i = tongue_main(w, L), tongue_second(w, L), tongue_inner(w, L)
        if flip:
            m, s, i = mirror(m), mirror(s), mirror(i)
        yield th, [path(s)], path(m), path(i)


# ---------- ring, plinth ----------
def circle_d(r, cx=CX, cy=CY):
    return (f"M{f(cx - r)} {f(cy)} A{f(r)} {f(r)} 0 1 0 {f(cx + r)} {f(cy)} "
            f"A{f(r)} {f(r)} 0 1 0 {f(cx - r)} {f(cy)} Z")


def ring_path():
    return circle_d(R_OUT) + " " + circle_d(R_IN)


def plinth():
    t = PLINTH_TOP
    return [(78.0, t, 84.0, 6.0), (62.0, t + 6, 116.0, 8.0)]


def beads_ring(r=61.5, step=10.0):
    return [polar(r, a) for a in [i * step for i in range(int(360 / step))]]


# ---------- damaru ----------
DRUM_C = (124.0, 130.0)
DRUM_TILT = -78.0
HL, HR = 34.0, 22.0   # half length, head radius


def drum_body():
    """Two bowls joined at the waist; the far (left) head shows only its outer edge."""
    pts = [("M", [(-HL, -HR)]),
           ("C", [(-HL + 13, -HR + 2), (-9, -9), (-4, -5.5)]),
           ("L", [(4, -5.5)]),
           ("C", [(9, -9), (HL - 13, -HR + 2), (HL, -HR)]),
           ("L", [(HL, HR)]),
           ("C", [(HL - 13, HR - 2), (9, 9), (4, 5.5)]),
           ("L", [(-4, 5.5)]),
           ("C", [(-9, 9), (-HL + 13, HR - 2), (-HL, HR)])]
    d = path(pts)[:-2]  # drop the Z, close with the far head's edge
    d += f" A4.5 {f(HR)} 0 0 1 {f(-HL)} {f(-HR)} Z"
    return d


def drum_lacing():
    out = []
    n = 4
    for i in range(n):
        ya = -HR + 4 + i * (2 * HR - 8) / (n - 1)
        out.append(f"M{f(-HL)} {f(ya)} L{f(HL)} {f(-ya)}")
    return out


def to_world(x, y):
    a = math.radians(DRUM_TILT)
    return (DRUM_C[0] + x * math.cos(a) - y * math.sin(a),
            DRUM_C[1] + x * math.sin(a) + y * math.cos(a))


def drum_cords():
    """Cords hang from the waist under gravity, so they are drawn untilted."""
    x0, y0 = to_world(0, 0)
    kx, ky = x0, y0 + 5
    left = (x0 - 19, ky + 20)
    right = (x0 + 17, ky + 23)
    cords = [f"M{f(x0)} {f(y0)} L{f(kx)} {f(ky)}",
             f"M{f(kx)} {f(ky)} C{f(kx - 3)} {f(ky + 7)} {f(left[0] + 3)} {f(left[1] - 8)} {f(left[0])} {f(left[1])}",
             f"M{f(kx)} {f(ky)} C{f(kx + 3)} {f(ky + 7)} {f(right[0] - 3)} {f(right[1] - 8)} {f(right[0])} {f(right[1])}"]
    beads = [(left[0], left[1] + 3.6), (right[0], right[1] + 3.6)]
    return cords, (kx, ky), beads


# ---------- crescent ----------
def crescent(cx=86.0, cy=99.0, r=15.0, ri=13.2, dy=-6.8):
    """Young moon with its horns up, as the evening crescent is seen in India."""
    y = (r * r - ri * ri + dy * dy) / (2 * dy)
    x = math.sqrt(max(r * r - y * y, 0))
    p1, p2 = (cx - x, cy + y), (cx + x, cy + y)
    return (f"M{f(p1[0])} {f(p1[1])} A{f(r)} {f(r)} 0 1 0 {f(p2[0])} {f(p2[1])} "
            f"A{f(ri)} {f(ri)} 0 1 1 {f(p1[0])} {f(p1[1])} Z")


# ---------- colourings ----------
INK = "#1E1610"
STYLES = {
    "ink": dict(flame="#B5281C", flame_back="#B5281C", flame_inner="#E3AF3F", line=INK, sw=2.1,
                ring="#E3AF3F", beads=INK, plinth="#E3AF3F",
                drum="#E3AF3F", face="#F4E7C7", lace=INK, band="#B5281C", cord=INK, bead="#B5281C",
                moon="#F4E7C7"),
    "bronze": dict(flame="url(#fl)", flame_back="url(#fl2)", flame_inner="#FFD98C", line=None, sw=0,
                   ring="url(#bz)", beads="#F2CB82", plinth="url(#bz)",
                   drum="url(#bz2)", face="#E9CC92", lace="#6A421D", band="#F0C77C", cord="#D7A75E", bead="#F0C77C",
                   moon="#F5E8C8"),
    "flat": dict(flame="#C23020", flame_back="#C23020", flame_inner=None, line=None, sw=0,
                 ring="#2B2926", beads=None, plinth="#2B2926",
                 drum="#2C4A72", face="#E7E3DB", lace="#E7E3DB", band="#2B2926", cord="#2B2926", bead="#C23020",
                 moon="#2B2926"),
    "mono": dict(flame="currentColor", flame_back="currentColor", flame_inner=None, line=None, sw=0,
                 ring="currentColor", beads=None, plinth="currentColor",
                 drum="currentColor", face=None, lace=None, band="currentColor", cord="currentColor",
                 bead="currentColor", moon="currentColor"),
}

DEFS = {
    "bronze": """<defs>
<linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EDC077"/><stop offset=".5" stop-color="#B27C3C"/><stop offset="1" stop-color="#6C4320"/></linearGradient>
<linearGradient id="bz2" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#E9B96C"/><stop offset=".55" stop-color="#B07A3B"/><stop offset="1" stop-color="#704622"/></linearGradient>
<radialGradient id="fl" cx="120" cy="122" r="122" gradientUnits="userSpaceOnUse"><stop offset=".62" stop-color="#C2421A"/><stop offset=".8" stop-color="#EC7629"/><stop offset="1" stop-color="#F8BA52"/></radialGradient>
<radialGradient id="fl2" cx="120" cy="122" r="122" gradientUnits="userSpaceOnUse"><stop offset=".62" stop-color="#A9351A"/><stop offset=".85" stop-color="#D85F24"/><stop offset="1" stop-color="#EE9A40"/></radialGradient>
</defs>""",
}


def svg(style="ink", title="A ring of fire on a plinth, around a hand drum and a crescent moon",
        ident="tv", size=None, detail=True, *, decorative=False):
    st = STYLES[style]
    line, sw = st["line"], st["sw"]

    def paint(v):
        return v.replace("url(#", f"url(#{ident}-") if v else "none"

    def strk(width=None):
        return (f' stroke="{line}" stroke-width="{f(width or sw)}" stroke-linejoin="round" stroke-linecap="round"'
                if line else "")

    size_attr = f' width="{size}" height="{round(size * VB_H / VB_W)}"' if size else ""
    attrs = ('class="emblem" aria-hidden="true" focusable="false"' if decorative
             else f'role="img" aria-labelledby="{ident}-t"')
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VB_W} {VB_H}"{size_attr} {attrs}>']
    if not decorative:
        out.append(f'<title id="{ident}-t">{title}</title>')
    if style in DEFS:
        out.append(DEFS[style].replace('id="', f'id="{ident}-'))

    # flames (behind the ring)
    backs, mains, inners = [], [], []
    for th, b, m, i in flame_set():
        tf = f'transform="rotate({f(th)} {f(CX)} {f(CY)}) translate({f(CX)} {f(CY - R_OUT + 4)})"'
        backs += [f'<path {tf} d="{d}"/>' for d in b]
        mains.append(f'<path {tf} d="{m}"/>')
        inners.append(f'<path {tf} d="{i}"/>')
    out.append(f'<g fill="{paint(st["flame_back"])}"{strk()}>' + "".join(backs) + "</g>")
    out.append(f'<g fill="{paint(st["flame"])}"{strk()}>' + "".join(mains) + "</g>")
    if st["flame_inner"] and detail:
        out.append(f'<g fill="{st["flame_inner"]}">' + "".join(inners) + "</g>")

    # ring and plinth
    for x, y, w, h in plinth():
        out.append(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="1.5" fill="{paint(st["plinth"])}"{strk()}/>')
    out.append(f'<path fill-rule="evenodd" d="{ring_path()}" fill="{paint(st["ring"])}"{strk()}/>')
    if st["beads"] and detail:
        out.append(f'<g fill="{st["beads"]}">' + "".join(
            f'<circle cx="{f(x)}" cy="{f(y)}" r="1.8"/>' for x, y in beads_ring()) + "</g>")

    # drum
    g = f'<g transform="translate({f(DRUM_C[0])} {f(DRUM_C[1])}) rotate({f(DRUM_TILT)})">'
    g += f'<path d="{drum_body()}" fill="{paint(st["drum"])}"{strk()}/>'
    if st["lace"] and detail:
        g += f'<clipPath id="{ident}-dc"><path d="{drum_body()}"/></clipPath>'
        g += (f'<g clip-path="url(#{ident}-dc)" stroke="{st["lace"]}" stroke-width="1.3" fill="none" opacity=".8">' +
              "".join(f'<path d="{d}"/>' for d in drum_lacing()) + "</g>")
    # near head: its face is turned toward us, so it shows as an ellipse
    face = st["face"] or st["drum"]
    g += f'<ellipse cx="{f(HL)}" cy="0" rx="5.5" ry="{f(HR)}" fill="{paint(face)}"{strk()}/>'
    if style == "flat":
        g += f'<ellipse cx="{f(HL)}" cy="0" rx="5.5" ry="{f(HR)}" fill="none" stroke="{st["ring"]}" stroke-width="2.2"/>'
    g += f'<rect x="-5" y="-8" width="10" height="16" rx="2" fill="{paint(st["band"])}"{strk(1.6)}/>'
    g += "</g>"
    out.append(g)

    # the striker cords hang in front of the lower bowl
    cords, knot, beads = drum_cords()
    cw = 1.9 if style != "mono" else 2.6
    cord_col = st["cord"] if style != "mono" else "currentColor"
    out.append(f'<g stroke="{cord_col}" stroke-width="{f(cw)}" fill="none" stroke-linecap="round">' +
               "".join(f'<path d="{d}"/>' for d in cords) + "</g>")
    for x, y in beads:
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="4.2" fill="{paint(st["bead"])}"{strk(1.6)}/>')

    out.append(f'<path d="{crescent()}" fill="{paint(st["moon"])}"{strk()}/>')
    out.append("</svg>")
    return "\n".join(out)


if __name__ == "__main__":
    print(svg(sys.argv[1] if len(sys.argv) > 1 else "ink"))
