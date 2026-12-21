"""Write garland.svg: a 9-slice tile for CSS border-image (a thin pine garland with berries).
Tile 60x60, border band 12 px on every side; the centre is empty."""
import math, random, sys
out = sys.argv[1]
rnd = random.Random(1225)
S, B = 60, 12
greens = ["#1f3f2b", "#2b5a3c", "#3a7350", "#4f8a5e", "#2f6845"]
parts = []

def needle(x, y, a, ln, col, w=1.1):
    x2, y2 = x + math.cos(a) * ln, y + math.sin(a) * ln
    parts.append(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{col}" stroke-width="{w}" stroke-linecap="round"/>')

def band(points):
    # points: list of (x, y, dir) along the band centre; dir is the band's direction in radians
    for x, y, d in points:
        for side in (-1, 1):
            a = d + side * (0.55 + rnd.random() * 0.35) + (rnd.random() - .5) * .3
            needle(x, y, a, 4.2 + rnd.random() * 2.2, rnd.choice(greens))
        # a needle along the twig, for density
        needle(x, y, d + (rnd.random() - .5) * .6, 3 + rnd.random() * 2, rnd.choice(greens), .9)

c = B / 2
# twig lines under the needles
parts.append(f'<rect x="{c-0.6}" y="{c-0.6}" width="{S-2*c+1.2}" height="{S-2*c+1.2}" fill="none" stroke="#3b2a1e" stroke-width="1.2"/>')
step = 2.4
pts = []
for t in [i * step for i in range(int(S / step) + 1)]:
    pts += [(t, c, 0), (S - t, S - c, math.pi), (c, S - t, -math.pi / 2), (S - c, t, math.pi / 2)]
rnd.shuffle(pts)
band(pts)
# berries: a few per tile, plus a cluster in each corner
berries = [(c + 1.5, c + 1, 1.9), (S - c - 1, c + 1.5, 1.7), (c + 1, S - c - 1.5, 1.7), (S - c - 1.5, S - c - 1, 1.9),
           (S / 2 + 3, c - 1, 1.5), (S / 2 - 4, S - c + 1, 1.5), (c - 1, S / 2 + 2, 1.5), (S - c + 1, S / 2 - 3, 1.5)]
for x, y, r in berries:
    parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="#c8364b"/><circle cx="{x-r*.35:.1f}" cy="{y-r*.35:.1f}" r="{r*.32:.2f}" fill="#fff" opacity=".7"/>')
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">' + "".join(parts) + "</svg>"
open(out, "w").write(svg)
print(len(svg), "bytes")
