#!/usr/bin/env python3
"""Génère les icônes Boules (1024×1024) : deux boules d'encre sur crème / vert / orange.
Composition de logo-boules.html. Usage : python3 scripts/make-icons.py (depuis la racine)."""
from PIL import Image, ImageDraw

S = 1024
SS = 4  # suréchantillonnage pour des bords lisses
INK = (0x2C, 0x26, 0x20)
BACKGROUNDS = {
    'assets/icon-enow-marque.png': (0xF4, 0xEF, 0xE7),
    'assets/app-icons-alt/BoulesVert.png': (0x86, 0xB3, 0x7A),
    'assets/app-icons-alt/BoulesOrange.png': (0xDD, 0x6B, 0x3C),
}

R, r, GAP, DY = 0.24, 0.12, 0.07, 0.1
X0 = (1 - (2 * r + GAP + 2 * R)) / 2
SMALL = (X0 + r, 0.5 + DY, r)
BIG = (X0 + 2 * r + GAP + R, 0.5 - DY * 0.6, R)


def balls(bg, scale=1.0):
    """bg : couleur RVB ou None (transparent). scale : réduit la composition au centre."""
    n = S * SS
    mode, fill = ('RGBA', (0, 0, 0, 0)) if bg is None else ('RGB', bg)
    im = Image.new(mode, (n, n), fill)
    d = ImageDraw.Draw(im)
    for cx, cy, rad in (SMALL, BIG):
        cx = 0.5 + (cx - 0.5) * scale
        cy = 0.5 + (cy - 0.5) * scale
        rad *= scale
        d.ellipse([(cx - rad) * n, (cy - rad) * n, (cx + rad) * n, (cy + rad) * n], fill=INK)
    return im.resize((S, S), Image.LANCZOS)


if __name__ == '__main__':
    for path, bg in BACKGROUNDS.items():
        balls(bg).save(path)
        print('écrit', path)
    balls(None, 0.66).save('assets/adaptive-icon.png')  # Android : zone sûre, fond vert dans app.json
    print('écrit assets/adaptive-icon.png')
    balls(None).save('assets/splash-icon.png')  # fond crème dans app.json
    print('écrit assets/splash-icon.png')
