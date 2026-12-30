#!/usr/bin/env node
// Gestaffeltes Gate: welche Tests berühren die geänderten Dateien? (dev/qa/gate.sh --umfang patch,
// --nachholen). Ohne Home Assistant, nur aus Git und den Testquellen.
//
//   node dev/qa/auswahl.mjs --basis <commit> [--eng] [--out auswahl.json] [--nur-tabelle]
//
// --eng (release gate, owner 30.12.2026: a patch gate took 140 min because it ran nearly every test): the tests tagged
// for the changed parts, the AUTO_MAX most specific tests that name them, and a fixed set per surface. What it leaves
// out is only covered by the full gate (gate.sh --voll). Without --eng: every test that names something changed.
//
// Geändert = git diff <basis>..HEAD plus nicht committete Änderungen. Je Datei, in dieser Reihenfolge:
//   1. Doku, Changelog, Bilder, Unit-Tests, Release-Werkzeuge → nur Grundprüfungen (statisch + Unit)
//   2. ein Test selbst (dev/qa/regress/rNN…, dev/e2e/tNN…) → genau dieser Test
//   3. Kopfzeile „// @deckt: <muster> …“ in einem Test (Glob, z. B. custom_components/casora/scripts/local/12-tanken.js
//      oder **/casora-panel-updates.js) → dieser Test
//   4. automatisch aus Inhalten:
//      - Vorlagen (button_card_templates.json): geänderte Vorlagen samt allen, die von ihnen erben →
//        Tests, deren Quelle den Vorlagennamen nennt
//      - Dashboard-Skripte (scripts/…): nach Teilen (auswahl-teile.mjs) – die Definitionen, in denen die geänderten
//        Zeilen liegen, und die Namen, über die Tests sie erreichen (Global/Element drumherum, Alias, eindeutige
//        Aufrufer); dazu die Vorlagen, die sie aufrufen (außer Knoten) → Tests, die einen davon nennen. Nicht
//        einzuordnen: wie früher alle Elemente/Globale der Datei
//      - Dashboard-Phrasen: Tests, die einen geänderten Text nennen oder in der Sprache laufen
//      - Studio (panel/…): Tests, die das Studio öffnen (studio(…), /casora-studio, __panel)
//   5. nichts gefunden → der Zustand (bzw. die Zustände) der Datei komplett (wie früher --gezielt)
// Gate-Infrastruktur (lib.mjs, harness.mjs, pool.mjs, Mock …) → alle Zustände komplett.
// Überlauf-Stichworte im Diff einer Oberflächen-Datei → zusätzlich stress (voller Klick-Durchlauf).
//
// Ausgabe: Tabelle Datei → Tests (Grund), am Ende je Zustand die Auswahl. --out schreibt JSON:
//   { basis, files: [{ file, tests, states, grund }], states: { arbeit: { komplett, e2e, regress, crawler, teile }, … } }
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { units as jsUnits, hunks, placed, reach, labels, named, findable, tags } from './auswahl-teile.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const BASIS = opt('basis', '');
const ENG = argv.includes('--eng');
const HEAD = opt('head', 'HEAD');   // zum Ausprobieren gegen alte Stände; nur bei HEAD zählt der Arbeitsstand mit
if (!BASIS) { console.error('Aufruf: auswahl.mjs --basis <commit> [--out datei.json]'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', maxBuffer: 256 << 20 });
const STATES = ['arbeit', 'stress', 'frisch'];
for (const r of [BASIS, HEAD]) {
  try { git('rev-parse', '--verify', '-q', r + '^{commit}'); } catch (e) { console.error(`auswahl: unbekannter Commit ${r}`); process.exit(2); }
}

// ── Tests einlesen ────────────────────────────────────────────────────────────────────────
const tests = [];
const head = (src, n = 12) => src.split('\n').slice(0, n).join('\n');
for (const f of fs.readdirSync(path.join(REPO, 'dev/qa/regress')).filter((x) => /\.mjs$/.test(x) && x !== 'lib.mjs').sort()) {
  const src = fs.readFileSync(path.join(REPO, 'dev/qa/regress', f), 'utf8');
  const z = (head(src, 5).match(/^\/\/ @zustand: *([a-z]*)/m) || [])[1] || 'frisch';
  tests.push({ id: f.replace(/\.mjs$/, ''), file: 'dev/qa/regress/' + f, kind: 'regress', state: z, src });
}
const alle = fs.readFileSync(path.join(REPO, 'dev/e2e/alle.sh'), 'utf8');
for (const t of (((alle.match(/for t in ([^;]*)/) || [])[1]) || '').trim().split(/\s+/).filter(Boolean)) {
  const f = path.join(REPO, 'dev/e2e', t + '.mjs');
  if (fs.existsSync(f)) tests.push({ id: t, file: 'dev/e2e/' + t + '.mjs', kind: 'e2e', state: 'arbeit', src: fs.readFileSync(f, 'utf8') });
}
// "path#a,b" narrows a tag to named parts of a big file (globals, elements, marker regions, functions, object keys; see
// auswahl-teile.mjs): the test is picked when a change reaches one of them, or the file's change cannot be placed.
for (const t of tests) t.deckt = tags(t.src);
const word = (s) => new RegExp('(?<![\\w-])' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])');
const mention = (t, names) => names.find((n) => word(n).test(t.src));

// ── Vorlagen ─────────────────────────────────────────────────────────────────────────────
const TPL = 'dashboards/casora/button_card_templates.json';
const readJson = (rev, f) => { try { return JSON.parse(rev ? git('show', rev + ':' + f) : fs.readFileSync(path.join(REPO, f), 'utf8')); } catch (e) { return {}; } };
const tplNow = readJson(HEAD === 'HEAD' ? null : HEAD, TPL);
const parents = (t) => [].concat((tplNow[t] || {}).template || []);
// Alle Vorlagen, die (auch über Zwischenstufen) von einer aus <set> erben.
const heirs = (set) => {
  const out = new Set(set);
  for (let grew = true; grew;) { grew = false; for (const k of Object.keys(tplNow)) if (!out.has(k) && parents(k).some((p) => out.has(p))) { out.add(k); grew = true; } }
  return [...out];
};

// ── Geänderte Dateien ─────────────────────────────────────────────────────────────────────
const files = [...new Set([...git('diff', '--name-only', BASIS, HEAD).split('\n'), ...(HEAD === 'HEAD' ? git('diff', '--name-only', 'HEAD').split('\n') : [])].filter(Boolean))].sort();
const diffOf = (f) => { try { return HEAD === 'HEAD' ? git('diff', BASIS, '--', f) : git('diff', BASIS, HEAD, '--', f); } catch (e) { return ''; } };
const changedLines = (f) => diffOf(f).split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l));
// What really changed in each changed line: a "-" line and the "+" line after it lose their common start and end
// (a template is one long JSON line; a word somewhere else in it is no change).
function changedBits(f) {
  const out = [];
  for (const h of diffOf(f).split(/^@@.*$/m).slice(1)) {
    const minus = [], plus = [];
    for (const l of h.split('\n')) { if (/^-(?!--)/.test(l)) minus.push(l.slice(1)); else if (/^\+(?!\+\+)/.test(l)) plus.push(l.slice(1)); }
    const n = Math.max(minus.length, plus.length);
    for (let i = 0; i < n; i++) {
      const a = minus[i] ?? '', b = plus[i] ?? '';
      let x = 0; while (x < a.length && x < b.length && a[x] === b[x]) x++;
      let y = 0; while (y < a.length - x && y < b.length - x && a[a.length - 1 - y] === b[b.length - 1 - y]) y++;
      // keep a little context around the change so a keyword cut in half still matches
      out.push(a.slice(Math.max(0, x - 12), a.length - y + 12), b.slice(Math.max(0, x - 12), b.length - y + 12));
    }
  }
  return out;
}
const STRESS_RE = /overflow|ellipsis|nowrap|scroll|flex-wrap|line-clamp|max-width|min-width|white-space|grid-template|Überlauf|lange Namen/i;
const UI_FILE = /^(custom_components\/casora\/(scripts|panel)\/|dashboards\/)/;

