# HVV-Murdoku · Repository-Anweisungen

## 1. Repo-Basis & Projektkonventionen

### Dateistruktur
- [index.html](index.html) — eigenständige Single-File-Webapp (Vanilla HTML/CSS/JS, keine Build-Tools oder externen Laufzeit-Abhängigkeiten). Enthält Startseite, Element-Übersicht (`#elementsView`), Spielfeld, Verdächtigen-Karten, Regel-Modal (`#rulesModal`), A4-Druckansicht (`buildPrintView`), Daten (`PUZZLES`, `OBJECT_INFO`) sowie alle SVGs (`renderObjectSVG`, `renderPortraitSVG`, `renderVehicleBackdropSVG`).
- [murdoku-checker.js](murdoku-checker.js) — deterministischer, szenario-unabhängiger Node.js-Solver und Regelprüfer (ohne externe Abhängigkeiten).
- [elements-hvv.json](elements-hvv.json) — austauschbares Elemente-Set (Begehbar/Blockiert + Hinweis-Aliasse) für dieses Szenario.
- [MURDOKU_REGELN.md](MURDOKU_REGELN.md) — szenario-unabhängiges, wiederverwendbares Murdoku-Regelwerk.

### Code- & UI-Konventionen
- **Single Source of Truth für Objekte:** Die Element-Übersicht (`#elementsView`) speist sich dynamisch aus den in `PUZZLES` verwendeten Objekttypen. Jeder verwendete Objekttyp muss vollständig in `OBJECT_INFO` (`name`, `label`, `blocked`, `desc`), in [elements-hvv.json](elements-hvv.json) und in `renderObjectSVG` existieren; `obj.blocked` in jedem Fall muss mit `OBJECT_INFO[obj.type].blocked` und [elements-hvv.json](elements-hvv.json) übereinstimmen.
- **Porträts:** Jede verwendete `avatar`-ID (bzw. `person.id` ohne `avatar`) muss in `renderPortraitSVG` vorhanden sein.
- **UI-Texte synchron halten:** Bei Regel-, Objekt- oder Fallanzahl-Änderungen immer Regel-Modal (`#rulesModal`), Legende (`.legend-bar`), A4-Druckregeln (`buildPrintView`) und die Startseiten-Überschrift mitprüfen.

### Pflichtprüfung vor Änderungen
```bash
node murdoku-checker.js --self-test
node murdoku-checker.js --input index.html --elements elements-hvv.json
node murdoku-checker.js --input index.html --elements elements-hvv.json --strict
```
*(Prüft CSS-Klammern, JS-Syntax, Elemente-Set-Konsistenz, Eindeutigkeit, Redundanz und Schwierigkeitskriterien; zusätzlich SVG-/Avatar-Abdeckung prüfen.)*

---

## 2. Murdoku- & Szenario-Regeln (HVV)

### Allgemeine Murdoku-Regeln (szenario-unabhängig)
Für alle Fälle in diesem Repository gilt [MURDOKU_REGELN.md](MURDOKU_REGELN.md) verbindlich:

@[Murdoku-Regeln](MURDOKU_REGELN.md)

### HVV-/ÖPNV-Szenario-Spezifika
- **Reale ÖPNV-Umgebung:** Alle Hinweise beziehen sich ausschließlich auf echte HVV-Bereiche, Objekte, Personenbeziehungen und Himmelsrichtungen (keine Spielfeld-/Wand-Rand-Hinweise).
- **HVV-Objekte (definiert in [elements-hvv.json](elements-hvv.json)):**
  - **Begehbar (`blocked: false`):** freie Bodenfelder, `bank` (Bank), `stuhl` (Stuhl).
  - **Blockiert (`blocked: true` — müssen leer bleiben, man steht nur daneben):** `automat` (Ticketautomat), `checkin` (Check-in-Säule — explizit **nicht** begehbar!), `tresen`, `infotafel`, `baum`, `poller`, `sperre`, `schliessfach`, `fahrer_bus`, `fahrer_ubahn`, `fahrer_sbahn`, `fahrer_metronom`, `steuer_faehre`, `tunnel`, `gleissignal`, `u3_saeule`, `dienstpult`, `kaffeetisch`, `kiosk_theke`, `kiosk_regal`, `wasser`, `gleisbruecke`.
