const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

// 1.9.0: freier Suchumkreis und Suchgebiet „gemeinde“ (Design 2026-12-10, Entscheidungen 1A/2A/3A).
const root = path.join(__dirname, "..");
const noop = () => {};
const c = vm.createContext({ console, window: { location: { href: "https://fixture.test/app/", pathname: "/app/" }, addEventListener: noop },
  document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] } });
vm.runInContext(fs.readFileSync(path.join(root, "app/app.js"), "utf8"), c);
const pkg = JSON.parse(fs.readFileSync(path.join(root, "app-package.json"), "utf8"));

test("parseSwRadius: freie Eingabe, Grenzen 1–100, Ersatzwert 25", () => {
  const faelle = [["10", 10], ["7,5", 7.5], ["7.5", 7.5], [" 10 km ", 10], ["7,5 km", 7.5],
    ["0", 1], ["-3", 1], ["250", 100], ["1e3", 100], ["abc", 25], ["", 25], [undefined, 25], [null, 25]];
  for (const [ein, aus] of faelle) assert.equal(c.parseSwRadius(ein), aus, JSON.stringify(ein));
});

test("formatSwKm: Dezimalkomma", () => {
  assert.equal(c.formatSwKm(7.5), "7,5");
  assert.equal(c.formatSwKm(10), "10");
});

test("Paket: radiusKm ist Textfeld mit Standard 25", () => {
  const f = pkg["instanz-config"].radiusKm;
  assert.deepEqual(f.format, { typ: "string", laenge: 6 });
  assert.equal(f.default, "25");
  assert.equal(f.erforderlich, "ja");
  assert.match(f.hilfe, /1 bis 100/);
});

// --- Suchgebiet „gemeinde“ (2A/3A) ---
const G = "https://germany.travel/gemeindeumriss/";
const ETTLINGEN = G + "DEBKGDL20000DWPN";
const binding = (id, name) => ({ g: { value: id }, name: { value: name } });

// Eigener Kontext mit Netz- und Speicher-Fakes; fetch antwortet je Abfrageart.
function netzKontext(antwort) {
  const speicher = new Map();
  const abfragen = [];
  const ctx = vm.createContext({ console: { ...console, info: noop, warn: noop, error: noop }, URL, URLSearchParams, setTimeout: noop,
    sessionStorage: { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v) },
    window: { location: { href: "https://fixture.test/app/", pathname: "/app/", hostname: "fixture.test" }, addEventListener: noop },
    document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
      body: { appendChild: noop, classList: { add: noop, remove: noop, toggle: noop, contains: () => false } } } });
  vm.runInContext(fs.readFileSync(path.join(root, "app/app.js"), "utf8"), ctx);
  ctx.fetch = async (url) => {
    const rawPath = new URL(String(url), "https://fixture.test").searchParams.get("path");
    const q = new URLSearchParams(rawPath.split("?")[1]).get("query");
    abfragen.push(q);
    return { ok: true, status: 200, json: async () => ({ results: { bindings: antwort(q) } }) };
  };
  return { ctx, abfragen, speicher };
}
const zeilen = (n, praefix) => Array.from({ length: n }, (_, i) => ({
  s: { value: `https://ex.test/${praefix}${i}` }, name: { value: `${praefix}${i}` },
  lat: { value: String(48.9407 + i * 0.0001) }, lng: { value: "8.4077" }, types: { value: "https://schema.org/TouristAttraction" } }));

test("parseSwSuchgebiet: nur 'gemeinde' schaltet um", () => {
  for (const w of ["gemeinde", " Gemeinde "]) assert.equal(c.parseSwSuchgebiet(w), "gemeinde");
  for (const w of [undefined, null, "", "umkreis", "j", "gemeinden"]) assert.equal(c.parseSwSuchgebiet(w), "umkreis");
});

test("buildSwGemeindeQuery: Punktabfrage auf Gemeindeumrisse", () => {
  const q = c.buildSwGemeindeQuery(48.9407, 8.4077);
  assert.match(q, /\\"type\\":\\"point\\",\\"coordinates\\":\[8\.4077,48\.9407\]/);
  assert.match(q, /con:entities \?g/);
  assert.match(q, /\?g a schema:City/);
  assert.match(q, /STRSTARTS\(STR\(\?g\), "https:\/\/germany\.travel\/gemeindeumriss\/"\)/);
});

