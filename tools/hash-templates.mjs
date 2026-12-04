// Hasht Vorlagen exakt wie das Studio (casora-panel.js: stable + hashStr).
// Eingabe (stdin): [{name, bodies: [json…]}]  Ausgabe: {name: [hash…]}
import fs from "node:fs";
import { grab } from "./panel-grab.mjs";
// stable() and hashStr() come from the panel source itself, so there is no second copy to drift.
const src = fs.readFileSync(new URL("../custom_components/casora/panel/casora-panel.js", import.meta.url), "utf8");
const { stable, hashStr } = new Function(grab(src, /^function stable\(/m) + "\n" + grab(src, /^const hashStr = /m) + "\nreturn { stable, hashStr };")();
let input = "";
process.stdin.on("data", (d) => { input += d; });
process.stdin.on("end", () => {
  const out = {};
  for (const { name, bodies } of JSON.parse(input)) {
    out[name] = [...new Set(bodies.map((b) => hashStr(stable(JSON.parse(b)))))].sort();
  }
  process.stdout.write(JSON.stringify(out));
});
