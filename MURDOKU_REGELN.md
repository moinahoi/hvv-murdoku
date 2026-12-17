# Murdoku-Regeln & Fall-Design (szenario-unabhängig)

Verbindliches Regelwerk für Murdoku-Logikrätsel beliebiger Themenwelten und Szenen (Quelle: offizielle Grundregeln sowie Grenzfälle laut [culpable.cat/blog/de/murdoku-regeln](https://culpable.cat/blog/de/murdoku-regeln/)). Jeder Fall muss unter diesen Regeln **genau eine eindeutige Lösung** haben.

## 1. Grundregeln (Raster, Personen, Opfer, Täter)

- **Eine Person pro Zeile und Spalte (Sudoku-Regel):** In jeder Zeile (West–Ost) und jeder Spalte (Nord–Süd) steht genau eine Person.
- **Opfer zählt voll mit:** Das Opfer belegt genau ein Feld und zählt für die Zeilen- und Spaltenregel wie alle anderen Personen. Nach der Platzierung aller Verdächtigen liegt das Opfer auf dem verbleibenden Feld (in schweren Fällen hilft die Opfer-Regel bereits während der Herleitung).
- **Täter-Regel:** Der Täter ist diejenige Person, die sich **als Einzige im selben Raum wie das Opfer** aufhielt. Im Raum des Opfers stehen also exakt **2 Personen** (Opfer + Täter); alle übrigen Felder dieses Raums bleiben leer.
- **Mehrere Personen pro Raum erlaubt:** Außer für den Raum des Opfers (und explizite „allein mit …“-Hinweise) gibt es keine Raum-Obergrenze — es dürfen 0, 1, 2 oder mehr Personen im selben Raum stehen, solange jede eine eigene Zeile und Spalte belegt.
- **Wahrheitsgehalt & Eindeutigkeit:** Keine Aussage lügt, es gibt keine Tricks. Ein Fall mit 0 oder mehr als 1 Lösung ist fehlerhaft.
- **Keine doppelten / redundanten Hinweise:** Wenn ein Teilhinweis einer Person bereits eindeutig genau 1 Feld übrig lässt (z. B. Raum + Ausschluss lässt nur noch 1 Feld frei), darf kein weiterer überflüssiger Zusatzhinweis angehängt werden. Ebenso sind wirkungslose Zusatzbedingungen zu vermeiden, die keinen Kandidaten mehr ausschließen.

## 2. Begehbare vs. blockierte Felder (Möbel & Objekte)

- **Besetzbare / begehbare Felder:** Freie Bodenfelder sowie Felder mit Sitz-, Liege- oder Bodenobjekten, auf die man treten/sitzen/liegen kann: **Stuhl, Bett, Teppich, Sofa, Sessel, Bank**.
  - Mehrteilige begehbare Möbel (z. B. Doppelbett über 2 Felder) erlauben alle belegten Felder dieses Möbels.
- **Blockierte („tote“) Felder — müssen leer bleiben:** Feste Einrichtungsgegenstände, auf die man nicht steigen kann: **Tisch, Regal, Fernseher, Pflanze, Schrank, Herd, Anrichte, Schreibtisch** (sowie themenspezifisch analoge feste Objekte, Säulen, Tresen, Automaten, Absperrungen etc.).
  - Auf blockierten Feldern steht niemals eine Person (auch nicht das Opfer); man kann nur daneben stehen.

## 3. Nachbarschaft („neben“), Wände & Raumgrenzen

- **Strikt orthogonal (4 Nachbarn):** „Neben“ bedeutet ausschließlich das Teilen einer gemeinsamen Kante in **Nord, Süd, Ost oder West** (4 Felder, nicht 8). **Diagonalen/Ecken zählen nicht**, ebenso wenig 2 Felder Abstand.
- **Wände und Raumgrenzen blockieren „neben“:** Zwei Felder auf verschiedenen Seiten einer Wand bzw. Raumgrenze sind **keine Nachbarn**. Eine Person steht niemals durch eine Wand / über eine Raumgrenze hinweg „neben“ einem Objekt oder einer anderen Person im Nachbarraum.
- **Fenster zählen als Wand:**
  - Ein Fenster sitzt in einer Wand (kein Loch, kein Durchgang) und belegt kein eigenes Feld; niemand kann auf einem Fenster stehen.
  - „Vor dem Fenster“ bezeichnet exakt **ein Feld pro Fenster** — das direkt innen angrenzende Feld am Glas (zugleich ein Feld an dieser Wand). Bei zwei Fenstern im Raum gibt es genau zwei Kandidatenfelder.
  - Zwei Felder beiderseits einer Wand mit Fenster sind keine Nachbarn.
- **Türen:**
  - Auf einer Tür kann niemand stehen und sie ist kein Möbelstück.
  - Eine **Innentür** ist eine Öffnung in einer Trennwand zwischen zwei Räumen und berührt auf jeder Seite ein Feld — **„neben der Tür“** kann daher Felder in beiden angrenzenden Räumen zulassen. Bei Tür-Hinweisen immer zuerst prüfen, ob die Tür in einer Außen- oder Innenwand liegt.

## 4. Himmelsrichtungen, Raum-Hinweise & Realitätsbezug

- **Orientierung wie auf einer Landkarte:** **Norden = oben, Süden = unten, Westen = links, Osten = rechts**.
- **Keine Spielfeld-/Wand-Rand-Hinweise:** Formulierungen wie *„an der Nord-/Süd-/Ost-/Westwand“*, *„nicht an einer Außenwand“*, *„in einer Ecke des Plans“* oder *„in der X. Reihe/Spalte von der Nord-/Ostwand“* sind **nicht erlaubt** — sie beziehen sich zu stark auf das künstliche Raster statt auf die reale Szene. Alle Hinweise nutzen ausschließlich reale Tatort-Bezüge (Bereiche/Räume, Möbel/Objekte, Personenbeziehungen, Himmelsrichtungen und relative Abstände).
- **Zeilen-/Spaltenvergleiche:** Angaben wie „genau eine Spalte östlich von X“ oder „eine Zeile südlich von X“ beziehen sich auf das Gesamtraster (dürfen also Personen in verschiedenen Räumen vergleichen).
- **„Allein mit X“:** Exakt **2 Personen** im selben Raum (Sprecher + X). Reines Anzahlkriterium, kein Abstand nötig; alle anderen Felder dieses Raums sind für alle übrigen Personen ausgeschlossen.
- **„Allein in seinem/ihrem Bereich“:** Exakt **1 Person** in diesem Raum; alle übrigen Felder dieses Raums sind für alle anderen Personen (inkl. Opfer) ausgeschlossen.
- **„Im selben Raum wie X“ / „zusammen mit X“:** Beide teilen denselben Raum (weitere Personen sind erlaubt; Raum bleibt zunächst offen). Die Negation („nicht zusammen mit X“) schließt den gesamten Raum von X aus.

## 5. Hinweis-Design, Kartenreihenfolge, Kategorien & Schwierigkeitsstufen

- **Keine lineare Vorgänger-Kette (Karten mischen):** Verdächtigen-Karten dürfen nicht in Lösungsreihenfolge (links → rechts, oben → unten) gelistet sein, sodass man sie stumpf der Reihe nach abarbeiten kann. Direkte Bezüge auf unmittelbar benachbarte Karten sind auf **maximal 1 pro Fall** bei *Leicht* und **0** bei *Mittel* und *Schwer* begrenzt.
- **Abwechslung & Wiederholungslimit:** Derselbe spezifische Hinweistyp (z. B. *„genau eine Spalte östlich/westlich von Person Y“* oder *„neben [Objekt]“*) darf sich pro Fall **höchstens 1-mal wiederholen** (also **max. 2× pro Fall**). Jeder Fall kombiniert mehrere verschiedene Hinweiskategorien.

### Erlaubte Kategorien typischer Murdoku-Hinweise (jeweils inkl. Negation)

| # | Kategorie | Positiv-Beispiele | Negation / Ausschluss |
|---|-----------|-------------------|-----------------------|
| 1 | **Raum-/Bereichszugehörigkeit** | „war in [Raum]“ | „war nicht in [Raum]“ |
| 2 | **Personen-Raumbeziehung** | „war zusammen mit [Person] (im selben Raum)“, „war allein mit [Person]“, „war allein in ihrem Bereich“ | „war nicht zusammen mit [Person]“ |
| 3 | **Position auf begehbarem Möbel** | „saß/stand auf [Bank/Stuhl/Bett/Teppich]“ | „saß/stand nicht auf [Möbel]“ |
| 4 | **Objekt-Nachbarschaft** *(orthogonal, im selben Raum)* | „stand neben [Objekt]“ | „stand nicht neben [Objekt]“ |
| 5 | **Personen-Nachbarschaft** *(orthogonal, im selben Raum)* | „stand direkt neben [Person]“ | „stand nicht neben [Person]“ |
| 6 | **Exakter Raster-Abstand zu einer Person** | „genau 1 Spalte östlich/westlich von [Person]“, „genau 2 Zeilen südlich von [Person]“, „genau 1 Spalte westlich von jemandem in [Raum] / auf [Möbel]“ | „nicht in einer Nachbarspalte/-zeile von [Person]“ |
| 7 | **Richtungs- & Zwischen-Bezug** *(ohne exakten Abstand)* | „nördlich / südlich / östlich / westlich von [Person]“, „(in Zeile/Spalte) zwischen [Person A] und [Person B]“ | „nicht nördlich/östlich von [Person]“ |
| 8 | **Opfer- & Raum-Anzahl-Hinweise** | „Das Opfer war allein mit dem Mörder“, „in [Raum] war niemand / genau 1 Person“ | „[Raum] war nicht leer“ |

*(Hinweis: Künstliche Planrand-/Wand-Hinweise wie „Nordwand“, „Westwand“, „Außenwand“, „X. Reihe von der Wand“ sind ausdrücklich ausgeschlossen.)*

### Verbindliche Schwierigkeitsstufen

Die drei Stufen trennen sich klar und deterministisch prüfbar in drei aufsteigende Lösungsstufen (**1-Schritt-Direktlogik** → **2-Karten-Kombination / AC-3** → **globale Logik + Opfer-Regel**):

| Kriterium *(für `N×N`-Raster, Standard `7×7`)* | **Leicht** | **Mittel** | **Schwer** |
|-----------|------------|------------|------------|
| **Direkt-Anker** *(Einzelhinweis → 1 Feld)* | **1–3** *(allg. `1 .. max(2, ⌊(N-1)/2⌋)` — sofortiger Einstieg, aber nicht alles vorgegeben)* | **0** *(kein 1-Karten-Sofortstart)* | **0** *(keine Person einzeln festlegbar)* |
| **Verdächtige ohne eigene Raumangabe** | **0–3** *(höchstens die Hälfte: `≤ ⌊(N-1)/2⌋`; mind. die Hälfte nennt direkt ihren Raum)* | **1–3** *(mind. 1 ohne direkten Raum)* | **≥ 3** *(mind. die Hälfte ohne direkten Raum: `≥ ⌈(N-1)/2⌉`)* |
| **Nachbar-Bezüge** *(Karte `i` ↔ `i±1`)* | **≤ 1** *(keine lineare Kette)* | **0** *(Karten gemischt)* | **0** *(Karten gemischt)* |
| **Hinweiskategorien** | **≥ 3** | **≥ 4** | **≥ 5** |
| **Max. Wiederholung je Hinweistyp** | **≤ 1** *(max. 2× je Typ)* | **≤ 1** *(max. 2× je Typ)* | **≤ 1** *(max. 2× je Typ)* |
| **Ohne Opfer-Regel (`solsWithoutVictim`)** | **= 1** *(Opfer = letztes Restfeld)* | **= 1** *(ohne Opfer-Regel eindeutig)* | **> 1** *(Opfer-Regel **zwingend** nötig!)* |
| **Lösungsmechanik (deterministisch)** | **Reine 1-Schritt-Propagation (`directSolved = true`):** ab den Direkt-Ankern löst sich jede weitere Person direkt über bereits platzierte Personen + Zeilen-/Spaltenausschluss (ohne AC-3 zwischen unplatzierten Karten, ohne Opfer-Regel) | **2-Karten-Kombination (`directSolved = false`, `ac3Solved = true`):** 1-Schritt-Logik reicht nicht; erst Arc-Consistency zwischen unplatzierten Karten + Sudoku-Ausschluss löst eindeutig (ohne globale Fallunterscheidung, ohne Opfer-Regel) | **Globale Logik + Opfer-Regel (`ac3Solved = false`, `solsWithoutVictim > 1`):** lokale 2-Karten-Propagation reicht nicht; erst Opfer-Regel, „allein“-Ausschlüsse und globale Mehrschritt-Logik (3+ Karten) liefern genau 1 Lösung |

- **Leicht (Einsteiger):** **1–3 Direkt-Anker** liefern sofort sichere Startfelder (gleichzeitig bleibt mindestens die Hälfte der Verdächtigen logisch herzuleiten). Mindestens die Hälfte der Verdächtigen nennt seinen Bereich direkt, maximal 1 direkter Nachbar-Karten-Bezug, mindestens 3 Hinweiskategorien (max. 1 Wiederholung je Typ). Der gesamte Fall löst sich Schritt für Schritt über bereits platzierte Personen und einfachen Zeilen-/Spaltenausschluss (`directSolved = true`, `solsWithoutVictim = 1`); das Opfer bleibt am Ende als einziges Feld übrig.
- **Mittel (Kombination):** **0 Direkt-Anker** — kein einzelner Hinweis platziert sofort eine Person (`directSolved = false`). Der Einstieg gelingt erst durch das **Kombinieren von 2 (bis 3) nicht benachbarten Karten** (Arc-Consistency + Sudoku-Ausschluss, `ac3Solved = true`). Mindestens 1 Verdächtiger nennt seinen Bereich nicht direkt, 0 direkte Nachbar-Karten-Bezüge, mindestens 4 Kategorien (max. 1 Wiederholung je Typ); der Fall bleibt aber **ohne** globale Fallunterscheidung und **ohne** zwingende Opfer-Regel eindeutig (`solsWithoutVictim = 1`).
- **Schwer (Profi):** **0 Direkt-Anker**, **0 Nachbar-Karten-Bezüge**, mindestens die Hälfte der Verdächtigen (bei 7×7: **≥ 3**) ohne direkte Raumangabe, mindestens 5 Kategorien (max. 1 Wiederholung je Typ). Lokale 2-Karten-Propagation reicht nicht aus (`ac3Solved = false`), und **ohne** die Opfer-Regel existieren **> 1 Lösungen** — erst das Zusammenspiel aus Opfer-Regel, „allein“-Ausschlüssen und globaler Zeilen-/Spalten-/Raum-Logik erzwingt die eindeutige Lösung.

## 6. Pflichtprüfung bei Fall-Erstellung & -Änderung (Solver-Checkliste)

Vor jeder Veröffentlichung oder Änderung eines Falls per deterministischem Solver prüfen:
1. Alle „neben“-Prüfungen respektieren Raumgrenzen/Wände (nur Kanten ohne Trennwand; keine Nachbarschaft durch Wände).
2. Keine Person steht auf einem blockierten Feld; begehbare Objekte entsprechen streng dem aktiven Elemente-Set (Möbel-Regel).
3. Unter allen Regeln zusammen existiert **genau 1 eindeutige Lösung**, bei der das Opfer genau mit dem Täter allein im Raum ist.
4. Keine doppelten/wirkungslosen Hinweise: Kein Hinweis enthält Zusatzbedingungen, wenn frühere Bedingungen dieser Person bereits genau 1 Feld festlegen oder eine Bedingung 0 Kandidaten eliminiert.
5. Keine Spielfeld-/Wand-Rand-Hinweise („Nordwand“, „Westwand“, „Reihe von der Wand“ etc.).
6. Schwierigkeitsstufe, Kartenreihenfolge & Vielfalt erfüllen alle Kriterien aus der Tabelle oben:
   - **Leicht:** `1–3` Direkt-Anker (allg. `1 .. max(2, ⌊(N-1)/2⌋)`), höchstens die Hälfte ohne Raumangabe (`≤ ⌊(N-1)/2⌋`), Nachbar-Bezüge `≤ 1`, `≥ 3` Kategorien, max. 1 Wiederholung je Typ, per reiner 1-Schritt-Propagation ohne Opfer-Regel lösbar (`directSolved = true`, `solsWithoutVictim = 1`).
   - **Mittel:** `0` Direkt-Anker, `≥ 1` Person ohne Raumangabe, Nachbar-Bezüge `= 0`, `≥ 4` Kategorien, max. 1 Wiederholung je Typ, nicht per 1-Schritt-Start, aber per lokaler 2-Karten-Kombination (AC-3 + Sudoku) ohne Opfer-Regel eindeutig (`directSolved = false`, `ac3Solved = true`, `solsWithoutVictim = 1`).
   - **Schwer:** `0` Direkt-Anker, mind. die Hälfte ohne Raumangabe (`≥ ⌈(N-1)/2⌉`), Nachbar-Bezüge `= 0`, `≥ 5` Kategorien, max. 1 Wiederholung je Typ, lokale Propagation reicht nicht aus (`ac3Solved = false`) **und** ohne Opfer-Regel existieren `> 1` Lösungen.

## 7. Austauschbares Elemente-Set & allgemeiner Prüfer

Der szenario-unabhängige, deterministische Prüfer [murdoku-checker.js](murdoku-checker.js) akzeptiert beliebige Murdoku-Szenarien (JSON oder Single-File-HTML) zusammen mit einem austauschbaren Elemente-Set:

```bash
node murdoku-checker.js --input <faelle.json|app.html> --elements <elemente.json> [--strict] [--json]
```

Format einer Elemente-Set-Datei (begehbar `blocked: false`, blockiert `blocked: true`, optional `aliases` für natürlichsprachige Hinweise):
```json
{
  "name": "Klassisches Herrenhaus",
  "elements": {
    "bett":    { "blocked": false, "aliases": ["Bett", "Doppelbett"] },
    "teppich": { "blocked": false, "aliases": ["Teppich"] },
    "tisch":   { "blocked": true,  "aliases": ["Tisch"] },
    "pflanze": { "blocked": true,  "aliases": ["Pflanze"] }
  }
}
```
Alternativ wird auch die Kurzform `{ "walkable": ["bett", "stuhl"], "blocked": ["tisch", "pflanze"] }` akzeptiert.