test("pickSwGemeinde: Name vor Kennung, ungültige IRIs verworfen", () => {
  assert.equal(c.pickSwGemeinde([], "Ettlingen"), null);
  assert.equal(c.pickSwGemeinde([binding(G + "X> . ?s ?p ?o", "Ettlingen"), binding("https://example.org/x", "Ettlingen")], "Ettlingen"), null);
  assert.deepEqual({ ...c.pickSwGemeinde([binding(G + "B", "Karlsruhe"), binding(G + "A", "Ettlingen")], "ettlingen") }, { id: G + "A", name: "Ettlingen" });
  assert.deepEqual({ ...c.pickSwGemeinde([binding(G + "B", "Malsch"), binding(G + "A", "Karlsbad")], "Ettlingen") }, { id: G + "A", name: "Karlsbad" });
});

test("Gemeinde-Abfrage: containedInPlace statt Umkreis, Sortierung und LIMIT bleiben", () => {
  const q = c.buildDztSparqlQuery(48.9407, 8.4077, 25, null, 600, ETTLINGEN);
  assert.match(q, /\?s schema:containedInPlace <https:\/\/germany\.travel\/gemeindeumriss\/DEBKGDL20000DWPN> \.\n  \?s a \?targetType \./);
  assert.match(q, /FILTER\(\?targetType IN \(schema:TouristAttraction, [^)]*schema:NatureReserve\)\)/);
  assert.doesNotMatch(q, /dzt-geo-shapes/);
  assert.match(q, /GROUP BY \?s\nORDER BY ASC\(COALESCE\(\(xsd:double\(\?lat\) - 48\.9407\)/);
  assert.match(q, /\nLIMIT 600$/);
  assert.equal(c.buildDztSparqlQuery(48.9407, 8.4077, 25), c.buildDztSparqlQuery(48.9407, 8.4077, 25, null, 300, null), "Umkreis unverändert");
});

test("resolveSwGemeinde: Treffer liefert Kennung und DZT-Namen", async () => {
  const { ctx, abfragen } = netzKontext(() => [binding(ETTLINGEN, "Ettlingen")]);
  const gem = await ctx.resolveSwGemeinde({ ort: "Ettlingen", lat: 48.9407, lng: 8.4077, config: {} });
  assert.deepEqual({ ...gem }, { id: ETTLINGEN, name: "Ettlingen" });
  assert.equal(abfragen.length, 1);
  assert.match(abfragen[0], /\\"type\\":\\"point\\"/);
});

test("resolveSwGemeinde: kein Treffer ergibt die Fehlermeldung", async () => {
  const { ctx } = netzKontext(() => []);
  await assert.rejects(ctx.resolveSwGemeinde({ ort: "Ettlingen", lat: 54.5, lng: 6.0, config: {} }),
    { message: "Zum Ort „Ettlingen“ wurde keine Gemeinde gefunden. Bitte Ort oder Koordinaten in der Konfiguration prüfen." });
});

test("app() im Gemeinde-Modus ohne Gemeinde: Fehlermeldung, keine Ziele geladen", async () => {
  const { ctx } = netzKontext(() => []);
  let geladen = false, fehler = null;
  Object.assign(ctx, { resolveCoordinates: async () => ({ lat: 54.5, lng: 6.0, source: "test" }),
    registerSwActionHandler: noop, renderInitialLayout: noop, ensureLeafletAndClusterLoaded: async () => {}, hideLoadingOverlay: noop,
    ensureGlobalOffcanvasSetup: noop, loadDztData: async () => { geladen = true; return []; }, renderErrorMessage: (s, m) => { fehler = m; } });
  const el = { isConnected: true, innerHTML: "", querySelector: () => null, addEventListener: noop, removeEventListener: noop };
  await ctx.app({ ort: "Ettlingen", suchgebiet: "gemeinde", radiusKm: "10" }, el);
  assert.equal(geladen, false, "kein Rückfall auf den Umkreis");
  assert.equal(fehler, "Zum Ort „Ettlingen“ wurde keine Gemeinde gefunden. Bitte Ort oder Koordinaten in der Konfiguration prüfen.");
});

test("loadDztData im Gemeinde-Modus: keine totalHits-Abfrage, Cache getrennt vom Umkreis", async () => {
  const { ctx, abfragen } = netzKontext((q) => {
    if (q.includes("con:totalHits")) return [{ swGeoTotal: { value: "1891" } }];
    return q.includes("containedInPlace") ? zeilen(39, "gem") : zeilen(300, "umk");
  });
  ctx.isSwActive = () => true;
  const state = { ort: "Ettlingen", lat: 48.9407, lng: 8.4077, umkreis: 10, dztLimit: 300, config: {}, suchgebiet: "umkreis", gemeinde: null };
  assert.equal((await ctx.loadDztData(state)).length, 300);
  const vorher = abfragen.length;
  Object.assign(state, { suchgebiet: "gemeinde", gemeinde: { id: ETTLINGEN, name: "Ettlingen" } });
  const pois = await ctx.loadDztData(state);
  assert.equal(pois.length, 39, "nicht der Umkreis-Cache");
  const neu = abfragen.slice(vorher);
  assert.equal(neu.length, 1);
  assert.ok(neu.every((q) => !q.includes("con:totalHits")));
  assert.match(neu[0], /containedInPlace <https:\/\/germany\.travel\/gemeindeumriss\/DEBKGDL20000DWPN>/);
});

test("setSwPois im Gemeinde-Modus: kein Entfernungsfilter", () => {
  const roh = { "@id": "fern", "schema:name": "Fern", "schema:geo": { "schema:latitude": 48.9857, "schema:longitude": 8.4077 } };
  const state = { lat: 48.9407, lng: 8.4077, umkreis: 1, dztLimit: 300, suchgebiet: "gemeinde", gemeinde: { id: ETTLINGEN, name: "Ettlingen" } };
  c.setSwPois(state, [roh]);
  assert.equal(state.allPois.length, 1);
  const umk = { ...state, suchgebiet: "umkreis", gemeinde: null };
  c.setSwPois(umk, [roh]);
  assert.equal(umk.allPois.length, 0, "Umkreis-Modus filtert weiter nach Entfernung");
});

test("Texte je Modus", () => {
  const { ctx: c } = netzKontext(() => []);
  const fakeRoot = () => ({ innerHTML: "", querySelector: () => null, querySelectorAll: () => [] });
  const basis = { uid: "sw_t", config: {}, ort: "Ettlingen", umkreis: 7.5, allPois: [], filteredPois: [], page: 0, pageSize: 10, filters: {} };
  const gem = { ...basis, root: fakeRoot(), suchgebiet: "gemeinde", gemeinde: { id: ETTLINGEN, name: "Ettlingen" } };
  c.renderInitialLayout(gem);
  const m = gem.root.innerHTML;
  assert.match(m, /<p class="sw-cockpit-subtitle">Gemeinde Ettlingen<\/p>/);
  assert.match(m, /Geladene Ausflugsziele in der Gemeinde Ettlingen/);
  assert.match(m, /die 300 nächstgelegenen Ziele in der Gemeinde Ettlingen/);
  assert.match(m, /aller Sehenswürdigkeiten in der Gemeinde Ettlingen\./);
  assert.doesNotMatch(m, /km Umkreis|im Umkreis|im eingestellten Umkreis/);
  assert.equal(c.swGebietLabel(gem), "Gemeinde Ettlingen");
  const umk = { ...basis, root: fakeRoot() };
  c.renderInitialLayout(umk);
  assert.match(umk.root.innerHTML, /<p class="sw-cockpit-subtitle">Ettlingen &bull; 7,5 km Umkreis<\/p>/);
  assert.equal(c.swGebietLabel(umk), "7,5 km Umkreis");
});

test("Paket und lokale Config: suchgebiet deklariert und gespiegelt", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "odas-config/config.json"), "utf8"));
  const f = pkg["instanz-config"].suchgebiet;
  assert.deepEqual(f.format, { typ: "dropdown", optionen: ["umkreis", "gemeinde"] });
  assert.equal(f.default, "umkreis");
  assert.equal(f.category, "sonstiges");
  assert.equal(f.erforderlich, "ja");
  assert.equal(cfg.suchgebiet, "umkreis");
});

