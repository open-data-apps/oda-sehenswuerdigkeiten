const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const noop = () => {};
const c = vm.createContext({ console, window: { location: { href: "https://fixture.test/app/", pathname: "/app/" }, addEventListener: noop },
  document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] } });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../app/app.js"), "utf8"), c);

// R2-014: Umkreissuche zuerst als Unterabfrage, Typprüfung danach (~12 s → ~4 s am DZT-Endpunkt).
test("mit Koordinaten: Umkreissuche als Unterabfrage vor der Typprüfung", () => {
  const q = c.buildDztSparqlQuery(48.7406, 9.3108, 25);
  const sub = q.indexOf("{ SELECT DISTINCT ?s WHERE {");
  assert.ok(sub > 0 && sub < q.indexOf("con:entities ?s"));
  assert.match(q, /con:limit 10000 ;\s*con:entities \?s \./);
  assert.ok(q.indexOf("con:entities ?s") < q.indexOf("?s a ?targetType"));
  assert.match(q, /FILTER\(\?targetType IN \(schema:TouristAttraction, [^)]*schema:NatureReserve\)\)/);
  assert.doesNotMatch(q, /VALUES \?targetType/);
  // 1.8.10: die nächstgelegenen Treffer zuerst, Grenze bleibt 300.
  // 1.8.11: COALESCE(…, 1e9) – fehlende UND nicht numerische Koordinaten (Ausdrucksfehler) sortieren ans Ende;
  // ein Fehler im ORDER-BY-Ausdruck allein sortiert in SPARQL vor alle Zahlen.
  assert.match(q, /^PREFIX xsd: <http:\/\/www\.w3\.org\/2001\/XMLSchema#>$/m);
  assert.match(q, /GROUP BY \?s\nORDER BY ASC\(COALESCE\(\(xsd:double\(\?lat\) - 48\.7406\) \* \(xsd:double\(\?lat\) - 48\.7406\) \+ \(xsd:double\(\?lng\) - 9\.3108\) \* \(xsd:double\(\?lng\) - 9\.3108\) \* 0\.43\d*, 1e9\)\)\nLIMIT 300$/);
  assert.doesNotMatch(q, /BOUND\(\?lat\)/);
});

// 1.8.21: schema:Castle ist im DZT-Graphen leer; Burgen, Schlösser und Ruinen tragen
// schema:LandmarksOrHistoricalBuildings bzw. odta:CastleOrVilla (SPARQL COUNT 03.11.2026).
test("Burgen und Baudenkmäler: beide Quelltypen in der Typauswahl", () => {
  for (const q of [c.buildDztSparqlQuery(48.7406, 9.3108, 25), c.buildDztSparqlQuery("", "", 25)]) {
    assert.match(q, /^PREFIX odta: <https:\/\/odta\.io\/voc\/>$/m);
    assert.match(q, /schema:LandmarksOrHistoricalBuildings/);
    assert.match(q, /odta:CastleOrVilla/);
  }
});

test("ohne Koordinaten: unveränderte Typauswahl ohne Unterabfrage", () => {
  const q = c.buildDztSparqlQuery("", "", 25);
  assert.doesNotMatch(q, /SELECT DISTINCT \?s WHERE/);
  assert.match(q, /VALUES \?targetType \{[\s\S]*schema:TouristAttraction[\s\S]*schema:NatureReserve[\s\S]*\}\n  \?s a \?targetType \./);
  assert.doesNotMatch(q, /ORDER BY/);
  assert.match(q, /GROUP BY \?s\s+LIMIT 300$/);
});

