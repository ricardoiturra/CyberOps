"""Slice the reviewed 3×4 CyberOps cover sheet and export a looping GIF."""
import argparse
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('sheet')
parser.add_argument('output')
parser.add_argument('--crop', nargs=4, type=int, metavar=('LEFT', 'TOP', 'RIGHT', 'BOTTOM'))
args = parser.parse_args()
with Image.open(args.sheet) as art:
    sheet = art.convert('RGB')
if args.crop:
    left, top, right, bottom = args.crop
    if not (0 <= left < right <= sheet.width and 0 <= top < bottom <= sheet.height):
        parser.error('El recorte debe quedar dentro del atlas.')
    sheet = sheet.crop(args.crop)
elif sheet.width == sheet.height:
    height = round(sheet.width * 8 / 9)
    top = (sheet.height - height) // 2
    sheet = sheet.crop((0, top, sheet.width, top + height))
w, h = sheet.size
if not 1.09 <= w / h <= 1.16:
    parser.error('Recorta el atlas a 9:8 antes de separarlo.')
frames = []
for row in range(4):
    for column in range(3):
        tile = sheet.crop((w * column // 3, h * row // 4, w * (column + 1) // 3, h * (row + 1) // 4))
        frames.append(tile.resize((600, 400), Image.Resampling.LANCZOS).quantize(colors=160))
with open(args.output, 'xb') as output:
    frames[0].save(output, format='GIF', save_all=True, append_images=frames[1:], duration=150, loop=0, optimize=True)