// Abschlussprüfung, Befund 1: gescheiterte Ortssuche liefert Burladinger Ersatzkoordinaten.
test("app() im Gemeinde-Modus mit Ersatzkoordinaten: Fehlermeldung statt Gemeinde Burladingen", async () => {
  const { ctx, abfragen } = netzKontext(() => [binding(G + "BURLADINGEN", "Burladingen")]);
  let geladen = false, fehler = null;
  Object.assign(ctx, { resolveCoordinates: async () => ({ lat: 48.2917, lng: 9.1122, source: "fallback" }),
    registerSwActionHandler: noop, renderInitialLayout: noop, ensureLeafletAndClusterLoaded: async () => {}, hideLoadingOverlay: noop,
    ensureGlobalOffcanvasSetup: noop, loadDztData: async () => { geladen = true; return []; }, renderErrorMessage: (s, m) => { fehler = m; } });
  const el = { isConnected: true, innerHTML: "", querySelector: () => null, addEventListener: noop, removeEventListener: noop };
  await ctx.app({ ort: "Etlingen", suchgebiet: "gemeinde", radiusKm: "10" }, el);
  assert.equal(abfragen.length, 0, "keine Gemeinde-Abfrage mit Ersatzkoordinaten");
  assert.equal(geladen, false);
  assert.equal(fehler, "Zum Ort „Etlingen“ wurde keine Gemeinde gefunden. Bitte Ort oder Koordinaten in der Konfiguration prüfen.");
});

