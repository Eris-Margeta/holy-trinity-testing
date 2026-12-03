#!/usr/bin/env python3
"""Build the soft reader edition from the clean PDF.

Usage: python make-soft.py holy-trinity-whitepaper-clean.pdf holy-trinity-whitepaper.pdf

Each page of the clean PDF is rendered to an image and given a simulated print
finish (warm paper, soft ink, light grain, a very small skew). This is a
simulated finish, not a genuine scan. The page keeps an invisible text layer
(so the PDF stays searchable) and every link annotation of the clean PDF.

Needs: PyMuPDF, Pillow, NumPy. Deterministic for a fixed input (fixed seed).
"""
import io
import sys

import numpy as np
import pymupdf
from PIL import Image, ImageFilter

DPI = 150
PAPER = np.array([247, 242, 230], dtype=np.float32)   # warm paper
INK = np.array([38, 34, 32], dtype=np.float32)        # soft black
SEED = 20261203


def finish(pix, rng, page_no):
    grey = Image.frombytes('RGB', (pix.width, pix.height), pix.samples).convert('L')
    angle = float(rng.uniform(-0.14, 0.14))
    grey = grey.rotate(angle, resample=Image.BICUBIC, fillcolor=255)
    grey = grey.filter(ImageFilter.GaussianBlur(0.55))
    a = np.asarray(grey, dtype=np.float32) / 255.0      # 1 = paper, 0 = ink
    h, w = a.shape
    # ink gain: slightly heavier, uneven print
    low = rng.normal(0.0, 1.0, (h // 48 + 2, w // 48 + 2)).astype(np.float32)
    low = np.asarray(Image.fromarray(low).resize((w, h), Image.BICUBIC))
    a = np.clip((a - 0.06) / 0.94, 0, 1) ** (1.12 + 0.05 * low)
    rgb = INK + (PAPER - INK) * a[..., None]
    # paper mottling (low frequency) and grain (high frequency)
    rgb += (low * 1.6)[..., None]
    rgb += rng.normal(0.0, 2.6, (h, w, 1)).astype(np.float32)
    # soft shading towards the edges, a little stronger at the binding side
    y = np.linspace(-1, 1, h, dtype=np.float32)[:, None]
    x = np.linspace(-1, 1, w, dtype=np.float32)[None, :]
    shade = 1.0 - 0.035 * (x ** 4 + y ** 4)
    side = x if page_no % 2 else -x
    shade -= 0.02 * np.clip(side - 0.8, 0, 1) / 0.2
    rgb *= shade[..., None]
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB')
    buf = io.BytesIO()
    img.save(buf, 'JPEG', quality=74, optimize=True, subsampling=1)
    return buf.getvalue()


def main(src_path, dst_path):
    rng = np.random.default_rng(SEED)
    src = pymupdf.open(src_path)
    dst = pymupdf.open()
    for no, page in enumerate(src):
        rect = page.rect
        pix = page.get_pixmap(dpi=DPI, colorspace=pymupdf.csRGB, alpha=False)
        new = dst.new_page(width=rect.width, height=rect.height)
        new.insert_image(rect, stream=finish(pix, rng, no))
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
