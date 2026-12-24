"""Makes the small copies in src/art/light/ that a weak connection gets first. Run it after changing anything in src/art/:
    python3 scripts/light.py          (needs Pillow: pip install pillow)
"""
from pathlib import Path
from PIL import Image

ART = Path(__file__).resolve().parent.parent / 'src' / 'art'
# How large, against the full picture, and how finely saved. Maps are looked at closely, the ground on the way down only in passing.
MAPS, GROUND, CLOSE, REST = (0.5, 36), (0.4, 30), (0.5, 34), (0.45, 45)


def how(name):
    if name in ('tokyo_day', 'tokyo_night', 'snoopy_map') or name.startswith('yoko_'):
        return MAPS
    if name.startswith('g_') or name.startswith('earth'):
        return GROUND
    return CLOSE if name.startswith('z_') else REST


(ART / 'light').mkdir(exist_ok=True)
total = 0
for file in sorted(ART.glob('*.webp')):
    size, quality = how(file.stem)
    picture = Image.open(file)
    small = picture.resize((round(picture.width * size), round(picture.height * size)), Image.LANCZOS)
    out = ART / 'light' / file.name
    small.save(out, quality=quality, method=6, alpha_quality=60)
    total += out.stat().st_size
    print(f'{file.stem:18} {file.stat().st_size // 1024:5} KB  ->  {out.stat().st_size // 1024:4} KB')
print(f'{total // 1024} KB in all')
