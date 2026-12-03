// Hasht Vorlagen exakt wie das Studio (casora-panel.js: stable + hashStr).
// Eingabe (stdin): [{name, bodies: [json…]}]  Ausgabe: {name: [hash…]}
import fs from "node:fs";
// stable() and hashStr() come from the panel source itself, so there is no second copy to drift.
const src = fs.readFileSync(new URL("../custom_components/casora/panel/casora-panel.js", import.meta.url), "utf8");
// Cuts a top-level definition out of the panel source: from its first line to the closing brace at column 0.
const grab = (re) => {
  const start = src.search(re);
  if (start < 0) throw new Error("casora-panel.js: not found: " + re);
  const brace = src.indexOf("\n}", start), semi = src.indexOf("\n};", start);
  return src.slice(start, semi >= 0 && semi <= brace ? semi + 3 : brace + 2);
};
const { stable, hashStr } = new Function(grab(/^function stable\(/m) + "\n" + grab(/^const hashStr = /m) + "\nreturn { stable, hashStr };")();
let input = "";
process.stdin.on("data", (d) => { input += d; });
process.stdin.on("end", () => {
  const out = {};
  for (const { name, bodies } of JSON.parse(input)) {
    out[name] = [...new Set(bodies.map((b) => hashStr(stable(JSON.parse(b)))))].sort();
  }
  process.stdout.write(JSON.stringify(out));
});
