"""Fabrique des photos d'essai (JPEG avec en-tête EXIF : date de prise de vue,
orientation, petite image intégrée), pour éprouver l'import des photos sans
aucune vraie photo. Une sur sept n'a pas de petite image intégrée, et quatre
sur dix sont « couchées » avec l'orientation 6, comme le font les téléphones.

Avec « whatsapp » en troisième argument : des images sans EXIF, nommées
comme celles que WhatsApp enregistre (IMG-AAAAMMJJ-WA0000.jpg).

Usage : python3 outils/tests/fabriquer_photos.py N DOSSIER [whatsapp]
"""
import io, random, struct, sys
from datetime import datetime, timedelta
from PIL import Image, ImageDraw

N = int(sys.argv[1]) if len(sys.argv) > 1 else 300
SORTIE = sys.argv[2]
r = random.Random(7)


def exif(dt, orient, thumb):
    s = dt.strftime('%Y:%m:%d %H:%M:%S').encode() + b'\0'
    ifd0, exifoff, stroff, ifd1, thoff = 8, 38, 56, 76, 106
    t = b'MM' + struct.pack('>HI', 42, ifd0)
    t += struct.pack('>H', 2) + struct.pack('>HHIHH', 0x0112, 3, 1, orient, 0) + struct.pack('>HHII', 0x8769, 4, 1, exifoff) + struct.pack('>I', ifd1)
    t += struct.pack('>H', 1) + struct.pack('>HHII', 0x9003, 2, len(s), stroff) + struct.pack('>I', 0)
    t += s
    t += struct.pack('>H', 2) + struct.pack('>HHII', 0x0201, 4, 1, thoff) + struct.pack('>HHII', 0x0202, 4, 1, len(thumb)) + struct.pack('>I', 0)
    assert len(t) == thoff, len(t)
    t += thumb
    corps = b'Exif\0\0' + t
    return b'\xff\xe1' + struct.pack('>H', len(corps) + 2) + corps


if len(sys.argv) > 3 and sys.argv[3] == 'whatsapp':
    for k in range(N):
        im = Image.new('RGB', (2000, 1500), tuple(r.randrange(256) for _ in range(3)))
        ImageDraw.Draw(im).text((40, 40), f'WhatsApp {k}', fill=(255, 255, 255))
        im.save(f'{SORTIE}/IMG-202607{1 + k % 28:02d}-WA{k:04d}.jpg', 'JPEG', quality=70)
    print('ok', N)
    sys.exit()

debut = datetime(2023, 1, 1)
for k in range(N):
    portrait = r.random() < 0.4
    if portrait:  # l'appareil enregistre couché et note l'orientation 6
        vrai = Image.new('RGB', (900, 1200), (20, 20, 20))
        vd = ImageDraw.Draw(vrai)
        vd.rectangle([0, 0, 900, 300], fill=(240, 200, 40))
        vd.text((30, 30), f'#{k} HAUT', fill=(0, 0, 0))
        vd.ellipse([200, 500, 700, 1000], fill=tuple(r.randrange(256) for _ in range(3)))
        im = vrai.rotate(90, expand=True)   # couchée ; l'orientation 6 la redresse
    else:
        im = Image.new('RGB', (1200, 900), tuple(r.randrange(256) for _ in range(3)))
        d = ImageDraw.Draw(im)
        for _ in range(6):
            x, y = r.randrange(1200), r.randrange(900)
            w = r.randrange(80, 400)
            d.ellipse([x, y, x + w, y + w], fill=tuple(r.randrange(256) for _ in range(3)))
        d.rectangle([0, 0, 260, 120], fill=(255, 255, 255))
        d.text((20, 20), f'#{k} paysage', fill=(0, 0, 0))
    th = io.BytesIO()
    im.resize((160, 120)).save(th, 'JPEG', quality=70)
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=80)
    data = b.getvalue()
    if r.random() < 0.8:
        dt = debut + timedelta(days=r.random() * 700)
    else:  # une soirée chargée
        dt = datetime(2024, 6, 1, 18) + timedelta(minutes=r.random() * 240)
    sans_vignette = k % 7 == 0   # chemin du décodage complet
    app1 = exif(dt, 6 if portrait else 1, b'' if sans_vignette else th.getvalue())
    open(f'{SORTIE}/IMG_{k:04d}.jpg', 'wb').write(data[:2] + app1 + data[2:])
print('ok', N)
