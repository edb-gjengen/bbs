# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow>=13"]
# ///
"""
The header's BBS as a square PNG, the morning report's image: Rocket Rinder, italic, red with a neon glow, on the app's
purple, as Header.module.css draws it.

    uv run tools/render-logo.py frontend/src/assets/rocket-rinder.ttf bbs/assets/bbs.png
"""

import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

font_path, out = sys.argv[1], sys.argv[2]
SIZE, SCALE = 256, 4  # drawn 4x larger, then scaled down for smooth edges
big = SIZE * SCALE
purple, red = (70, 30, 82), (243, 33, 61)
font = ImageFont.truetype(font_path, 130 * SCALE)

text = Image.new("L", (big * 2, big), 0)
draw = ImageDraw.Draw(text)
draw.text((big // 2, big // 2), "BBS", font=font, fill=255, anchor="mm")
# italic, as the browser slants it: a shear of about 12 degrees
text = text.transform(text.size, Image.Transform.AFFINE, (1, 0.21, -0.21 * big / 2, 0, 1, 0), Image.Resampling.BICUBIC)
text = text.crop(text.getbbox())
# Discord used to crop it to a circle as the author's icon: the word fits well inside one
width = int(big * 0.8)
text = text.resize((width, int(text.height * width / text.width)), Image.Resampling.LANCZOS)
canvas_mask = Image.new("L", (big, big), 0)
canvas_mask.paste(text, ((big - text.width) // 2, (big - text.height) // 2))

image = Image.new("RGB", (big, big), purple)
# the glow: the text-shadow's three blurs, 4, 11 and 19 px at the header's 48 px text
for radius in (19, 11, 4):
    glow = canvas_mask.filter(ImageFilter.GaussianBlur(radius * text.height / 48 / 2))
    image.paste(Image.new("RGB", image.size, red), mask=glow.point(lambda v: int(v * 0.8)))
image.paste(Image.new("RGB", image.size, red), mask=canvas_mask)
image.resize((SIZE, SIZE), Image.Resampling.LANCZOS).save(out, optimize=True)
