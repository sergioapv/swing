#!/usr/bin/env python3
"""Small card pictures (assets/cards/s/<id>.jpg, 240x192) for the light TV menu and the phone's game list. Run after changing a card."""
from pathlib import Path
from PIL import Image, ImageOps

cards = Path(__file__).resolve().parent.parent / 'assets' / 'cards'
(cards / 's').mkdir(exist_ok=True)
for f in sorted(cards.glob('*.jpg')):
    ImageOps.fit(Image.open(f).convert('RGB'), (240, 192), Image.LANCZOS).save(cards / 's' / f.name, quality=70, optimize=True)
print(len(list((cards / 's').glob('*.jpg'))), 'small cards')
