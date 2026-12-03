#!/usr/bin/env python3
"""Build the soft reader edition from the clean PDF.

Usage: python make-soft.py holy-trinity-whitepaper-clean.pdf holy-trinity-whitepaper.pdf

Each page of the clean PDF is rendered to an image at 300 dpi and given a light
simulated print finish: near-white paper, slightly soft ink with a small ink
gain, and a very fine grain. Colour (the blue links) is kept. This is a
simulated finish, not a genuine scan. The page keeps an invisible text layer
(so the PDF stays searchable) and every link annotation of the clean PDF.

Needs: PyMuPDF, Pillow, NumPy. Deterministic for a fixed input (fixed seed).
"""
import io
import sys

import numpy as np
import pymupdf
from PIL import Image, ImageFilter

DPI = 300
PAPER = 253.5        # near-white, neutral paper
BLUR = 0.45          # px at 300 dpi: soft ink edge
GAIN = 1.10          # ink gain: mid-tones a little heavier
GRAIN = 0.55         # standard deviation of the paper grain, in 8-bit levels
QUALITY = 78
SEED = 20261203


def finish(pix, rng):
    img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    img = img.filter(ImageFilter.GaussianBlur(BLUR))
    a = np.asarray(img, dtype=np.float32) / 255.0       # 1 = paper, 0 = ink
    h, w = a.shape[:2]
    # ink gain, very slightly uneven across the page
    low = rng.normal(0.0, 1.0, (h // 96 + 2, w // 96 + 2)).astype(np.float32)
    low = np.asarray(Image.fromarray(low).resize((w, h), Image.BICUBIC))
    a = np.clip((a - 0.015) / 0.985, 0, 1) ** (GAIN + 0.02 * low)[..., None]
    rgb = a * PAPER
    # fine paper grain, the same on the three channels
    rgb += rng.normal(0.0, GRAIN, (h, w, 1)).astype(np.float32)
    out = Image.fromarray(np.clip(rgb + 0.5, 0, 255).astype(np.uint8), 'RGB')
    buf = io.BytesIO()
    out.save(buf, 'JPEG', quality=QUALITY, optimize=True, subsampling=2)
    return buf.getvalue()


def main(src_path, dst_path):
    rng = np.random.default_rng(SEED)
    src = pymupdf.open(src_path)
    dst = pymupdf.open()
    for page in src:
        rect = page.rect
        pix = page.get_pixmap(dpi=DPI, colorspace=pymupdf.csRGB, alpha=False)
        new = dst.new_page(width=rect.width, height=rect.height)
        new.insert_image(rect, stream=finish(pix, rng))
        # invisible, searchable text layer
        for block in page.get_text('dict')['blocks']:
            for line in block.get('lines', []):
                for span in line['spans']:
                    text = span['text'].encode('latin-1', 'replace').decode('latin-1')
                    if not text.strip():
                        continue
                    size = span['size']
                    width = pymupdf.get_text_length(text, 'helv', size)
                    box = pymupdf.Rect(span['bbox'])
                    if width > 0 and box.width > 0:
                        size *= min(1.0, box.width / width)
                    new.insert_text(pymupdf.Point(span['origin']), text, fontsize=size,
                                    fontname='helv', render_mode=3)
        # keep every link of the clean edition
        for link in page.get_links():
            if link.get('kind') == pymupdf.LINK_URI:
                new.insert_link({'kind': pymupdf.LINK_URI, 'from': link['from'], 'uri': link['uri']})
            elif link.get('kind') == pymupdf.LINK_GOTO:
                new.insert_link({'kind': pymupdf.LINK_GOTO, 'from': link['from'],
                                 'page': link['page'], 'to': link.get('to', pymupdf.Point(0, 0))})
    meta = dict(src.metadata)
    meta['producer'] = 'pdfTeX; PyMuPDF; Pillow/NumPy simulated print finish'
    meta = {k: v for k, v in meta.items() if k in ('title', 'author', 'subject', 'keywords', 'creator', 'producer')}
    dst.set_metadata(meta)
    dst.save(dst_path, garbage=3, deflate=True)
    print(dst.page_count)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
