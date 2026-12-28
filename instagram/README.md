# Instagram-Kacheln

`python3 instagram/kacheln.py` baut aus `kacheln.json` alle Kacheln (1080 x 1440) nach `kacheln/`
und je Konto eine Rastervorschau (neuester Beitrag oben links).

- `muster.py`: gebogenes Schachbrett mit identischen Kanten, jede Kachel passt an jede
- `motive.py`: Zeichnungen
- `kacheln.json`: Text, Motiv, `seed` (Biegung im Inneren). Neue Kacheln unten anfügen.

Braucht numpy, Pillow und Playwright (Node). Mit `fonts/DanielsHand.woff2` in Daniels Handschrift, sonst Gochi Hand (OFL).
Schrift und fertige Kacheln liegen bewusst nicht im Repo, weil es oeffentlich ist.
Reel-Cover: Kachel mittig in 1080 x 1920 setzen, das Raster zeigt den 3:4-Ausschnitt.
