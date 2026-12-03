#!/usr/bin/env python3
"""Generate OpenGraph share assets into dist/ after the vite build:
  dist/og/cover.png              - app-level share image
  dist/og/<routine-id>.png       - per-routine share image (theme colors)
  dist/r/<routine-id>/index.html - static page with OG tags + redirect into the app
Runs in CI (deploy workflow) and locally. Requires: pillow."""
import json
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'src/data/routines')
DIST = os.path.join(ROOT, 'dist')
SITE = 'https://self-coach.github.io'
W, H = 1200, 630

FONTS_BOLD = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
]
FONTS_REG = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/TTF/DejaVuSans.ttf',
]

def font(size, bold=True):
    for p in (FONTS_BOLD if bold else FONTS_REG):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def hx(c):
    c = c.lstrip('#')
    return tuple(int(c[i:i+2], 16) for i in (0, 2, 4))

def base_img(bg):
    im = Image.new('RGB', (W, H), hx(bg))
    d = ImageDraw.Draw(im)
    for y in range(H):
        f = 1 - 0.25 * (y / H)
        d.line([(0, y), (W, y)], fill=tuple(int(v * f) for v in hx(bg)))
    return im, d

def pill(d, xy, text, fg, fill=None, outline=None):
    x, y = xy
    f = font(30, bold=False)
    tw = d.textlength(text, font=f)
    d.rounded_rectangle([x, y, x + tw + 56, y + 62], radius=31,
                        fill=hx(fill) if fill else None,
                        outline=hx(outline) if outline else None, width=3)
    d.text((x + 28, y + 14), text, font=f, fill=hx(fg))
    return x + tw + 56

def routine_og(desc, out):
    t = desc['theme']
    im, d = base_img(t['bg'])
    accent, text, dim = t['accent'], t['text'], t['textDim']
    cx, cy, R, w = W - 220, 230, 150, 40
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=hx(accent), width=w)
    d.ellipse([cx - 24, cy - 24, cx + 24, cy + 24], fill=hx(text))
    d.text((80, 90), 'SELF COACH', font=font(40), fill=hx(accent))
    name = desc['name']
    nf = font(96)
    while d.textlength(name, font=nf) > W - 480 and nf.size > 48:
        nf = font(nf.size - 6)
    d.text((80, 230), name, font=nf, fill=hx(text))
    d.text((80, 230 + nf.size + 36), desc['tagline'], font=font(38, bold=False), fill=hx(dim))
    x = pill(d, (80, H - 125), 'Free - No account', dim, outline=dim)
    pill(d, (x + 24, H - 125), 'Train in 15 min', t['bg'], fill=accent)
    im.save(out, 'PNG')

def cover_og(out):
    im, d = base_img('#0a0a0c')
    gold, text, dim = '#ffc020', '#f5f5f7', '#9a9aa0'
    cx, cy, R, w = W - 220, 230, 150, 40
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=hx(gold), width=w)
    d.ellipse([cx - 24, cy - 24, cx + 24, cy + 24], fill=hx(text))
    d.text((80, 90), 'SELF COACH', font=font(40), fill=hx(gold))
    d.text((80, 210), 'Coach-crafted', font=font(92), fill=hx(text))
    d.text((80, 320), 'routines.', font=font(92), fill=hx(text))
    d.text((80, 450), 'Benchmarked to your level. Adjusts every week.', font=font(38, bold=False), fill=hx(dim))
    pill(d, (80, H - 120), 'Free - No account - Works offline', dim, outline=dim)
    im.save(out, 'PNG')

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{name} — Self Coach</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Self Coach">
<meta property="og:title" content="{name} — Self Coach">
<meta property="og:description" content="{tagline}">
<meta property="og:image" content="{site}/og/{rid}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="{site}/r/{rid}/">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{name} — Self Coach">
<meta name="twitter:description" content="{tagline}">
<meta name="twitter:image" content="{site}/og/{rid}.png">
<meta http-equiv="refresh" content="0; url=/#/r/{rid}">
<style>body{{background:{bg};color:{text};font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}}a{{color:{accent}}}</style>
</head>
<body>
<p>Opening <a href="/#/r/{rid}">{name}</a> in Self Coach…</p>
<script>location.replace('/#/r/{rid}');</script>
</body>
</html>
"""

def main():
    manifest = json.load(open(os.path.join(DATA, 'manifest.json')))
    og_dir = os.path.join(DIST, 'og')
    os.makedirs(og_dir, exist_ok=True)
    cover_og(os.path.join(og_dir, 'cover.png'))
    print('og/cover.png')
    for m in manifest:
        desc = json.load(open(os.path.join(DATA, m['id'], 'descriptor.json')))
        routine_og(desc, os.path.join(og_dir, m['id'] + '.png'))
        page_dir = os.path.join(DIST, 'r', m['id'])
        os.makedirs(page_dir, exist_ok=True)
        with open(os.path.join(page_dir, 'index.html'), 'w') as f:
            f.write(PAGE.format(name=desc['name'], tagline=desc['tagline'], rid=m['id'],
                                site=SITE, bg=desc['theme']['bg'], text=desc['theme']['text'],
                                accent=desc['theme']['accent']))
        print('og/%s.png + r/%s/' % (m['id'], m['id']))

if __name__ == '__main__':
    main()