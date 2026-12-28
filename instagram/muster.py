"""Gebogenes Schachbrett, das an allen vier Kanten periodisch ist.

Instagram schiebt bei jedem neuen Beitrag alle Kacheln einen Platz weiter.
Darum hat jede Kachel dieselben Kanten: jede passt neben, ueber und unter jede.
Nur im Inneren biegt sich das Brett je nach Kachel (seed) anders.
"""
import numpy as np
from PIL import Image

W, H = 1080, 1440          # 3:4, so zeigt Instagram das Profilraster
ROT, GRUEN = (126, 49, 61), (144, 141, 80)   # aus dem Profilbild gemessen
SPALTEN, REIHEN = 4, 6     # beide gerade, sonst kippen an der Naht die Farben


def brett(seed, w=W, h=H, ss=2):
    r = np.random.default_rng(seed)
    x, y = np.meshgrid((np.arange(w * ss) + .5) / (w * ss), (np.arange(h * ss) + .5) / (h * ss))
    t = 2 * np.pi
    # Grundwelle: ganzzahlige Frequenzen, fuer alle Kacheln gleich -> Kanten passen
    u = SPALTEN * x + .42 * np.sin(t * (y + .1)) + .20 * np.sin(t * (2 * y + x))
    v = REIHEN * y + .50 * np.sin(t * (x + .3)) + .22 * np.sin(t * (2 * x - y))
    # Eigene Biegung: laeuft samt Steigung zum Rand hin auf null aus
    f = (np.sin(np.pi * x) * np.sin(np.pi * y)) ** 2
    for _ in range(3):
        a, b, p, q = r.uniform(-1, 1, 4)
        u = u + .55 * a * f * np.sin(t * (y * r.uniform(.6, 1.6) + p))
        v = v + .75 * b * f * np.sin(t * (x * r.uniform(.6, 1.6) + q))
    s = np.sin(np.pi * u) * np.sin(np.pi * v)
    m = np.clip(s / .05 + .5, 0, 1)[..., None]
    img = np.array(ROT) * (1 - m) + np.array(GRUEN) * m
    img = img.reshape(h, ss, w, ss, 3).mean((1, 3))
    img += np.random.default_rng(0).normal(0, 3.2, (h, w, 1))   # Papierkorn
    return Image.fromarray(np.clip(img, 0, 255).astype('uint8'))


NACHT, LILA, FLIEDER = (27, 20, 48), (112, 92, 190), (190, 178, 238)


def fluss(seed, w=W, h=H, ss=2):
    """Playtipus: Wasserbaender. Gleiche Regel wie brett(): Kanten periodisch, innen eigen."""
    r = np.random.default_rng(seed)
    x, y = np.meshgrid((np.arange(w * ss) + .5) / (w * ss), (np.arange(h * ss) + .5) / (h * ss))
    t = 2 * np.pi
    v = 8 * y + .75 * np.sin(t * (x + .1)) + .35 * np.sin(t * (2 * x + y)) + .25 * np.sin(t * (x - 2 * y))
    f = (np.sin(np.pi * x) * np.sin(np.pi * y)) ** 2
    for _ in range(3):
        b, q = r.uniform(-1, 1, 2)
        v = v + 1.1 * b * f * np.sin(t * (x * r.uniform(.6, 1.8) + q))
    p = v % 4                                   # vier Baender, 8 je Kachel -> Naht passt
    k = .035
    s = lambda a: np.clip((p - a) / k + .5, 0, 1)[..., None]
    F = [np.array(c, float) for c in (NACHT, LILA, FLIEDER, LILA)]
    img = F[0] + (F[1] - F[0]) * s(1.3) + (F[2] - F[1]) * s(2.3) + (F[3] - F[2]) * s(2.75) + (F[0] - F[3]) * s(3.97)
    img = img.reshape(h, ss, w, ss, 3).mean((1, 3))
    img += np.random.default_rng(0).normal(0, 3, (h, w, 1))
    return Image.fromarray(np.clip(img, 0, 255).astype('uint8'))
