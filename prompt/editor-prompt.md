# Editor im Stil von iA Writer: Umbau-Prompt

Baue den Editor dieses Projekts so um, dass er sich anfühlt wie iA Writer: eine Spalte Text in Markdown, sonst fast nichts. Der Editor wird ruhiger und übersichtlicher und lässt sich am Handy bedienen. Er darf aber nichts von dem verlieren, was er heute kann. Jede bestehende Funktion bleibt erhalten und bekommt nur eine leisere Form.

## 1. Erst verstehen, dann bauen

Bevor du etwas änderst, lies den bestehenden Editor und die Inhalte, die er bearbeitet. Schreib eine kurze Liste:

1. Welche Inhalte gibt es (Seiten, Beiträge, Bücher mit einzelnen Seiten, Galerien, Einstellungen, Übersetzungen)?
2. Welche Funktionen gibt es (Bilder, Links, Reihenfolge ändern, Veröffentlichen, Vorschau, Sprachen, Freigaben)?
3. Wie wird gespeichert (Datei, API, Git, Datenbank)?

Ordne dann jede Funktion genau einem von drei Orten zu:

1. **Markdown im Text**, wenn sie sich schreiben lässt. Beispiele: Überschriften, Links, Bilder, Zitate, Seitenumbrüche, Bildunterschriften.
2. **Ein Wort in der oberen Leiste**, wenn man sie oft braucht. Beispiele: Dokument wählen, Vorschau, Speichern, Sprache.
3. **Eine Karte**, also ein kleines Overlay, wenn man sie selten braucht oder sie mehrere Einstellungen hat. Beispiele: Bildwerkzeug, Hilfe, Seitenübersicht eines Buchs, Metadaten.

Was keinen der drei Orte bekommt, wird nicht gelöscht, sondern landet in einer Karte. Zeig mir die Zuordnung, bevor du umbaust.

## 2. Die Oberfläche

Der Bildschirm hat nur drei Schichten:

1. **Leiste oben**: eine Zeile in kleiner, gedämpfter Schrift. Links das Dokument (ein Auswahlfeld), dann die Sprachen als Kürzel (de en es fr), rechts Vorschau, Hilfe und Speichern. Während man tippt, blendet sie sich langsam aus und kommt bei Mausbewegung, Antippen oder Pause wieder.
2. **Die Seite**: eine Spalte von höchstens 720px, viel Luft oben (etwa 18vh) und unten (etwa 40vh). Darin ein Textfeld, das mit dem Inhalt mitwächst, ohne Rahmen, ohne Hintergrund, ohne Scrollbalken im Feld.
3. **Fuß unten**: eine Zeile mit Status, zum Beispiel Wortzahl oder „gespeichert“. Blendet sich beim Tippen ebenfalls aus.

Ungespeicherte Änderungen zeigt ein kleiner roter Punkt vor „Speichern“, sonst nichts. Keine Toolbars, keine Icons, keine Seitenleisten, keine Tabs, keine Rahmen um Bereiche.

## 3. Gestaltung

Übernimm diese Werte genau:

    Schrift:   "iA Writer Quattro", ui-monospace, Menlo, monospace
    Größe:     18px, Zeilenhöhe 1.75 im Editor
    Hinter:    #000      (echtes Schwarz)
    Text:      #e6e4de
    Gedämpft:  #6f6e6a   (Leiste, Fuß, Hinweise)
    Linie:     #1d1d1c   (nur wo unvermeidbar)
    Cursor:    #19a6f7   (Blau wie bei iA)
    Akzent:    #c4473f   (Rot, nur für Punkt und Links)
    Auswahl:   rgba(25,166,247,.3)

