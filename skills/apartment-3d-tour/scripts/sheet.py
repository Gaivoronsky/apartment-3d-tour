#!/usr/bin/env python3
"""Joins pictures into one sheet: python3 sheet.py out.jpg columns width a.jpg b.jpg ..."""
import sys
from PIL import Image
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); ims = [Image.open(f).convert('RGB') for f in sys.argv[4:]]
ims = [im.resize((w, round(im.height * w / im.width))) for im in ims]; h = max(im.height for im in ims); rows = -(-len(ims) // cols)
s = Image.new('RGB', (w * cols, h * rows), '#777')
for i, im in enumerate(ims): s.paste(im, ((i % cols) * w, (i // cols) * h))
s.save(out, quality=88); print(out, s.size)