// Zustände, wenn nichts Genaueres gefunden wird (wie das frühere --gezielt).
function fallback(f) {
  if (/^custom_components\/casora\/panel\/casora-panel-(umzug|import|assist|welcome)\.js$/.test(f)) return [['frisch', 'arbeit'], 'Umzug/Import/Assistent'];
  if (/^custom_components\/casora\/(.*\.py|ki\/)|^tools\/build-(panel-)?i18n\.py$/.test(f)) return [['frisch', 'arbeit'], 'Python/Setup'];
  if (/^custom_components\/casora\/(theme_.*\.yaml|assets\/|translations\/)/.test(f)) return [['arbeit'], 'Theme/Bilder/Texte'];
  if (/^(custom_components\/casora\/(panel|scripts)\/|dashboards\/|custom_components\/casora\/.*\.yaml$)/.test(f)) return [['arbeit'], 'Dashboard/Panel'];
  if (/^dev\/stress\//.test(f)) return [['stress'], 'Stresshaus'];
  return [STATES, 'unbekannt – sicherheitshalber alles'];
}

// Elemente/Globale je Skript, und wie viele Skripte jeden setzen.
const defsOf = (f) => { const src = fs.readFileSync(path.join(REPO, f), 'utf8');
  return [...new Set([...src.matchAll(/customElements\.define\(\s*['"]([a-z0-9-]+)['"]/g)].map((m) => m[1])
    .concat([...src.matchAll(/window\.(_{1,2}casora[A-Za-z0-9_]+)\s*=(?!=)/g)].map((m) => m[1])))]; };
const DEFCOUNT = new Map();
for (const d of ['custom_components/casora/scripts', 'custom_components/casora/scripts/local']) {
  for (const x of fs.readdirSync(path.join(REPO, d)).filter((y) => y.endsWith('.js'))) for (const g of defsOf(d + '/' + x)) DEFCOUNT.set(g, (DEFCOUNT.get(g) || 0) + 1);
}
// Parts of a changed script the diff touches, and the names outside the file that reach them (null: not placeable →
// the whole file counts, as before).
const fileAt = (f) => { try { return HEAD === 'HEAD' ? fs.readFileSync(path.join(REPO, f), 'utf8') : git('show', HEAD + ':' + f); } catch (e) { return null; } };
const existedAt = (f) => { try { git('cat-file', '-e', BASIS + ':' + f); return true; } catch (e) { return false; } };
function partsOf(f) {
  const src = fileAt(f);
  if (src == null || !existedAt(f)) return null;
  let diff = '';
  try { diff = HEAD === 'HEAD' ? git('diff', '-U0', BASIS, '--', f) : git('diff', '-U0', BASIS, HEAD, '--', f); } catch (e) { return null; }
  const all = jsUnits(src);
  const ranges = hunks(diff);
  const p = placed(src, ranges, all);
  if (p.unplaced.length) return null;
  if (!p.parts.length) return { names: new Set(), weak: new Set(), parts: [], own: new Set() };
  const names = reach(src, p.parts, all);
  if (!names) return null;
  return { names, weak: names.weak || new Set(), parts: p.parts,
    own: new Set(labels(src, all).filter((u) => ranges.some((r) => u.start <= r.end && r.start <= u.end)).map((u) => u.name)) };
}
// Phrase tables: changed keys/values, the languages they belong to.
const PHRASES = /^custom_components\/casora\/translations\/dashboard\/phrases\/([a-z]{2})\.json$/;
function phraseChanges(f) {
  const flat = (o, pre = '', out = new Map()) => { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, pre + k + '\u0000', out); else out.set(pre + k, JSON.stringify(v)); } return out; };
  const a = flat(readJson(BASIS, f)), b = flat(readJson(HEAD === 'HEAD' ? null : HEAD, f));
  const keys = new Set();
  for (const k of new Set([...a.keys(), ...b.keys()])) if (a.get(k) !== b.get(k)) {
    keys.add(k.split('\u0000').pop());
    for (const v of [a.get(k), b.get(k)]) { try { const x = JSON.parse(v ?? 'null'); if (typeof x === 'string') keys.add(x); } catch (e) { /* not a string */ } }
  }
  return [...keys].filter((x) => x.length >= 4);
}
// A small set that always runs in a patch gate: one quick test per main surface.
// A name used by more templates than this is a hub: its template heirs are not expanded in the patch selection.
const HUB = 12;
// … or whose templates have more heirs than this (a base template such as casora_badge_base).
const HUB_HEIRS = 25;
// A weakly reached name that more tests than this name is dropped (the popup frame, the device finder …).
const HUB_TESTS = 25;
const WEAK_MAX = 6;
const SMOKE = ['r12_licht_popup_nie_leer', 'r44_handy_raum_wie_desktop', 'r63_handy_licht_ohne_unterreihe'];
// --eng: the main ways through each surface, always run when a file of that surface changed (whole set ~6 min).
const CORE_SET = {
  dashboard: [...SMOKE, 't03_neues_dashboard', 't04_handy', 'r07_zuhause_home', 'r9761_calm_first_load', 'r9751_scene_player_home'],
  studio: ['t03_neues_dashboard', 't05_assistent', 'r01_studio_szenen_badge', 'r06_handy_wie_studio', 'r153_studio_personas', 'r160_studio_bedienpfade', 'r458_studio_done_unsaved_settings'],
};
// --eng: of the tests that merely name a changed part, the most specific ones (those naming the fewest templates and
// globals: a test about one tile says more about that tile than a walk through the house).
const AUTO_MAX = 12;
const WHOLE_MAX = 8;
const breadth = new Map(tests.map((t) => [t.id, new Set(t.src.match(/\b_?_?casora[A-Za-z_][\w]*/g) || []).size]));
const mostSpecific = (list) => [...list].sort((a, b) => breadth.get(a.id) - breadth.get(b.id) || a.id.localeCompare(b.id)).slice(0, AUTO_MAX);
const rows = [];
const needCore = new Set();
const sel = Object.fromEntries(STATES.map((s) => [s, { komplett: false, tests: new Set(), teile: new Set(), crawl: false, crawlAll: false, grund: [] }]));
const add = (t) => sel[t.state] && sel[t.state].tests.add(t);
const studioTests = tests.filter((t) => /\bstudio\(|casora-studio|__panel\b/.test(t.src));
for (const f of files) {
  let hit = [], states = [], grund = '', teile = [];
  if (/\.md$|^docs\/|^LICENSE$|^\.github\/|^brand\/|^hacs\.json$|^\.gitignore$|^custom_components\/casora\/brand\/|^dev\/demo\//.test(f)) grund = 'Doku/Bilder';
  else if (/^dev\/unit\//.test(f)) grund = 'Unit-Test (läuft immer)';
  else if (/^tools\/(release\.sh|next-version|sync-changelog\.py|privacy-check\.py|qa_gate\.py|build-card-update\.py|i18ncheck\.py|phrase-gaps\.py)$/.test(f)) grund = 'Werkzeug (statische Prüfung)';
  else if (/^dev\/qa\/(alles\.mjs|inpage\.js)$/.test(f)) {
    // Nur der Klick-Durchlauf (schnell in arbeit, voll in stress) – keine Regress-/E2E-Tests.
    ['desktop-studio', 'desktop-dashboard', 'phone-studio', 'phone-dashboard'].forEach((x) => sel.arbeit.teile.add(x));
    sel.stress.crawl = true; sel.stress.crawlAll = true; grund = 'Klick-Durchlauf (arbeit schnell, stress voll)';
  }
  // Test code that runs with the unit tests; build scripts, whose output is in the repo: the changed output is placed
  // on its own, and the static step built-files checks that it matches.
  else if (/^dev\/pytest\//.test(f)) grund = 'Unit-Test (läuft immer)';
  else if (ENG && /^tools\/build-[\w-]+\.(py|mjs)$/.test(f)) grund = 'Bau-Werkzeug (Ergebnis liegt im Repo, statisch geprüft)';
  // The simulated house changes with nearly every round (a new test brings its device): not everything for that. The
  // fixed sets show that the house still stands.
  else if (ENG && /^dev\/casora_mock\//.test(f)) { needCore.add('dashboard'); needCore.add('studio'); grund = 'Mock → fester Satz'; }
  else if (/^dev\/(qa\/regress\/lib\.mjs|e2e\/harness\.mjs|e2e\/ergebnis\.mjs|qa\/(pool|token|ws|bereit)\.mjs|qa\/(gate|wegwerf-ha)\.sh|qa\/stress-setup\.mjs|haus\.sh|casora_mock\/)/.test(f)) { states = STATES; grund = 'Gate-Infrastruktur/Mock → alles'; }
  // Read only by the static checks (unit tests, tools/*-check.mjs): nothing of it reaches a test house.
  else if (/^tools\/([\w-]+-allow(\.txt$|\/)|[\w-]+-check\.mjs$|template_checks\.py$)/.test(f)) grund = 'Werkzeug (statische Prüfung)';
  else if (/^dev\/qa\/(auswahl|auswahl-teile|nachholen)\.mjs$/.test(f)) grund = 'Gate-Auswahl (statische Prüfung)';
  // Release-Teile: Version im manifest, Texte im Neu-Popup (nur Zeichenketten geändert) – Syntax prüft statisch.
  else if (f === 'custom_components/casora/manifest.json' && changedLines(f).every((l) => /^[+-]\s*"version":/.test(l))) grund = 'nur Version';
  else if (f === 'custom_components/casora/panel/casora-panel-welcome.js' && changedLines(f).every((l) => /^[+-]\s*(\w+: *"(?:[^"\\]|\\.)*",? *)+$|^[+-]\s*\[ *("(?:[^"\\]|\\.)*",? *)+\],?$|^[+-]\s*$|^[+-]\s*\/\//.test(l))) {
    hit = tests.filter((t) => /casora-panel-welcome|WHATS_NEW|Neu-Popup/.test(t.src)); grund = 'nur Texte im Neu-Popup';
  }
  // A picture under a what's-new entry: only the what's-new popup shows files from assets/news.
  else if (/^custom_components\/casora\/assets\/news\/[\w.-]+\.(jpg|png|webp)$/.test(f)) {
    hit = tests.filter((t) => /casora-panel-welcome|WHATS_NEW|Neu-Popup/.test(t.src)); grund = 'Bild im Neu-Popup';
  }
  else if (/^custom_components\/casora\/scripts\/i18n\/[a-z]{2}\.json$/.test(f) && files.some((x) => PHRASES.test(x))) grund = 'aus den Phrasen gebaut (dort zugeordnet)';
  else if (PHRASES.test(f)) {
    // Dashboard phrases: tests that show one of the changed texts, and tests that run in that language.
    const lang = f.match(PHRASES)[1];
    const keys = phraseChanges(f);
    const inLang = lang === 'de' ? [] : tests.filter((t) => new RegExp(`locale: *['"]${lang}`).test(t.src));
    hit = [...new Set([...tests.filter((t) => keys.some((k) => t.src.includes(k))), ...inLang])];
    grund = `Phrasen ${lang}: ${keys.length} Texte` + (hit.length ? '' : ' → nur statisch/Unit (i18ncheck)');
  }
  else if (tests.some((t) => t.file === f)) { hit = tests.filter((t) => t.file === f); grund = 'Test selbst'; }
  else if (!fs.existsSync(path.join(REPO, f)) && /^dev\/(qa\/regress|e2e)\//.test(f)) grund = 'Test gelöscht';
  else if (/^dev\/(qa|e2e)\//.test(f)) {
    // Prüfhilfe (z. B. dev/qa/ausrichtung.mjs): die Tests, die sie laden.
    const base = path.basename(f);
    hit = tests.filter((t) => t.src.includes(base));
    grund = hit.length ? `Prüfhilfe, geladen von ${hit.length} Test(s)` : 'Prüfhilfe ohne Gate-Lauf';
  }
  else {
    let partTagged = null, noFallback = false;
    let wholeTagged = tests.filter((t) => t.deckt.some((d) => !d.parts && d.re.test(f)));
    let auto = [], why = [];
    if (f === TPL || f === 'custom_components/casora/panel/casora-templates.json') {
      const old = readJson(BASIS, TPL);
      const changed = Object.keys({ ...old, ...tplNow }).filter((k) => JSON.stringify(old[k]) !== JSON.stringify(tplNow[k]));
      const names = heirs(changed);
      auto = tests.filter((t) => mention(t, names));
      why.push(`Vorlagen ${changed.slice(0, 4).join(', ')}${changed.length > 4 ? ' …' : ''}${names.length > changed.length ? ` (+${names.length - changed.length} erbende)` : ''}`);
      teile = ['desktop-dashboard', 'phone-dashboard'];
      if (!changed.length) why.push('keine Vorlage geändert');
      if (ENG) {
        partTagged = tests.filter((t) => t.deckt.some((d) => d.parts && d.re.test(f) && d.parts.some((x) => names.includes(x) || !tplNow[x])));   // no template name: cannot be ruled out
        // A tag on the whole file: the test names a changed template, or it walks through the popups and one changed.
        wholeTagged = wholeTagged.filter((t) => mention(t, names) || (/popup/i.test(t.id) && changed.some((k) => /popup/.test(k))));
      }
    } else if (/^custom_components\/casora\/scripts\/.*\.js$/.test(f) && fs.existsSync(path.join(REPO, f))) {
      const fine = partsOf(f);
      // Globale, die mehrere Skripte setzen (z. B. _casoraSuppressDismiss), sagen nichts über diese Datei – außer die
      // Änderung sitzt genau in ihrer Definition.
      // Weak names (only "same module"): just the specific ones – used by few templates and named by few tests.
      const specific = (d) => tplNow && Object.keys(tplNow).filter((k) => JSON.stringify(tplNow[k]).includes(d)).length <= HUB
        && tests.filter((t) => mention(t, [d])).length <= HUB_TESTS;
      let weakKept = fine ? [...fine.weak].filter(specific) : [];
      // More than a handful: the module is too wide to say – its tags and the smoke set stand in.
      if (weakKept.length > WEAK_MAX) { why.push(`Modul zu breit (${weakKept.length} Namen) → Tags + Rauchtest`); weakKept = []; }
      let defs = fine ? [...fine.names, ...weakKept].filter((d) => (DEFCOUNT.get(d.split('.')[0]) || 0) <= 1 || fine.own.has(d)) : defsOf(f).filter((d) => (DEFCOUNT.get(d) || 0) <= 1);
      // "casoraDevice.waste": the key when a test or template names it, else the whole object.
      defs = defs.map((d) => !d.includes('.') || tests.some((t) => t.src.includes(d)) || Object.values(tplNow).some((v) => JSON.stringify(v).includes(d)) ? d : d.split('.')[0]);
      defs = [...new Set(defs)];
      // Vorlagen, die diese Globalen aufrufen, und ihre Erben – nicht für Knoten, die viele Vorlagen nutzen (das
      // Popup-Gerüst, Basis-Helfer): dort reichen die Tests, die den Namen selbst nennen, plus der Rauchtest-Satz.
      const tplUsing = (d) => Object.keys(tplNow).filter((k) => JSON.stringify(tplNow[k]).includes(d));
      const hub = fine ? defs.filter((d) => tplUsing(d).length > HUB || heirs(tplUsing(d)).length > HUB_HEIRS) : [];
      const users = defs.filter((d) => !hub.includes(d)).flatMap(tplUsing);
      const names = defs.concat(heirs([...new Set(users)]));
      if (hub.length) why.push(`Knoten ${hub.slice(0, 3).join(', ')}: nur Tests, die sie nennen`);
      auto = tests.filter((t) => mention(t, names));
      if (fine) {
        // A whole-file tag says nothing about which part: when the test names some of the file's globals/elements, those
        // decide (above); only a test that names none keeps the whole-file tag.
        const exposedHere = new Set(defsOf(f));
        // --eng keeps them while they are few (a tile's or popup's own file): they are what guards it.
        if (!(ENG && wholeTagged.length <= WHOLE_MAX)) wholeTagged = wholeTagged.filter((t) => !t.deckt.some((d) => !d.parts && d.re.test(f)) || ![...exposedHere].some((n) => word(n).test(t.src)));
        partTagged = tests.filter((t) => t.deckt.some((d) => d.parts && d.re.test(f) && d.parts.some((x) => named(x, [...fine.names, ...fine.own]))));
        why.push(fine.parts.length ? `Teile ${fine.parts.slice(0, 3).map((u) => u.name).join(', ')}${fine.parts.length > 3 ? ' …' : ''} → ${defs.length} Namen${users.length ? `, ${users.length} Vorlagen` : ''}` : 'nur Kommentare');
        if (!fine.parts.length) noFallback = true;
      } else if (defs.length) why.push(`ganze Datei: ${defs.length} Elemente/Globale${users.length ? `, ${users.length} Vorlagen` : ''}`);
      teile = ['desktop-dashboard', 'phone-dashboard'];
    } else if (/^custom_components\/casora\/panel\/casora-panel.*\.js$/.test(f) && !fallback(f)[0].includes('frisch')) {
      auto = ENG ? [] : studioTests;
      why.push(ENG ? 'Studio: fester Satz' : 'Studio');
      const fine = ENG ? partsOf(f) : null;
      const known = fine && findable(fileAt(f));   // a tag that names something else cannot be ruled out
      if (fine) partTagged = tests.filter((t) => t.deckt.some((d) => d.parts && d.re.test(f) && d.parts.some((x) => named(x, [...fine.names, ...fine.own, ...fine.parts.map((u) => u.name)]) || !named(x, known))));
      teile = ['desktop-studio', 'phone-studio'];
    }
    const tagged = [...new Set([...wholeTagged, ...(partTagged || tests.filter((t) => t.deckt.some((d) => d.parts && d.re.test(f))))])];
    const surface = !ENG ? null : /casora\/panel\/casora-panel/.test(f) ? 'studio' : UI_FILE.test(f) ? 'dashboard' : null;
    if (ENG && auto.length > AUTO_MAX) { why.push(`${AUTO_MAX} speziellste von ${auto.length}`); auto = mostSpecific(auto); }
    hit = [...new Set([...tagged, ...auto])];
    grund = [tagged.length ? `@deckt (${tagged.length})` : '', ...why].filter(Boolean).join(', ');
    if (!hit.length && noFallback) grund = (grund ? grund + ' → ' : '') + 'nur statisch/Unit';
    else if (!hit.length && ENG && fallback(f)[0] !== STATES) {
      // Not arbeit in full (550 tests): the fixed set there, the other states as before (Python: the first start).
      const [z, g] = fallback(f);
      states = z.filter((x) => x !== 'arbeit'); teile = [];
      grund = (grund ? grund + ' → ' : '') + `keine Zuordnung → fester Satz: ${g}`;
      for (const k of surface ? [surface] : ['dashboard', 'studio']) needCore.add(k);
    }
    else if (!hit.length) { const [z, g] = fallback(f); states = z; grund = (grund ? grund + ' → ' : '') + 'keine Zuordnung → Zustand komplett: ' + g; teile = []; }
  }
  // Überlauf-Hinweise im Diff → stress komplett (voller Klick-Durchlauf); nur Oberflächen-Dateien.
  // casora-templates.json is built from button_card_templates.json on one line: its source shows the change line by line.
  const builtFromSource = f === 'custom_components/casora/panel/casora-templates.json' && files.includes(TPL);
  if (UI_FILE.test(f) && !builtFromSource && !states.includes('stress') && changedBits(f).some((b) => STRESS_RE.test(b))) {
    if (ENG) {
      // The stress house has few tests of its own: all of them, and its click-through for the surface that changed.
      const part = /\/panel\//.test(f) ? 'studio' : 'dashboard';
      tests.filter((t) => t.state === 'stress').forEach(add);
      sel.stress.crawl = true; ['desktop', 'tablet', 'phone-webkit', 'phone'].forEach((v) => sel.stress.teile.add(`${v}-${part}`));
      grund += `, Überlauf/Listen im Diff → stress (${part})`;
    } else {
    states = [...states, 'stress']; grund += ', Überlauf/Listen im Diff → stress';
    }
  }
  for (const t of hit) add(t);
  for (const z of states) sel[z].komplett = true;
  if (teile.length && hit.some((t) => t.state === 'arbeit')) teile.forEach((x) => sel.arbeit.teile.add(x));
  rows.push({ file: f, tests: hit.map((t) => t.id), states, grund });
}

// Smoke set: whenever a surface file changed and arbeit is not complete anyway.
if (rows.some((r) => UI_FILE.test(r.file)) && !sel.arbeit.komplett) for (const id of SMOKE) { const t = tests.find((x) => x.id === id); if (t) add(t); }

if (ENG && !sel.arbeit.komplett) {
  for (const r of rows) if (UI_FILE.test(r.file) && !/nur Version|nur statisch|Phrasen|aus den Phrasen|Neu-Popup/.test(r.grund)) needCore.add(/casora\/panel\/casora-panel/.test(r.file) ? 'studio' : 'dashboard');
  for (const k of needCore) for (const id of CORE_SET[k]) { const t = tests.find((x) => x.id === id); if (t) add(t); }
}

// ── Ergebnis ──────────────────────────────────────────────────────────────────────────────
const out = { basis: git('rev-parse', BASIS).trim(), head: git('rev-parse', HEAD).trim(), eng: ENG, files: rows, states: {} };
for (const z of STATES) {
  const s = sel[z];
  const e2e = [...s.tests].filter((t) => t.kind === 'e2e').map((t) => t.id);
  const regress = [...s.tests].filter((t) => t.kind === 'regress').map((t) => t.id);
  out.states[z] = s.komplett ? { komplett: true, crawler: z === 'arbeit' ? 'quick' : z === 'stress' ? 'full' : null }
    : { komplett: false, e2e, regress, crawler: z === 'arbeit' && s.teile.size ? 'quick' : z === 'stress' && s.crawl ? 'full' : null, teile: s.crawlAll && z === 'stress' ? [] : [...s.teile] };
}
if (opt('out', '')) fs.writeFileSync(opt('out', ''), JSON.stringify(out, null, 1));

console.log(`Auswahl: ${rows.length} geänderte Dateien seit ${out.basis.slice(0, 12)}`);
for (const r of rows) {
  const what = r.states.length ? `${r.states.join('+')} komplett${r.tests.length ? ' + ' + r.tests.join(', ') : ''}` : r.tests.length ? r.tests.join(', ') : 'nur statisch/Unit';
  console.log(`  ${r.file.padEnd(60)} → ${what}  (${r.grund})`);
}
for (const z of STATES) {
  const s = out.states[z];
  const n = s.komplett ? 'komplett' : [s.e2e.length ? `E2E ${s.e2e.join(' ')}` : '', s.regress.length ? `Regress ${s.regress.join(' ')}` : '',
    s.crawler ? `Klick-Durchlauf ${s.crawler === 'full' ? `voll ${s.teile.join(' ')}`.trim() : s.teile.join(' ')}` : ''].filter(Boolean).join(' · ') || '–';
  console.log(`  ⇒ ${z.padEnd(7)} ${n}`);
}
