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