// Abschlussprüfung, Befund 2: gleichnamige Orte nur über Koordinaten eindeutig.
test("Hilfetexte: bei gleichnamigen Orten Koordinaten eintragen", () => {
  for (const feld of ["ort", "suchgebiet"]) {
    assert.match(pkg["instanz-config"][feld].hilfe, /Bei gleichnamigen Orten Breiten- und Längengrad eintragen\./, feld);
  }
});

// --- 1.9.1: zurückgestellte Kleinpunkte der Abschlussprüfung 1.9.0 ---
const KEINE = (ort) => `Zum Ort „${ort}“ wurde keine Gemeinde gefunden. Bitte Ort oder Koordinaten in der Konfiguration prüfen.`;
const ETT = { ort: "Ettlingen", lat: 48.9407, lng: 8.4077, config: {} };

test("resolveSwGemeinde lokal ohne Relay: Demo-Pfad nutzt den Ortsnamen, nichts gespeichert", async () => {
  const { ctx, speicher } = netzKontext(() => []);
  ctx.window.location.hostname = "localhost";
  ctx.fetch = async () => ({ ok: false, status: 404 });
  ctx.getLocalDemoPoisFallback = async () => [{ "@id": "demo" }];
  const state = { ...ETT, suchgebiet: "gemeinde" };
  state.gemeinde = await ctx.resolveSwGemeinde(state);
  assert.deepEqual({ ...state.gemeinde }, { id: null, name: "Ettlingen" });
  assert.equal(ctx.swGebietLabel(state), "Gemeinde Ettlingen");
  assert.equal(speicher.size, 0);
});

test("resolveSwGemeinde: nur ungültige IRIs ergeben die Fehlermeldung", async () => {
  const { ctx } = netzKontext(() => [binding(G + "X> . ?s ?p ?o", "Ettlingen"), binding("https://example.org/x", "Ettlingen")]);
  await assert.rejects(ctx.resolveSwGemeinde({ ...ETT }), { message: KEINE("Ettlingen") });
});

test("renderDrawerList: Leertext je Suchgebiet", () => {
  const liste = { innerHTML: "" };
  const root = { querySelector: (sel) => (sel === "#sw_t-drawer-list" ? liste : null) };
  const basis = { uid: "sw_t", root, filteredPois: [], allPois: [], poisLoaded: true, page: 0, pageSize: 10 };
  c.renderDrawerList({ ...basis, suchgebiet: "gemeinde" });
  assert.match(liste.innerHTML, /für diese Gemeinde keine Datensätze geliefert/);
  c.renderDrawerList({ ...basis, suchgebiet: "umkreis" });
  assert.match(liste.innerHTML, /für diesen Umkreis keine Datensätze geliefert/);
});