test("loadDztData teilt ab 10.000 Geo-Objekten, stoppt früh bei entfernteren Boxen und kappt global bei 300", async () => {
  const noopFn = () => {};
  const ctx = vm.createContext({
    console: { ...console, info: noopFn, warn: noopFn },
    URL,
    URLSearchParams,
    sessionStorage: { getItem: () => null, setItem: noopFn },
    window: { location: { href: "https://fixture.test/app/", pathname: "/app/", hostname: "fixture.test" }, addEventListener: noopFn },
    document: { addEventListener: noopFn, querySelector: () => null, querySelectorAll: () => [] },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../app/app.js"), "utf8"), ctx);

  // Kreis 100 km um Burladingen: Wurzel(15000) -> W(12000) -> SW(12000) -> W-SW(5000, minDist>50km) + E-SW(5000, 0km), NW(5000, 0km), E(5000, 0km)
  const hits = [15000, 12000, 12000, 5000, 5000, 5000, 5000];
  let hitIdx = 0;
  let dataQueries = 0;
  const makeRow = (id, lat, lng) => ({
    s: { value: id },
    name: { value: id },
    lat: { value: String(lat) },
    lng: { value: String(lng) },
    types: { value: "https://schema.org/TouristAttraction" },
  });
  ctx.fetch = async (url) => {
    const rawPath = new URL(String(url), "https://fixture.test").searchParams.get("path");
    const q = new URLSearchParams(rawPath.split("?")[1]).get("query");
    if (q.includes("con:totalHits")) {
      return { ok: true, status: 200, json: async () => ({ results: { bindings: [{ swGeoTotal: { value: String(hits[hitIdx++]) } }] } }) };
    }
    dataQueries += 1;
    // Die 3 inneren Boxen (minDist=0) liefern >300 Ziele innerhalb < 2 km; die 4. Box (minDist > 50 km) wird übersprungen.
    const rows = dataQueries === 1
      ? Array.from({ length: 300 }, (_, i) => makeRow(`https://ex.test/p${i}`, 48.2917 + i * 0.00003, 9.1122))
      : [makeRow("https://ex.test/p0", 48.2917, 9.1122), makeRow("https://ex.test/extra", 48.2920, 9.1122)];
    return { ok: true, status: 200, json: async () => ({ results: { bindings: rows } }) };
  };

  const state = { lat: 48.2917, lng: 9.1122, umkreis: 100, dztLimit: 300, config: { apiurls: [{ name: "dztsparql", url: "https://proxy.opendatagermany.io/api/ts/v1/kg/sparql" }] } };
  ctx.isSwActive = () => true;
  const pois = await ctx.loadDztData(state);
  assert.equal(pois.length, 300);
  assert.equal(dataQueries, 3, "4. Box mit minDist > 50 km wurde durch Early-Stop übersprungen");
  assert.ok(pois.some((p) => p["@id"] === "https://ex.test/extra"), "näheres Ziel aus innerer Box wurde global einsortiert");
});

// 1.8.23: „Weitere Ziele laden“ erhöht die Grenze in Schritten von 300.
test("buildDztSparqlQuery übernimmt eine größere Grenze, Standard bleibt 300", () => {
  assert.match(c.buildDztSparqlQuery(48.7406, 9.3108, 25, null, 600), /\nLIMIT 600$/);
  assert.match(c.buildDztSparqlQuery("", "", 25, null, 600), /\nLIMIT 600$/);
  assert.match(c.buildDztSparqlQuery(48.7406, 9.3108, 25), /\nLIMIT 300$/);
});

test("loadDztData lädt bis zur Grenze aus state.dztLimit, Cache getrennt je Grenze", async () => {
  const noopFn = () => {};
  const speicher = new Map();
  const ctx = vm.createContext({
    console: { ...console, info: noopFn, warn: noopFn },
    URL,
    URLSearchParams,
    sessionStorage: { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v) },
    window: { location: { href: "https://fixture.test/app/", pathname: "/app/", hostname: "fixture.test" }, addEventListener: noopFn },
    document: { addEventListener: noopFn, querySelector: () => null, querySelectorAll: () => [] },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../app/app.js"), "utf8"), ctx);
  ctx.isSwActive = () => true;
  // 474 Ziele im Umkreis (wie Ettlingen, 10 km, 10.12.2026); die Antwort respektiert das LIMIT der Abfrage.
  ctx.fetch = async (url) => {
    const rawPath = new URL(String(url), "https://fixture.test").searchParams.get("path");
    const q = new URLSearchParams(rawPath.split("?")[1]).get("query");
    if (q.includes("con:totalHits")) {
      return { ok: true, status: 200, json: async () => ({ results: { bindings: [{ swGeoTotal: { value: "1891" } }] } }) };
    }
    const limit = Number(q.match(/LIMIT (\d+)$/)[1]);
    const rows = Array.from({ length: Math.min(limit, 474) }, (_, i) => ({
      s: { value: `https://ex.test/p${i}` }, name: { value: `p${i}` },
      lat: { value: String(48.9407 + i * 0.0001) }, lng: { value: "8.4077" },
      types: { value: "https://schema.org/TouristAttraction" },
    }));
    return { ok: true, status: 200, json: async () => ({ results: { bindings: rows } }) };
  };
  const state = { lat: 48.9407, lng: 8.4077, umkreis: 10, dztLimit: 300, config: {} };
  assert.equal((await ctx.loadDztData(state)).length, 300);
  state.dztLimit = 600;
  assert.equal((await ctx.loadDztData(state)).length, 474, "größere Grenze liest nicht den 300er-Cache");
  state.dztLimit = 300;
  assert.equal((await ctx.loadDztData(state)).length, 300);
});
