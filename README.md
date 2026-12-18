<p align="center">
  <a href="https://moinahoi.github.io/hvv-murdoku/">
    <img src="assets/readme-header.png" alt="HVV-Murdoku – Fallübersicht, interaktives 7×7-Spielfeld und Element-Übersicht" width="100%" />
  </a>
</p>

<h1 align="center">HVV-Murdoku · Tatort Hamburger ÖPNV</h1>

<p align="center">
  <strong>Interaktive Murdoku-Logikrätsel im Hamburger Nahverkehr &amp; Ticketing — eindeutig lösbar, komplett ohne Raten.</strong>
</p>

<p align="center">
  <a href="https://moinahoi.github.io/hvv-murdoku/"><strong>▶ Direkt im Browser spielen</strong></a>
  &nbsp;·&nbsp;
  <a href="MURDOKU_REGELN.md">Regelwerk</a>
</p>

---

**HVV-Murdoku** überträgt das [Murdoku](https://culpable.cat/blog/de/murdoku-regeln/)-Logikrätselprinzip in den Hamburger ÖPNV. Auf einem 7×7-Lageplan aus U-Bahn, S-Bahn, MetroBus, Elbfähre und Stationen stehen in jeder Zeile und Spalte genau eine Person — der Täter ist die einzige Person im selben Bereich wie das Opfer. Die gesamte Webapp läuft als eigenständige Single-File-HTML-Anwendung ohne externe Abhängigkeiten.

## Features

- **Rätsel & Schwierigkeitsstufen:** Abwechslungsreiche 7×7-Tatorte im HVV-Netz in drei Stufen (*Leicht*, *Mittel*, *Schwer*), jeweils mit genau einer logisch herleitbaren Lösung.
- **Interaktives Spielfeld:** Verdächtige platzieren, Ausschluss-Markierungen (`✕`) per Rechtsklick oder Ausschluss-Modus, Rückgängig (`Strg+Z`), automatische Fortschrittsspeicherung im Browser und direkte Lösungsprüfung.
- **Element-Übersicht, Regeln & A4-Druck:** Klare Übersicht aller begehbaren und blockierten ÖPNV-Objekte, integriertes Regel-Modal sowie druckfertige A4-Ansicht (optional mit Lösungsblatt auf Seite 2).
- **Deterministischer Solver:** Ein mitgelieferter Node.js-Prüfer verifiziert Eindeutigkeit, Regelkonformität, Redundanzfreiheit und Schwierigkeitskriterien vollautomatisch.

## Starten & Testen

### Lokal starten

Kein Build-Schritt und keine Abhängigkeiten erforderlich — einfach [index.html](index.html) direkt im Browser öffnen (oder online über [GitHub Pages](https://moinahoi.github.io/hvv-murdoku/) spielen).

### Rätsel & Regeln testen

Voraussetzung: [Node.js](https://nodejs.org/) (ohne `npm install`).

```bash
# Selbsttest des Solvers
node murdoku-checker.js --self-test

# Alle Fälle gegen das HVV-Elemente-Set prüfen
node murdoku-checker.js --input index.html --elements elements-hvv.json

# Strenge Prüfung inkl. Redundanz- und Schwierigkeitskriterien
node murdoku-checker.js --input index.html --elements elements-hvv.json --strict
```
