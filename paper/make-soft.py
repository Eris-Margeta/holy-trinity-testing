#!/usr/bin/env python3
"""Build the soft reader edition from the clean PDF.

Usage: python make-soft.py holy-trinity-whitepaper-clean.pdf holy-trinity-whitepaper.pdf

Method (the same idea as the MDAAI soft paper: a paper-finish image per page with the
real text, fonts and links on top):

  * The clean PDF is kept as it is. Its text, fonts, vector figures and link
    annotations stay native, so the text is real, selectable, searchable and as sharp as
    the clean edition (no re-rendering, no blur). Every link, internal reference and
    citation keeps working.
  * One background image per page is inserted UNDER the page content. It is a soft
    simulated paper finish: near-white warm paper, very low-frequency tone variation at
    several scales and a few faint irregular blotches, plus a very fine grain.
  * Every page has its own random seed, so no two pages share a pattern, and nothing
    in the image tiles or repeats: the tone fields come from 1/f-filtered noise,
    not from a repeated tile.
  * Links are untouched: with hyperref hidelinks they carry /Border [0 0 0] (no boxes).

This is a simulated finish, not a genuine scan.
Needs: PyMuPDF, Pillow, NumPy. Deterministic for a fixed input (fixed base seed).
"""
import io
import sys

import numpy as np
import pymupdf
from PIL import Image

DPI = 200            # the paper finish has no sharp detail; text stays vector
BASE_SEED = 20261203
PAPER = np.array([254.2, 253.0, 249.8], dtype=np.float32)   # near-white warm paper
TONE = 1.1           # peak-to-peak scale of the multi-scale tone variation, 8-bit levels
BLOTCH = 2.2         # strongest faint blotch, 8-bit levels
GRAIN = 0.45         # fine grain, standard deviation in 8-bit levels
TINT = np.array([0.6, 0.85, 1.25], dtype=np.float32)        # stain is a little warmer than grey
QUALITY = 88


def fractal(rng, h, w, exponent, base=4):
    """1/f^exponent noise, zero mean, unit std, from random phases (no tiling)."""
    sh, sw = h // base, w // base
    spec = rng.normal(size=(sh, sw // 2 + 1)) + 1j * rng.normal(size=(sh, sw // 2 + 1))
    fy = np.fft.fftfreq(sh)[:, None]
    fx = np.fft.rfftfreq(sw)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    spec *= f ** (-exponent)
    spec[0, 0] = 0
    field = np.fft.irfft2(spec, s=(sh, sw)).astype(np.float32)
    field = (field - field.mean()) / (field.std() + 1e-9)
    img = Image.fromarray(field).resize((w, h), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32)


def blotches(rng, h, w):
    """A few faint, irregular, soft stains: rotated gaussians whose edges are warped by noise."""
    out = np.zeros((h, w), np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    warp = fractal(rng, h, w, 1.6, base=8)
    for _ in range(int(rng.integers(2, 5))):
        cx, cy = rng.uniform(0.05, 0.95) * w, rng.uniform(0.05, 0.95) * h
        sx, sy = rng.uniform(0.05, 0.16) * w, rng.uniform(0.03, 0.12) * h
        th = rng.uniform(0, np.pi)
        c, s = np.cos(th), np.sin(th)
        dx, dy = xx - cx, yy - cy
        u = (c * dx + s * dy) / sx
        v = (-s * dx + c * dy) / sy
        r2 = u * u + v * v + 0.55 * warp
        amp = rng.uniform(0.35, 1.0) * rng.choice([-1.0, -1.0, 0.6])
        out += amp * np.exp(-np.clip(r2, 0, None) * 1.1)
    return out


def paper(rng, h, w):
    tone = (0.50 * fractal(rng, h, w, 1.9, base=16) + 0.30 * fractal(rng, h, w, 1.5, base=8)
            + 0.20 * fractal(rng, h, w, 1.2, base=4))
    delta = TONE * 0.5 * tone + BLOTCH * blotches(rng, h, w)       # 8-bit levels, + = lighter
    grain = rng.normal(0.0, GRAIN, (h, w)).astype(np.float32)
    rgb = PAPER[None, None, :] + delta[..., None] * TINT[None, None, :] + grain[..., None]
    rgb = np.minimum(rgb, 255.0)
    return Image.fromarray(np.clip(rgb + 0.5, 0, 255).astype(np.uint8), 'RGB')


def main(src_path, dst_path):
    doc = pymupdf.open(src_path)
    for n, page in enumerate(doc):
        rng = np.random.default_rng([BASE_SEED, n])          # own seed per page
        r = page.rect
        w, h = int(round(r.width / 72 * DPI)), int(round(r.height / 72 * DPI))
        buf = io.BytesIO()
        paper(rng, h, w).save(buf, 'JPEG', quality=QUALITY, optimize=True, subsampling=0)
        page.insert_image(r, stream=buf.getvalue(), overlay=False)   # under the text
    meta = dict(doc.metadata)
    meta['producer'] = (meta.get('producer') or 'pdfTeX') + '; PyMuPDF paper finish (Pillow/NumPy)'
    doc.set_metadata({k: v for k, v in meta.items()
                      if k in ('title', 'author', 'subject', 'keywords', 'creator', 'producer')})
    doc.save(dst_path, garbage=3, deflate=True)
    print(doc.page_count)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
