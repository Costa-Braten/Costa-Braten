# danielstofft.com – Website (Ersatz für Carrd)

Statische, mehrsprachige Seite (de / en / es / fr) im Ordner `site/`, gehostet über **GitHub Pages**.
Kein Build-Schritt, keine Abhängigkeiten. Bearbeiten über **`/editor`**.

```
site/
  index.html            Seite (Startseite, Texte/Blog, Unterseiten, Newsletter)
  assets/               CSS, JS, Favicon, Social-Card, hochgeladene Bilder (assets/uploads)
  content/site.json     alle Texte, Links, Sprachen, Newsletter-Einstellungen
  content/posts.json    Blogbeiträge
  editor/               Editor (Markdown-Schreibmodus im Stil von iA Writer)
.github/workflows/pages.yml   veröffentlicht site/ bei jedem Push auf main
```

## Einmalig einrichten

1. Diesen Branch nach `main` mergen.
2. GitHub → Repository → **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.
3. Unter **Settings → Pages → Custom domain** `danielstofft.com` eintragen und „Enforce HTTPS“ aktivieren.
4. DNS bei deinem Domain-Anbieter umstellen (die Carrd-Einträge entfernen):
   - `A`-Records für `danielstofft.com`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` für `www`: `costa-braten.github.io`
5. Erst wenn die neue Seite unter danielstofft.com läuft, das Carrd-Abo kündigen.

## Editor (`danielstofft.com/editor`)

Beim ersten Öffnen braucht der Editor einen **Fine-grained Personal Access Token**:
<https://github.com/settings/personal-access-tokens/new> → *Only select repositories* → dieses Repo →
*Permissions → Contents: Read and write*. Der Token bleibt nur in deinem Browser gespeichert.

- **Seite**: alle Texte je Sprache (Tabs DE/EN/ES/FR, „+ Sprache“ für weitere), Abschnitte, Unterseiten, Links.
- **Beiträge**: öffnet den Schreibmodus – Vollbild, iA-Writer-Schrift, Markdown.
  - Toolbar & Shortcuts: ⌘B fett, ⌘I kursiv, ⌘K Link, ⇧⌘I Bild, ⌘1–3 Überschrift, ⌘P Vorschau, ⌘S speichern, Esc fertig
  - Bilder per Button, Drag & Drop oder Einfügen (⌘V) – werden automatisch nach `assets/uploads/` hochgeladen
  - URL über markierten Text einfügen → wird zum Link; Listen setzen sich mit Enter fort
  - „Fokus“ (Typewriter-Modus), „Info“ (Titel, Datum, Sprache, Tags, Entwurf), Wort-/Zeichenzähler
- **Speichern & veröffentlichen** erzeugt einen Commit; ca. 1 Minute später ist die Seite aktualisiert.

## Design

Typografie und Farben angelehnt an thelightphone.com (dort: Futura PT + Akkurat, beide lizenzpflichtig –
hier die freien Pendants **Jost** + **Inter**), Struktur an tim.blog (Texte/Blog mit Suche, Newsletter, Kontakt).
Editor-Schrift: iA Writer Quattro (SIL Open Font License, siehe `site/editor/fonts/LICENSE.md`).

Alte Carrd-Links mit `#en`, `#es`, `#fr`, `#home` funktionieren weiter.
