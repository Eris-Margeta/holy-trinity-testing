#!/usr/bin/env python3
"""Apply the paper finish to the TeX-built PDF (the whitepaper as published).

Usage: python finish-paper.py <tex-built.pdf> holy-trinity-whitepaper.pdf

Method (the same idea as the MDAAI soft paper: a paper-finish image per page with the
real text, fonts and links on top):

  * The TeX-built PDF page content is kept as it is, but drawn invisibly (alpha 0 and text
    render mode 3): the text, fonts and link annotations stay native, selectable,
    searchable, exactly aligned, and every link, reference and citation keeps working.
  * The visible ink is a 600 dpi render of the same page, very slightly softened like a
    scan (gaussian edge softness, ink not quite pure black, faint tone variation and
    speckle in the ink only), multiplied over the paper finish so the paper is untouched.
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
import pikepdf
import pymupdf
from PIL import Image, ImageFilter

DPI = 200            # the paper finish has no sharp detail; text stays vector
BASE_SEED = 20261203
PAPER = np.array([254.2, 253.0, 249.8], dtype=np.float32)   # near-white warm paper
TONE = 1.1           # peak-to-peak scale of the multi-scale tone variation, 8-bit levels
BLOTCH = 2.2         # strongest faint blotch, 8-bit levels
GRAIN = 0.45         # fine grain, standard deviation in 8-bit levels
TINT = np.array([0.6, 0.85, 1.25], dtype=np.float32)        # stain is a little warmer than grey
QUALITY = 88
INK_DPI = 600
SOFT = 1.0           # gaussian sigma of the edge softness, in pixels at INK_DPI (0.12 pt)
INK_LEVEL = 0.955    # ink strength: pure black becomes about 5% lighter
INK_TONE = 0.03      # faint low-frequency variation of the ink strength
INK_SPECKLE = 0.02   # faint per-pixel variation of the ink strength
INK_QUALITY = 82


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


def ink_image(page, rng):
    """600 dpi render of the page content, softened like a scan; white stays exactly white."""
    pix = page.get_pixmap(dpi=INK_DPI, colorspace=pymupdf.csRGB, alpha=False)
    img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    img = img.filter(ImageFilter.GaussianBlur(SOFT))
    a = 255.0 - np.asarray(img, dtype=np.float32)                  # ink amount, 0 = white
    h, w = a.shape[:2]
    k = INK_LEVEL + INK_TONE * fractal(rng, h, w, 1.6, base=16) \
        + INK_SPECKLE * rng.normal(size=(h, w)).astype(np.float32)
    a *= np.clip(k, 0.8, 1.0)[..., None]
    return Image.fromarray(np.clip(255.0 - a + 0.5, 0, 255).astype(np.uint8), 'RGB')


def jpeg(img, quality):
    buf = io.BytesIO()
    img.save(buf, 'JPEG', quality=quality, optimize=True, subsampling=0)
    return buf.getvalue()


def is_grey(img):
    a = np.asarray(img)
    return int(np.abs(a[..., 0].astype(np.int16) - a[..., 2]).max()) <= 4


def main(src_path, dst_path):
    src = pymupdf.open(src_path)
    pdf = pikepdf.open(src_path)
    for n, (page, pg) in enumerate(zip(src, pdf.pages)):
        rng = np.random.default_rng([BASE_SEED, n])          # own seed per page
        r = page.rect
        w, h = int(round(r.width / 72 * DPI)), int(round(r.height / 72 * DPI))
        paper_jpg = jpeg(paper(rng, h, w), QUALITY)          # same call order as before: paper unchanged
        ink = ink_image(page, np.random.default_rng([BASE_SEED, n, 600]))
        x0, y0, x1, y1 = [float(v) for v in pg.MediaBox]
        W, H = x1 - x0, y1 - y0

        grey = is_grey(ink)
        if grey:
            ink = ink.convert('L')

        def xobj(data, wpx, hpx, cs=pikepdf.Name.DeviceRGB):
            s = pikepdf.Stream(pdf, data)
            s.Type, s.Subtype = pikepdf.Name.XObject, pikepdf.Name.Image
            s.Width, s.Height, s.ColorSpace = wpx, hpx, cs
            s.BitsPerComponent, s.Filter = 8, pikepdf.Name.DCTDecode
            return s
        res = pg.Resources
        if '/XObject' not in res:
            res.XObject = pikepdf.Dictionary()
        if '/ExtGState' not in res:
            res.ExtGState = pikepdf.Dictionary()
        res.XObject.HTPaper = xobj(paper_jpg, w, h)
        res.XObject.HTInk = xobj(jpeg(ink, INK_QUALITY), ink.width, ink.height,
                                 pikepdf.Name.DeviceGray if grey else pikepdf.Name.DeviceRGB)
        res.ExtGState.HTInvis = pikepdf.Dictionary(CA=0, ca=0)
        res.ExtGState.HTMul = pikepdf.Dictionary(BM=pikepdf.Name.Multiply)
        box = f'{W:.4f} 0 0 {H:.4f} {x0:.4f} {y0:.4f} cm'
        old = b''.join(c.read_bytes() for c in (pg.Contents if isinstance(pg.Contents, pikepdf.Array)
                                                else [pg.Contents]))
        new = (f'q {box} /HTPaper Do Q\nq /HTInvis gs 3 Tr\n'.encode() + old
               + f'\nQ\nq /HTMul gs {box} /HTInk Do Q\n'.encode())
        pg.Contents = pikepdf.Stream(pdf, new)
    meta = dict(src.metadata)
    meta['producer'] = (meta.get('producer') or 'pdfTeX') + '; PyMuPDF/pikepdf paper finish and scan-soft ink (Pillow/NumPy)'
    pdf.docinfo['/Producer'] = meta['producer']
    pdf.save(dst_path, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    print(src.page_count)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