Buttons sind reiner Text ohne Rand und Hintergrund. Aktive Elemente werden heller, inaktive bleiben gedämpft. Eingabefelder haben nur eine feine Linie unten. Karten haben einen fast schwarzen Hintergrund (#0e0e0e), eine feine Linie und abgerundete Ecken (10px). In der Vorschau stehen Fließtext in einer Serifenschrift (Georgia, 19px, Zeilenhöhe 1.7) und Überschriften in der Editor-Schrift. Links bekommen dort einen roten Textmarker statt einer Unterstreichung.

Keine Gedankenstriche und keine Spiegelstrich-Listen in sichtbaren Texten. Beschriftungen mit möglichst einem Wort: „Speichern“, „Vorschau“, „Hilfe“, „Los“.

## 4. Markdown ist die Bedienung

Alles, was sich schreiben lässt, wird geschrieben:

    # Titel, ## Abschnitt
    **fett**, *kursiv*
    [Linktext](https://…)
    ![Bildbeschreibung](assets/uploads/bild.jpg)
    > Zitat
    ---            (Trenner oder Seitenumbruch, siehe Bücher)

**Bilder** kommen auf drei Wegen in den Text: per Drag and Drop auf die Seite, durch Einfügen aus der Zwischenablage, oder am Handy über ein Wort in der Leiste, das die Dateiauswahl öffnet. Der Editor lädt das Bild hoch, verkleinert es vorher sinnvoll (etwa 1600px lange Kante, JPEG) und setzt an der Cursorposition die fertige Markdown-Zeile ein.

**Links**: Wenn Text markiert ist und eine URL eingefügt wird, wird daraus automatisch `[Text](URL)`.

**Tastenkürzel**: Strg/Cmd+S speichert, Strg/Cmd+P wechselt in die Vorschau, Strg/Cmd+B und +I für fett und kursiv. Am Handy ist nichts davon nötig.

**Hilfe** ist eine Karte mit dieser Markdown-Übersicht und zwei, drei Sätzen. Sie ist das einzige Handbuch.

## 5. Strukturierte Inhalte, ohne Formulare

Viele Bereiche sind mehr als ein Text: ein kleines Buch mit Seiten, eine Liste von Projekten, eine Galerie, Termine. Diese Struktur bleibt vollständig erhalten. Sie wird aber als Text bearbeitet, nicht über Formularfelder:

1. **Bücher und Seiten**: Das ganze Buch ist ein Dokument. `---` auf einer eigenen Zeile trennt Seiten. Die erste Zeile einer Seite kann ein Titel sein (`# …`). Die Leiste zeigt dann zusätzlich „Seite 3/12“. Antippen öffnet eine Karte mit allen Seiten als Liste von Titeln. Antippen einer Seite springt dorthin. Die Reihenfolge ändert man in dieser Karte durch Ziehen. Die Vorschau zeigt genau eine Seite so, wie sie später aussieht, mit Weiter und Zurück.
2. **Seiten mit Gestaltung** (Bild links, Text rechts, Vollbild usw.): Die Variante steht als eine Zeile am Seitenanfang, etwa `layout: bild-links`. Die Seitenkarte bietet die möglichen Varianten zum Antippen an und schreibt diese Zeile. Unbekannte Werte bleiben unangetastet.
3. **Listen von Einträgen** (Projekte, Termine, Gästebuch): ein Eintrag pro Abschnitt mit `##` als Kopf, Zusatzangaben als `schlüssel: wert` direkt darunter, dann freier Text.
4. **Metadaten** (SEO-Titel, Beschreibung, Datum, Titelbild): als Kopfblock zwischen zwei `---` am Dokumentanfang (Front Matter), oder in einer Karte „Info“, wenn das Format es nicht erlaubt.

Beim Speichern wandelt der Editor den Text verlustfrei in das bestehende Datenformat zurück (JSON, Dateien, API). Beim Laden geschieht das umgekehrt. Teste den Hin- und Rückweg mit allen vorhandenen Inhalten: Nach Laden und sofortigem Speichern darf sich nichts geändert haben. Felder, die der Editor nicht kennt, bleiben erhalten.

## 6. Am Handy

Am Handy soll man ohne Anleitung Inhalte ändern können:

1. Die Leiste passt in eine Zeile. Was nicht passt, wandert in ein „…“, das eine Karte öffnet.
2. Schriftgröße mindestens 16px in Eingaben, damit iOS nicht zoomt. Tippziele mindestens 44px hoch.
3. Die Seite nutzt die volle Breite mit 20px Rand. Beachte die sicheren Ränder (`env(safe-area-inset-*)`).
4. Die Leiste blendet sich nicht aus, solange die Tastatur zu und nichts getippt ist.
5. Karten öffnen sich am Handy als Blatt von unten, groß genug zum Ziehen und Sortieren.
6. Teste mit 390px Breite und echtem Touch-Ziehen.

## 7. Sprachen

Wenn die Seite mehrere Sprachen hat: Geschrieben wird auf Deutsch. Die Sprachkürzel in der Leiste zeigen die anderen Fassungen. Beim Speichern werden nur die geänderten deutschen Abschnitte automatisch übersetzt. Links, Bildpfade, Markdown-Zeichen und `schlüssel:`-Zeilen bleiben dabei unverändert. Schlägt die Übersetzung fehl, wird trotzdem gespeichert und im Fuß ein kurzer Hinweis gezeigt. Von Hand geänderte Übersetzungen werden nicht überschrieben, solange sich der deutsche Abschnitt nicht ändert.

## 8. Anmeldung und Sicherheit

Die Anmeldung ist eine Seite mit einem Feld und einem Wort („Los“). Zugangsschlüssel bleiben nur im Browser gespeichert (localStorage), nie im Code, nie im Repository. Ein Demo-Modus ohne Anmeldung zeigt den Editor mit Beispielinhalt, ohne zu speichern.

## 9. Fertig ist es, wenn

1. Jede Funktion aus der Liste in Schritt 1 erreichbar ist und funktioniert.
2. Laden und sofortiges Speichern alle Inhalte unverändert lässt.
3. Ein Bild am Handy in unter drei Fingertipps im Text steht.
4. Eine Buchseite sich am Handy finden, ändern, verschieben und in der Vorschau ansehen lässt.
5. Beim Tippen auf dem Bildschirm nur noch Text zu sehen ist.

Zeig mir zum Schluss Screenshots vom Desktop (1280px) und vom Handy (390px), jeweils beim Schreiben, in der Vorschau und mit offener Karte.
