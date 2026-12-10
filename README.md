Die App **Sehenswürdigkeiten** macht touristische Highlights, Naturattraktionen, historische Bauwerke, familienfreundliche Ausflugsziele, Werksverkäufe und regionale Genussorte aus dem Knowledge Graph der Deutschen Zentrale für Tourismus (DZT) auf einer randlosen interaktiven Karte und in einer filterbaren Übersicht entdeckbar.

Die App ist für die Verwendung im [Open Data App Store](https://open-data-app-store.de/) gemacht und entspricht der [Open Data App Spezifikation](https://open-data-apps.github.io/open-data-app-docs/open-data-app-spezifikation/).

Mehr zu Open Data Apps unter https://github.com/open-data-apps

---

## Funktionen

Die App ist eine Single Page Application (Webapp) mit:

- Logo-Anzeige und Navigation
- Seiten für Impressum, Datenschutz, Beschreibung, Kontakt und Hauptinhalt
- Inhaltsbereich und Fußzeile

Die Konfiguration wird vom ODAS geladen. Die App bietet folgende Kernfunktionen:

- **Randlose Vollbild-Kartenansicht (100vw × 100vh)**: Interaktive Leaflet-Karte mit OpenStreetMap-Kacheln, performantem Marker-Clustering (`Leaflet.markercluster`) und zentrierten, gestochen scharfen Vektor-SVG-Pins.
- **Karten-Reset (Home-Button)**: Eigener Home-Button direkt über den Zoom-Tasten zum sofortigen Zurücksetzen auf die Ausgangsposition und den Startzoom.
- **Einklappbares Cockpit & Rand-Lasche (Desktop)**: Schlankes linkes Cockpit mit Live-Suche, Filter-Pills mit dynamischen Trefferzahlen und Schnellzugriff auf Details; einklappbar für ungestörte Kartensicht.
- **Thematische Klassifikation & Filter**:
  - Zielgruppenfilter: Kinder & Familie (Spielplätze, Freizeitparks, Erlebnispfade)
  - Alltagsorientierter Wetterfilter: *Wetterfest (Indoor)* vs. *Freiluft (Outdoor)*
  - Kostenfreier Eintritt (öffentlich zugänglich / ohne Ticket)
  - Regionale Werksverkäufe & Outlets (`schema:OutletStore`, Textiltradition)
  - Kulinarik & Genussorte (Brauereien und Weingüter, `schema:Brewery`, `schema:Winery`)
- **Vollbild Foto-Katalog**: Umschaltbare Bildergalerie der gefilterten Sehenswürdigkeiten (höchstens 60 Karten) mit großformatigen Bildern, Entfernungsangaben und Direktabsprung auf die Karte.
- **Suchgebiet Umkreis oder Gemeinde**: Wahlweise alle Ziele im Umkreis um den Ort (frei einstellbar, 1 bis 100 km) oder nur die Ziele der Gemeinde, in der der Ort liegt. Die Gemeinde bestimmt die App über die Koordinate des Ortes (amtlicher Gemeindeumriss des BKG im DZT); geladen werden die Ziele, die der DZT dieser Gemeinde über `schema:containedInPlace` zuordnet. Findet die App keine Gemeinde, zeigt sie eine Fehlermeldung statt Umkreis-Ergebnissen.
- **Transparenter Ergebnisumfang**: Cockpit und Katalog nennen, wie viele Ziele geladen, passend zum Filter und angezeigt sind. Die DZT-Abfrage lädt zunächst die 300 nächstgelegenen Ziele im eingestellten Umkreis bzw. in der Gemeinde; gibt es mehr Treffer, holt „Weitere Ziele laden“ im Cockpit jeweils die nächsten 300. Diesen Hinweis zeigt das Cockpit nur, solange die Grenze erreicht ist und weitere Ziele nachgeladen werden können. Der Foto-Katalog zeigt höchstens 60 Karten; die Anzeige ist keine vollständige Erfassung aller Sehenswürdigkeiten im Suchgebiet. Geladen werden mit `con:limit 10000` (ab 10.000 Geo-Objekten über `con:totalHits` in `envelope`-Teilflächen nach Mindestabstand aufgeteilt) deterministisch die nächstgelegenen Ziele.
- **Detailansicht (Modal) & Vollbild-Lightbox**:
  - Strukturierte Details mit Öffnungszeiten, Barrierefreiheit, Anfahrtslinks und Lizenzen.
  - Klickbare Vollbild-Bildergalerie mit Touch-Wischgesten (Swipe), sanfter Richtungsanimation und Tastaturnavigation für Mehrfachbilder.
- **Mobiles Bedienkonzept (Smartphones)**:
  - Schwebender Ansichtswechsler (`🏛️ Sehenswürdigkeiten (Trefferzahl)` / `🗺️ Karte`) zum einfachen Umschalten zwischen Vollbild-Karte und Trefferliste.
  - Kompaktes Themen-Dropdown neben der Sortierung (kein horizontales Scrollen/Quetschen).
  - Bündiger Seitenkopf ohne Element-Überlappung.
- **Dynamischer QR-Code**: Schnelle Übertragung der aktuellen App-Ansicht auf Smartphones über einen dynamisch erzeugten QR-Code.
- **Performance & Session-Cache**: Sitzungsbasierte Zwischenspeicherung im Browser (`sessionStorage`) für blitzschnelle Ladezeiten und nahtlose Unterseiten-Wechsel.
- **ODTA-konformer JSON-LD-Export**: Rohdaten anzeigen, kopieren oder als `.jsonld`-Datei herunterladen.
- **Schale-4-Komponenten**: Bürgerfreundlicher Methodik-Kasten, Erläuterungstexte und dreistufige Datenquellen-Verlinkung.

---

## Für wen ist diese App?

Diese App richtet sich an Bürgerinnen, Bürger, Gäste und Familien, die Ausflugsziele und Sehenswürdigkeiten in ihrer Region entdecken möchten – sei es für einen Familiennachmittag im Freien oder als Schlechtwetter-Alternative bei Regen. Zudem dient sie Kommunen und Tourismusverbänden zur einfachen, ansprechenden Präsentation ihrer offenen DZT-Kulturdaten.

Es sind keine besonderen Datenkenntnisse nötig – die Bedienung erfolgt intuitiv über Karte, Liste, Katalog und Filter.

---

## Datenformat

Die App lädt schema.org- und ODTA-konforme Daten aus dem **DZT Knowledge Graph**:

- **Typ:** `schema:TouristAttraction`, `schema:Place`, `odta:PointOfInterest`, `schema:Museum`, `schema:Playground`, `schema:OutletStore`, `schema:Brewery`, `schema:Winery` u. a.
- **Attribute:** `name`, `description`, `geo` (GeoCoordinates), `address` (PostalAddress), `image` (ImageObject-Array mit Lizenzen), `isAccessibleForFree`, `openingHoursSpecification`, `amenityFeature`.
- **Datenzugriff:** SPARQL-Endpunkt `https://proxy.opendatagermany.io/api/ts/v1/kg/sparql`, im ODAS-Livebetrieb ausschließlich über den internen Store-Relay (`/dzt?path=...`). Der DZT-API-Key verbleibt sicher im Store.
- **Umfang:** Die Abfrage lädt zunächst 300 Datensätze (`LIMIT 300`). Solange eine Abfrage ihre Grenze voll ausschöpft, zeigt das Cockpit den Knopf „Weitere Ziele laden“; er erhöht die Grenze um 300 und fragt neu ab. Mit Koordinaten setzt sie `con:limit 10000` (bei `totalHits >= 10000` räumliche Teilflächen-Aufteilung nach Mindestabstand, Abbruch sobald die nächstgelegenen Ziele bis zur Grenze sicher vor den verbleibenden Teilflächen liegen) und sortiert nach Entfernung (`ORDER BY`, Ziele ohne oder mit nicht numerischen Koordinaten am Ende). Gemessen am 01.12.2026 für Burladingen: 25 km 717 Treffer im Kreis → stabil dieselben 300 nächstgelegenen (~8,1 s), 50 km 2 Teilflächen (19,8–25,5 s), 100 km 4 von 10 Teilflächen durch Mindestabstand-Abbruch (~44,1 s). Gemessen am 10.12.2026 für Ettlingen: Die Abfragedauer hängt nicht von der Grenze ab (10 km ~4,4 s, 25 km ~10 s, jeweils bei `LIMIT` 300 bis 1.200); ein Nachladen dauert so lange wie der erste Abruf. Solange der Knopf erscheint, sagt der geladene Bestand nichts darüber, wie viele Ziele es im Suchgebiet insgesamt gibt. Im Suchgebiet `gemeinde` fragt die App zuerst den Gemeindeumriss am Ortspunkt ab (Elasticsearch-`point`-Abfrage, 0,2–0,3 s) und lädt dann die Ziele mit `schema:containedInPlace <Gemeinde>` in einer Abfrage ohne Teilflächen. Gemessen am 10.12.2026: Ettlingen 39 Ziele (0,6 s), Karlsruhe 382 (2,4 s), Burladingen 76 (1,2 s), Berlin 153 (1,2 s), Neuenkirchen (Kreis Steinfurt) 6 (0,3 s); zum Vergleich Ettlingen im 10-km-Umkreis 474 Ziele.
- **Lokale Entwicklung:** Automatische Verwendung einer realistischen Fixture (`assets/demo-pois.json`).

---

## Kompatible Datensätze

| Datensatz | Quelle | Lizenz |
| --- | --- | --- |
| DZT Knowledge Graph (POIs, Attraktionen, Outlets, Genuss) | Deutsche Zentrale für Tourismus (DZT) | CC BY / CC BY-SA / CC0 |
| OpenStreetMap-Kacheln | OpenStreetMap contributors | ODbL |

---

## Systemvoraussetzungen

- Docker / Docker Compose
- Make

Die Entwicklung wurde getestet unter Linux und macOS.

### Starten

```bash
make build up
```

Die App ist anschließend lokal unter Port 8090 erreichbar:
http://localhost:8090

### Lokale Entwicklung mit VS Code Live Server

Alternativ kann die App mit VS Code Live Server aus der Projektwurzel gestartet werden. Öffne dann:
`http://127.0.0.1:5500/app/` (oder Port `5501` je nach Einstellung).

Die App erkennt Localhost automatisch und lädt `../odas-config/config.json`. Template-Dateien (`app/app-base.js`) müssen dafür nicht verändert werden.

---

## Konfiguration (Instanz)

Folgende Parameter werden bei der App-Instanzierung im ODAS konfiguriert:

| Parameter | Beschreibung | Kategorie | Erforderlich |
| --- | --- | --- | --- |
| `titel` | Hauptüberschrift der App | allgemein | ja |
| `seitentitel` | Browser-Tab-Titel | allgemein | ja |
| `icon` | App-Icon | allgemein | ja |
| `bannerTitel` | Titel im schwebenden Top-Banner (leer = Titel + Ort) | allgemein | nein |
| `bannerUntertitel` | Untertitel im schwebenden Top-Banner | allgemein | nein |
| `ort` | Gemeindename / Regionsbezeichnung (dient auch zur autom. Koordinaten-Ermittlung). Im Suchgebiet `gemeinde` gilt die Gemeinde, in der der Ort bzw. die Koordinaten liegen; scheitert die Ortssuche, zeigt die App eine Fehlermeldung. Bei gleichnamigen Orten Breiten- und Längengrad eintragen | sonstiges | ja |
| `latitude` | Geografischer Breitengrad (optional, autom. Geocoding via `ort`) | sonstiges | nein |
| `longitude` | Geografischer Längengrad (optional, autom. Geocoding via `ort`) | sonstiges | nein |
| `radiusKm` | Suchradius in km als Textfeld: 1 bis 100, Komma erlaubt (z. B. 7,5); kleinere oder größere Werte werden auf 1 bzw. 100 gesetzt, unlesbare auf 25. Gilt nur beim Suchgebiet `umkreis` | sonstiges | ja |
| `suchgebiet` | `umkreis` (Standard): Ziele im Umkreis `radiusKm` um den Ort. `gemeinde`: nur Ziele der Gemeinde, in der der Ort bzw. die Koordinaten liegen (DZT `schema:containedInPlace`); `radiusKm` wird dann nicht verwendet | sonstiges | ja |
| `standardFilter` | Initial aktiver Themenfilter | sonstiges | ja |
| `apiurls` | DZT-SPARQL-Endpunkt (`dztsparql`). Fehlt der Eintrag, ist er leer oder keine gültige URL, gilt der feste Standard `https://proxy.opendatagermany.io/api/ts/v1/kg/sparql`. Bestandsverhalten: verwendet wird der erste Eintrag namens `dztsparql` oder mit „sparql“ in der URL; davon zählt nur der Pfad nach `/api/`, abgefragt wird immer der DZT-Proxy über den Store-Relay. | datenherkunft | nein |
| `urlDaten` | Verlinkung zur Datensatz-Seite | datenherkunft | ja |
| `beschreibung` | Ausführliche Beschreibung / Methodik | beschreibung | ja |
| `impressum` | Impressum | kontakt-rechtliches | ja |
| `datenschutz` | Datenschutzerklärung | kontakt-rechtliches | ja |
| `kontakt` | Kontakthinweise | kontakt-rechtliches | ja |
| `fusszeile` | Fußzeilen-Text | kontakt-rechtliches | ja |

---

## Beim Aufruf kontaktierte Drittanbieter

Beim Aufruf dieser App werden keine externen Server für Programmbibliotheken kontaktiert; alle Bibliotheken (Bootstrap, Leaflet, MarkerCluster, QRCode) werden lokal aus `app/vendor/` ausgeliefert. Die MIT-Lizenz der QRCode-Bibliothek (qrcode-generator) liegt unter `app/vendor/qrcode/LICENSE`.

**Direkte Browserkontakte:**
- OpenStreetMap-Kartenkacheln: `tile.openstreetmap.org` (einschließlich Kachel-Subdomains).
- Bei unvollständigen Koordinaten und unbekanntem Ort im Offline-Verzeichnis: OSM Nominatim (`nominatim.openstreetmap.org`). Übermittelt wird der vom Betreiber konfigurierte Ortsname; die App fragt kein Geräte-GPS ab.
- POI-Bilder: die jeweiligen Bildanbieter aus den Bild-URLs der geladenen DZT-Daten. Diese Bilder laufen **nicht** über `/dzt`; ihre Hosts sind datenabhängig und nicht abschließend statisch auflistbar.

Bei direkten Abrufen erhalten diese Anbieter insbesondere die **IP-Adresse** und technische HTTP-Header, etwa Browserkennung und gegebenenfalls einen Referrer gemäß Browsereinstellungen. Die App verwendet keine eigenen Analyse- oder Trackingdienste. Für serverseitige Protokollierung und Aufbewahrung gelten die Angaben der jeweiligen Betreiber; die App macht keine pauschale Speicherzusage.

**Store-Relay:** Der Browser lädt DZT-Sachdaten im Livebetrieb über den gleichursprünglichen `/dzt`-Endpunkt. Erst der Store kontaktiert `proxy.opendatagermany.io` serverseitig; der DZT-Schlüssel verbleibt dort. Dieser Relay schützt nicht vor den separat genannten direkten Karten-, Bild- und Geocodingkontakten. Ortsauflösungen und POI-Daten werden im `sessionStorage` der Browsersitzung zwischengespeichert.

**Nur nach Klick:** Externe Informations- und Routenplanerlinks (z. B. `www.google.com`, `www.openstreetmap.org`, `open-data-germany.org`) öffnen in einem neuen Tab. Vokabular-/Namespace-URIs (`schema.org`, `www.ontotext.com`, `www.w3.org`) im Code sind keine Browser-Datenabrufe.

---

## Wichtige Dateien

| Datei | Beschreibung |
| --- | --- |
| `app/app.js` | App-Logik: DZT SPARQL-Abruf, 3-Stufen-Geocoding, Klassifikations-Engine, Leaflet-Karte, Clustering, Cockpit, Filter, Katalog, Lightbox, QR-Code |
| `app/app.css` | Vollbild-Layout, Glassmorphism-Cockpit, Vektor-Pins, Lightbox-Animationen, Mobile Queries |
| `app-package.json` | ODAS-Paketmetadaten und Instanzkonfiguration mit v1-kompatiblen Typen und Categories |
| `assets/gemeinden.json` | Integriertes Offline-Gemeindeverzeichnis für sofortiges Geocoding ohne externen Request |
| `assets/schema.json` | Frictionless Table Schema des normalisierten Datenmodells |
| `assets/odas-app-icon.svg` | Normgerechtes ODAS SVG-App-Icon (512×512, Gradient, Shadow) |
| `odas-config/config.json` | Lokale Test-Konfiguration |
| `tests/test_geocoding.js` | Unit-Tests für 3-Stufen-Geocoding (Config, Offline, Nominatim, Fallback) |
| `tests/test_classification.js` | Unit-Tests für Klassifikation, Tags und Normalisierung |
| `tests/test_svg_pins.js` | Unit-Tests für Vektor-SVG-Pin-Generierung |
| `tests/sparql-query.test.cjs` | Aufbau der DZT-SPARQL-Abfrage (Umkreis-Unterabfrage, Sortierung nach Entfernung, `LIMIT 300`, größere Grenze beim Nachladen) |
| `tests/result-scope.test.cjs` | Ergebnisumfang: geladen, gefiltert, im Katalog angezeigt (höchstens 60); Knopf „Weitere Ziele laden“ |
| `tests/source-config.test.cjs` | Wirksame DZT-Quelle in Abruf und Fehleranzeige; Konsistenz von Paket, lokaler Config und README |
| `tests/text-format.test.cjs` | Darstellung der DZT-Beschreibungen (Fettdruck statt Markdown-Sternchen, Markdown-Links nur mit http(s), HTML escaped) |
| `tests/suchgebiet.test.cjs` | Freier Suchumkreis (Grenzen 1–100 km, Komma, Ersatzwert 25), Suchgebiet `gemeinde`: Gemeindebestimmung, Abfrage über `containedInPlace`, Fehlermeldung ohne Gemeinde, Gemeinde im Sitzungsspeicher, Ladeanzeige, lokaler Demo-Pfad, Cache je Suchgebiet, Texte je Modus |
| `tests/radius-meta.test.cjs` | Umkreisgrenze (kein Ziel jenseits des Radius), Meta-Zeile ohne Ortsname |
| `tests/weather-type.test.cjs` | Wetter-Einstufung (Indoor/Outdoor/unklar) und Abzeichen der ausgelieferten `app/app.js` |
| `tests/menu-motion.browser.cjs` | Browserprüfung der Menütransition (separat, Playwright) |
| `tests/result-scope.browser.cjs` | Browserprüfung des Ergebnisumfangs mit synthetischen 37/61/300 Datensätzen, Desktop und mobil (separat, Playwright) |

---

## Tests

```bash
node --test tests/*.js tests/*.test.cjs
```

Keiner der Offline-Tests stellt eine DZT-Anfrage. Die `.test.cjs`-Dateien, `test_geocoding.js` und `test_inline_js_sinks.js` prüfen die ausgelieferte `app/app.js` bzw. die Paketdateien; `test_classification.js` und `test_svg_pins.js` prüfen dagegen eigene Kopien der Funktionen und belegen deshalb nicht das Verhalten des ausgelieferten Codes.

Menütransition und Ergebnisumfang (synthetische 37/61/300 Datensätze, Desktop 1440×900 und mobil 390×844) lassen sich mit einer vorhandenen Playwright-/Chrome-Installation zusätzlich prüfen (keine zusätzliche App-Abhängigkeit, keine Anfragen an externe Server):

```bash
PLAYWRIGHT_MODULE=/pfad/zur/playwright-installation node --test tests/menu-motion.browser.cjs tests/result-scope.browser.cjs
```

## Autor

© 2026, Ondics GmbH

## Lizenz

Der App-Code steht unter der [MIT-Lizenz](LICENSE), © 2026 Ondics GmbH. Mitgelieferte Bibliotheken unter `app/vendor/` behalten ihre eigenen Lizenzen; Versionen, Herkunft und vollständige Lizenztexte stehen in [`app/vendor/THIRD-PARTY-NOTICES.md`](app/vendor/THIRD-PARTY-NOTICES.md). Daten und Bilder aus den angebundenen Quellen behalten die Rechte der jeweiligen Quelle; die MIT-Lizenz gilt nicht für sie.