test("resolveSwGemeinde: Ergebnis im Sitzungsspeicher, getrennt nach Ort, Koordinate und Quelle", async () => {
  const { ctx, abfragen, speicher } = netzKontext(() => [binding(ETTLINGEN, "Ettlingen")]);
  const erst = await ctx.resolveSwGemeinde({ ...ETT });
  assert.equal(speicher.size, 1);
  const zweit = await ctx.resolveSwGemeinde({ ...ETT });
  assert.equal(abfragen.length, 1, "zweiter Aufruf aus dem Speicher");
  assert.deepEqual({ ...zweit }, { ...erst });
  await ctx.resolveSwGemeinde({ ...ETT, lat: 48.95 });
  await ctx.resolveSwGemeinde({ ...ETT, ort: "Karlsruhe" });
  await ctx.resolveSwGemeinde({ ...ETT, config: { apiurls: [{ name: "dztsparql", url: "https://proxy.opendatagermany.io/api/ts/v2/kg/sparql" }] } });
  assert.equal(abfragen.length, 4, "andere Koordinate, anderer Ort, andere Quelle fragen neu");
});

test("resolveSwGemeinde: ungültiger Speichereintrag wird ignoriert, Fehler nicht gespeichert", async () => {
  const { ctx, abfragen, speicher } = netzKontext(() => [binding(ETTLINGEN, "Ettlingen")]);
  await ctx.resolveSwGemeinde({ ...ETT });
  assert.equal(speicher.size, 1);
  const [schluessel] = [...speicher.keys()];
  const kaputt = [JSON.stringify({ id: G + "X> . ?s ?p ?o", name: "Ettlingen" }), JSON.stringify({ id: "https://example.org/x", name: "E" }),
    JSON.stringify({ id: ETTLINGEN, name: "" }), "kein json"];
  for (const eintrag of kaputt) {
    speicher.set(schluessel, eintrag);
    assert.deepEqual({ ...(await ctx.resolveSwGemeinde({ ...ETT })) }, { id: ETTLINGEN, name: "Ettlingen" }, eintrag);
  }
  assert.equal(abfragen.length, 1 + kaputt.length);
  const leer = netzKontext(() => []);
  await assert.rejects(leer.ctx.resolveSwGemeinde({ ...ETT }), { message: KEINE("Ettlingen") });
  assert.equal(leer.speicher.size, 0, "Fehler werden nicht gespeichert");
});

// app() bis zum ersten Schritt nach der Gemeindesuche; stopp() beendet den Lauf über den Fehlerzweig.
async function appBisGemeinde(configdata) {
  const { ctx } = netzKontext(() => []);
  const el = { isConnected: true, innerHTML: "", querySelector: () => null, addEventListener: noop, removeEventListener: noop };
  const stand = {};
  const stopp = (name) => () => { stand[name] = el.innerHTML; throw new Error("stopp"); };
  Object.assign(ctx, { resolveCoordinates: async () => ({ lat: 48.9407, lng: 8.4077, source: "config" }),
    resolveSwGemeinde: async () => stopp("gemeinde")(), registerSwActionHandler: stopp("layout"),
    hideLoadingOverlay: noop, ensureGlobalOffcanvasSetup: noop, renderErrorMessage: noop });
  await ctx.app(configdata, el);
  return stand;
}

test("app() im Gemeinde-Modus: Ladeanzeige, solange die Gemeinde ermittelt wird", async () => {
  const { gemeinde } = await appBisGemeinde({ ort: "Ettlingen<b>", suchgebiet: "gemeinde" });
  assert.match(gemeinde, /role="status"/);
  assert.match(gemeinde, /Gemeinde zu „Ettlingen&lt;b&gt;“ wird ermittelt…/);
  const { layout } = await appBisGemeinde({ ort: "Ettlingen", suchgebiet: "umkreis" });
  assert.equal(layout, "", "Umkreis-Modus unverändert");
});
