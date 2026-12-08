# Portraits, round tokens and a contact sheet from the fetched photos. Needs Pillow.
#   python tools/creature-tokens.py
# "crop" in creature-images.json is [x, y, span]: token centre as fractions of the
# photo, and token width as a fraction of the photo's shorter side. A span over 1
# shows more than the photo holds; the gap is filled from its edges.

import json
import re
import unicodedata
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageStat

ROOT = Path(__file__).resolve().parent.parent
IMAGES = ROOT / 'docs/creatures/images'
PORTRAIT = 1200
TOKEN = 512
RIM, LINE = '#241d14', '#c9a45c'


def slug(name):
    """Accents drop off, so "Wētā" files as "weta"."""
    plain = ''.join(c for c in unicodedata.normalize('NFD', name) if not unicodedata.combining(c))
    return re.sub('[^a-z]+', '-', plain.lower())


def edge_colour(photo):
    """The border colour if the border is nearly plain, else None."""
    small = photo.resize((64, 64))
    border = Image.new('RGB', (64 * 4, 2))
    for i, box in enumerate([(0, 0, 64, 2), (0, 62, 64, 64)]):
        border.paste(small.crop(box), (i * 64, 0))
    for i, box in enumerate([(0, 0, 2, 64), (62, 0, 64, 64)]):
        border.paste(small.crop(box).transpose(Image.Transpose.ROTATE_90), ((i + 2) * 64, 0))
    stat = ImageStat.Stat(border)
    return tuple(int(v) for v in stat.median) if max(stat.stddev) < 14 else None


def square(photo, x, y, span):
    side = round(min(photo.size) * span)
    left = round(photo.width * x - side / 2)
    top = round(photo.height * y - side / 2)
    # Stay inside the photo wherever the photo is large enough.
    if side <= photo.width:
        left = max(0, min(left, photo.width - side))
    if side <= photo.height:
        top = max(0, min(top, photo.height - side))
    plain = edge_colour(photo)
    if plain:
        canvas = Image.new('RGB', (side, side), plain)
    else:
        canvas = ImageOps.fit(photo, (side, side)).filter(ImageFilter.GaussianBlur(side / 25))
    placed = canvas.copy()
    placed.paste(photo, (-left, -top))
    canvas = Image.composite(placed, canvas, soft_edges(side, [-left, -top, photo.width - left, photo.height - top]))
    return canvas.resize((TOKEN, TOKEN), Image.Resampling.LANCZOS)


def soft_edges(side, box):
    """Mask of the photo inside the square, faded on each edge that leaves a gap."""
    fade = side // 20
    inner = [
        box[0] + fade if box[0] > 0 else -3 * fade,
        box[1] + fade if box[1] > 0 else -3 * fade,
        box[2] - fade if box[2] < side else side + 3 * fade,
        box[3] - fade if box[3] < side else side + 3 * fade,
    ]
    mask = Image.new('L', (side, side), 0)
    ImageDraw.Draw(mask).rectangle(inner, fill=255)
    return mask.filter(ImageFilter.GaussianBlur(fade / 3))


def disc(size, inset):
    big = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(big).ellipse([inset * 4, inset * 4, (size - inset) * 4 - 1, (size - inset) * 4 - 1], fill=255)
    return big.resize((size, size), Image.Resampling.LANCZOS)


def token(photo, crop):
    out = Image.new('RGBA', (TOKEN, TOKEN), (0, 0, 0, 0))
    for colour, inset in [(RIM, 0), (LINE, 8), (RIM, 14)]:
        out.paste(Image.new('RGB', out.size, colour), (0, 0), disc(TOKEN, inset))
    out.paste(square(photo, *crop), (0, 0), disc(TOKEN, 18))
    return out


def sheet(names, columns=8, cell=240):
    rows = -(-len(names) // columns)
    page = Image.new('RGB', (columns * cell, rows * (cell + 30)), '#f4ecd8')
    draw = ImageDraw.Draw(page)
    try:
        font = ImageFont.truetype('arial.ttf', 18)  # has the macrons in "Wētā"
    except OSError:
        font = ImageFont.load_default(size=18)
    for i, name in enumerate(names):
        x, y = (i % columns) * cell, (i // columns) * (cell + 30)
        picture = Image.open(IMAGES / 'token' / f'{slug(name)}.webp').convert('RGBA').resize((cell - 10, cell - 10))
        page.paste(picture, (x + 5, y + 5), picture)
        draw.text((x + cell / 2, y + cell + 10), name, fill=RIM, font=font, anchor='mm')
    page.save(IMAGES / 'contact.jpg', quality=88)


def main():
    picks = json.loads((ROOT / 'tools/creature-images.json').read_text(encoding='utf-8'))
    for folder in ('portrait', 'token'):
        (IMAGES / folder).mkdir(parents=True, exist_ok=True)
    for name, pick in picks.items():
        photo = ImageOps.exif_transpose(Image.open(IMAGES / 'source' / f'{slug(name)}.img')).convert('RGB')
        portrait = photo.copy()
        portrait.thumbnail((PORTRAIT, PORTRAIT), Image.Resampling.LANCZOS)
        portrait.save(IMAGES / 'portrait' / f'{slug(name)}.webp', quality=84)
        token(photo, pick['crop']).save(IMAGES / 'token' / f'{slug(name)}.webp', quality=88)
    sheet(list(picks))
    print(f'{len(picks)} portraits and tokens -> docs/creatures/images')


if __name__ == '__main__':
    main()
