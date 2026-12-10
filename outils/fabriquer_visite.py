"""Fabrique les photos inventées de l'espace de la visite (docs/app/donnees/visite/) :
des scènes dessinées (un balcon de tomates, une soupe, une guitare, un fleuve…),
sans aucune vraie photo. Leur date est donnée par donnees/visite.js, pas par
l'image. À relancer seulement pour les changer.

Usage : python3 outils/fabriquer_visite.py
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SORTIE = Path(__file__).resolve().parent.parent / 'docs' / 'app' / 'donnees' / 'visite'
L, H = 720, 960   # en hauteur, comme une photo de téléphone
r = random.Random(11)


def degrade(d, haut, bas, y0=0, y1=H):
    for y in range(y0, y1):
        k = (y - y0) / max(1, y1 - y0 - 1)
        d.line([(0, y), (L, y)], fill=tuple(int(a + (b - a) * k) for a, b in zip(haut, bas)))


def fin(im, nom):
    im = im.filter(ImageFilter.GaussianBlur(1.2))
    # un grain léger, comme un capteur
    px = im.load()
    for _ in range(L * H // 6):
        x, y = r.randrange(L), r.randrange(H)
        c = px[x, y]
        e = r.randrange(-10, 11)
        px[x, y] = tuple(max(0, min(255, v + e)) for v in c)
    im.save(SORTIE / f'{nom}.jpg', 'JPEG', quality=72, optimize=True)


def tomates():
    im = Image.new('RGB', (L, H)); d = ImageDraw.Draw(im)
    degrade(d, (150, 196, 235), (226, 236, 244), 0, 560)
    degrade(d, (120, 96, 72), (86, 66, 50), 560, H)
    for x in range(0, L, 60):   # la rambarde
        d.rectangle([x, 430, x + 10, 700], fill=(70, 70, 76))
    d.rectangle([0, 420, L, 438], fill=(60, 60, 66))
    for cx in (200, 500):   # deux pots, des tiges, des tomates
        d.polygon([(cx - 110, 700), (cx + 110, 700), (cx + 85, 900), (cx - 85, 900)], fill=(176, 92, 58))
        for k in range(7):
            x = cx + r.randrange(-80, 81)
            d.line([(cx, 700), (x, 260 + r.randrange(120))], fill=(52, 120, 48), width=7)
            for _ in range(4):
                lx, ly = x + r.randrange(-50, 51), 280 + r.randrange(360)
                d.ellipse([lx - 28, ly - 14, lx + 28, ly + 14], fill=(64, 140 + r.randrange(40), 56))
        for _ in range(9):
            tx, ty = cx + r.randrange(-90, 91), 360 + r.randrange(300)
            rr = r.randrange(14, 24)
            d.ellipse([tx - rr, ty - rr, tx + rr, ty + rr], fill=(214 + r.randrange(30), 46, 36))
    fin(im, 'tomates')


def guitare():
    im = Image.new('RGB', (L, H)); d = ImageDraw.Draw(im)
    degrade(d, (64, 52, 44), (30, 24, 22))
    d.rectangle([0, 760, L, H], fill=(96, 64, 40))
    d.ellipse([170, 470, 550, 860], fill=(170, 104, 48))
    d.ellipse([220, 300, 500, 560], fill=(178, 112, 54))
    d.ellipse([320, 520, 400, 600], fill=(40, 26, 18))
    d.rectangle([340, 40, 380, 470], fill=(80, 50, 30))
    d.rectangle([326, 10, 394, 90], fill=(60, 38, 24))
    for k in range(6):
        x = 346 + k * 6
        d.line([(x, 30), (x, 780)], fill=(226, 220, 200), width=1)
    d.rectangle([300, 740, 420, 760], fill=(50, 32, 20))
    fin(im, 'guitare')


def fleuve():
    im = Image.new('RGB', (L, H)); d = ImageDraw.Draw(im)
    degrade(d, (244, 196, 150), (250, 226, 196), 0, 420)
    degrade(d, (110, 150, 90), (80, 120, 64), 420, H)
    d.polygon([(0, 560), (L, 470), (L, 620), (0, 760)], fill=(120, 158, 190))   # le fleuve
    for k in range(14):   # des arbres sur l'autre rive
        x = r.randrange(L); y = 450 + r.randrange(40)
        d.ellipse([x - 30, y - 70, x + 30, y], fill=(58, 96, 52))
    d.line([(60, H), (380, 640)], fill=(150, 140, 120), width=40)   # le chemin
    d.ellipse([520, 120, 600, 200], fill=(255, 236, 190))   # le soleil bas
    # un vélo
    for cx in (200, 300):
        d.ellipse([cx - 44, 790, cx + 44, 878], outline=(30, 30, 34), width=6)
    d.line([(200, 834), (250, 770), (300, 834), (230, 834), (200, 834)], fill=(180, 40, 40), width=6)
    fin(im, 'fleuve')


def soupe():
    im = Image.new('RGB', (L, H)); d = ImageDraw.Draw(im)
    degrade(d, (226, 214, 196), (196, 180, 160))
    d.ellipse([90, 330, 630, 740], fill=(240, 238, 232))   # l'assiette
    d.ellipse([170, 400, 550, 670], fill=(232, 136, 40))   # la soupe
    d.ellipse([280, 470, 360, 510], fill=(250, 240, 220))   # la crème
    for _ in range(5):   # le basilic
        x, y = 320 + r.randrange(-60, 61), 560 + r.randrange(-40, 41)
        d.ellipse([x - 16, y - 8, x + 16, y + 8], fill=(60, 140, 60))
    d.ellipse([480, 120, 690, 300], fill=(222, 118, 34))   # le potiron
    d.rectangle([580, 100, 594, 130], fill=(90, 110, 40))
    fin(im, 'soupe')


def livre():
    im = Image.new('RGB', (L, H)); d = ImageDraw.Draw(im)
    degrade(d, (40, 34, 30), (70, 56, 44))
    for k in range(60):   # la lumière de la lampe
        rr = 520 - k * 8
        c = int(30 + k * 2.2)
        d.ellipse([360 - rr, 300 - rr, 360 + rr, 300 + rr], fill=(c + 40, c + 26, c))
    d.polygon([(130, 520), (590, 470), (620, 760), (150, 820)], fill=(244, 236, 218))   # les pages
    d.line([(370, 495), (385, 790)], fill=(180, 170, 150), width=4)
    for k in range(10):
        y = 540 + k * 22
        d.line([(170, y + 8), (350, y - 10)], fill=(120, 112, 100), width=2)
        d.line([(400, y - 14), (580, y - 32)], fill=(120, 112, 100), width=2)
    d.ellipse([520, 820, 660, 900], fill=(200, 200, 196)); d.ellipse([545, 832, 635, 880], fill=(110, 70, 40))   # le thé
    fin(im, 'livre')


def marche():
    im = Image.new('RGB', (L, H)); d = ImageDraw.Draw(im)
    degrade(d, (180, 206, 230), (214, 224, 232), 0, 380)
    degrade(d, (150, 146, 140), (120, 116, 110), 380, H)
    for k, c in enumerate([(196, 60, 50), (240, 200, 70), (70, 130, 190), (90, 160, 90)]):   # les auvents
        x = k * 180
        for j in range(6):
            d.rectangle([x + j * 30, 260, x + j * 30 + 30, 360], fill=c if j % 2 else (244, 240, 232))
    for k in range(4):   # les étals
        x = k * 180 + 20
        d.rectangle([x, 560, x + 140, 640], fill=(140, 100, 60))
        for _ in range(14):
            fx, fy = x + r.randrange(10, 130), 520 + r.randrange(40)
            col = r.choice([(230, 120, 40), (200, 40, 40), (90, 150, 60), (240, 210, 80)])
            d.ellipse([fx - 14, fy - 14, fx + 14, fy + 14], fill=col)
    # un accordéon
    d.rectangle([300, 700, 420, 820], fill=(150, 30, 40))
    for k in range(7):
        d.line([(300 + k * 20, 700), (300 + k * 20, 820)], fill=(250, 230, 220), width=2)
    fin(im, 'marche')


def basilic():
    im = Image.new('RGB', (L, H)); d = ImageDraw.Draw(im)
    degrade(d, (232, 228, 214), (206, 200, 186))
    d.polygon([(220, 640), (500, 640), (460, 900), (260, 900)], fill=(190, 104, 70))
    for k in range(40):
        a = r.uniform(-math.pi, 0)
        rho = r.uniform(40, 250)
        x, y = 360 + rho * math.cos(a), 600 + rho * math.sin(a) * 1.3
        jaune = k < 9 and y > 480
        col = (214, 190, 70) if jaune else (54, 132 + r.randrange(40), 52)
        d.ellipse([x - 34, y - 20, x + 34, y + 20], fill=col)
    fin(im, 'basilic')


if __name__ == '__main__':
    SORTIE.mkdir(parents=True, exist_ok=True)
    for f in (tomates, guitare, fleuve, soupe, livre, marche, basilic):
        f()
    print('ok', sorted(p.name for p in SORTIE.glob('*.jpg')))
