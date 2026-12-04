"""Build the animated catalog from the game's sprite sheets. Requires Pillow."""
from functools import lru_cache
from math import sin, pi
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'src' / 'assets'
MEDIA = ROOT / 'docs' / 'media'
SIZE = (260, 200)
BG = '#141723'


@lru_cache
def atlas(name):
    return Image.open(ASSETS / f'{name}.png').convert('RGBA')


def cells(name, columns, rows, indices):
    image = atlas(name)
    width, height = image.size
    return [
        image.crop((width * (i % columns) // columns, height * (i // columns) // rows,
                    width * (i % columns + 1) // columns, height * (i // columns + 1) // rows))
        for i in indices
    ]


def backdrop():
    return Image.new('RGBA', SIZE, BG)


def place(frame, sprite, width, height, x, ground):
    bounds = sprite.getchannel('A').point(lambda value: 255 if value > 70 else 0).getbbox()
    if not bounds:
        return
    art = sprite.crop(bounds)
    scale = min(width / art.width, height / art.height)
    art = art.resize((round(art.width * scale), round(art.height * scale)), Image.Resampling.NEAREST)
    frame.alpha_composite(art, (round(x - art.width / 2), ground - art.height))


def write(name, frames, duration=120):
    converted = [frame.convert('RGB').quantize(colors=128) for frame in frames]
    converted[0].save(MEDIA / f'{name}.gif', save_all=True, append_images=converted[1:],
                      duration=duration, loop=0, disposal=2, optimize=True)


def preview(name, sprites, duration=120):
    if len(sprites) == 1:
        sprites = [ImageEnhance.Brightness(sprites[0]).enhance(level) for level in (1, .94, .88, .94)]
        duration = 270
    frames = []
    for sprite in sprites:
        frame = backdrop()
        place(frame, sprite, 212, 165, 130, 180)
        frames.append(frame)
    write(name, frames, duration)


def strip(name, source, columns, rows, indices, duration=120):
    preview(name, cells(source, columns, rows, indices), duration)


def effect(name, source, color, motion):
    frames = []
    for step in range(14):
        progress = step / 13
        frame = backdrop()
        if source:
            place(frame, source, 112, 115, 58 if motion == 'line' else 130, 168)
        draw = ImageDraw.Draw(frame)
        strength = max(.15, sin(pi * progress))
        if motion == 'line':
            x = 111 + round(progress * 132)
            draw.line((max(105, x - 78), 111, x, 101), fill=color, width=max(1, round(5 * strength)))
            draw.ellipse((x - 3, 98, x + 3, 104), fill='#ffffff')
        elif motion == 'beam':
            draw.line((130, 52, 226, 151), fill=color, width=max(1, round(10 * strength)))
            draw.ellipse((218, 143, 234, 159), outline=color, width=2)
        else:
            radius = round(4 + progress * 113)
            bounds = (130-radius, 139-radius//3, 130+radius, 139+radius//3)
            if motion == 'arc':
                draw.arc(bounds, 345, 515, fill=color, width=4)
            else:
                draw.ellipse(bounds, outline=color, width=3)
        frames.append(frame)
    write(name, frames, 85)


def missile(name, index):
    sprite, = cells('boss-ordnance', 2, 2, [index])
    frames = []
    for step in range(13):
        frame = backdrop()
        place(frame, sprite, 100, 44, 52 + 13 * step, 150 - round(55 * sin(pi * step / 12)))
        frames.append(frame)
    write(name, frames, 85)


MEDIA.mkdir(parents=True, exist_ok=True)
strip('rick', 'tactical-actions', 6, 40, range(192, 198))
strip('arana', 'spider-actions', 6, 24, range(12, 18))
strip('dron', 'robot-support', 6, 24, range(12, 18))
for name, source in (
    ('router', 'router-directions'), ('switch', 'switch-directions'),
    ('escorpion', 'scorpion-directions'), ('reparador', 'repair-directions'),
    ('escarabajo-bug', 'beetle-directions'), ('mantis', 'mantis-directions'),
):
    strip(name, source, 4, 2, range(8), 145)
strip('torre-pulsos', 'turret-rotation', 4, 4, range(8), 145)
strip('tiro-torre-pulsos', 'turret-fire', 4, 2, range(4), 110)
strip('civil', 'civilian-run-front', 4, 2, [0, 4, 1, 5, 2, 6, 3, 7], 160)
strip('cientifico', 'cyborg-scientist', 1, 1, [0])
strip('nave-enemiga', 'enemy-dropship', 1, 1, [0])
for name, tint in (('amarillo', '#ffdb52'), ('naranja', '#ff984c'), ('rojo', '#ff5757')):
    poses = cells('hostile-mecha-actions', 3, 2, [0, 1, 2, 1, 3, 4, 5])
    color = Image.new('RGBA', poses[0].size, tint)
    tinted = []
    for pose in poses:
        frame = Image.blend(pose, color, .25)
        frame.putalpha(pose.getchannel('A'))
        tinted.append(frame)
    preview(f'mecha-{name}', tinted)
for form in ('larva', 'beetle', 'charge'):
    for side in ('west', 'east'):
        strip(f'jefe-{form}-{side}', f'boss-{form}-{side}', 4, 4,
              [row * 4 + col for col in range(4) for row in range(4)], 220)
preview('metamorfosis', [
    *cells('boss-larva-west', 4, 4, [0, 8, 12]),
    *cells('boss-ordnance', 2, 2, [3]),
    *cells('boss-beetle-west', 4, 4, [0, 4]),
], 380)

for name, source in (
    ('centro-datos', 'data-center'), ('fabrica-drones', 'drone-factory'), ('planta-nuclear', 'nuclear-plant'),
    ('generador', 'power-generator'), ('estacion-radio', 'radio-station'),
):
    strip(name, source, 3, 2, range(6), 150)
for name, source, columns, rows, indices in (
    ('torre-ecorp', 'telecom-tower-ecorp', 1, 1, [0]),
    ('laboratorio', 'research-lab', 1, 1, [0]),
    ('clinica', 'district-buildings', 3, 2, [4]),
    ('taller', 'logistics-structures', 3, 2, [0]),
    ('edificios-civiles', 'district-buildings', 3, 2, range(4)),
    ('torreta-metralleta', 'defense-specializations', 2, 1, [0]),
    ('torreta-antiaerea', 'defense-specializations', 2, 1, [1]),
    ('silo', 'ecorp-underground-silo', 2, 1, [0, 1, 0]),
):
    strip(name, source, columns, rows, indices, 360)

strip('canon-rick', 'tactical-actions', 6, 40, range(48, 54))
strip('plasma', 'neon-projectiles', 6, 8, range(6), 85)
strip('rafaga-escorpion', 'crawler-gaits', 4, 2, range(4))
for label, index in (('misil-silo', 0), ('misil-antiaereo', 1), ('misil-hostil', 2)):
    missile(label, index)
for name, source, cols, rows, index, color, motion in (
    ('fuego-metralleta', 'defense-specializations', 2, 1, 0, '#f4d3ff', 'line'),
    ('laser-orbital', 'telecom-tower-ecorp', 1, 1, 0, '#9defff', 'beam'),
    ('emp-tactico', 'tactical-actions', 6, 40, 49, '#6ddfff', 'ring'),
    ('emp-mecha', 'boss-beetle-west', 4, 4, 0, '#90a6ff', 'ring'),
    ('embestida-kamikaze', 'robot-support', 6, 24, 12, '#ffb167', 'ring'),
    ('golpe-mecha', 'hostile-mecha-actions', 3, 2, 5, '#ffb166', 'arc'),
):
    effect(name, cells(source, cols, rows, [index])[0], color, motion)
