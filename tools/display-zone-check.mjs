// Ratchet: Casora adds no new browser-zone times (the Display zone, see GLOSSARY) and no clock time that skips the
// shared 12/24-hour rule (casora-time.js).
//   node tools/display-zone-check.mjs
// Scans the dashboard scripts, the Studio panel and every [[[ … ]]] expression of the card-template source for date
// and clock code that ignores the Display zone (METHOD below; also new Date(y, m, d, ...) from parts and new Date(string with a time
// and no zone), see isLocalDate). A "place" is the trimmed text of its line.
// tools/display-zone-allow.txt lists today's places as "file | line text". The rules, once, are RULES below: it is the
// message of every failure, so the allow file carries no header and no counts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const ALLOW_FILE = path.join(ROOT, 'tools/display-zone-allow.txt');
export const SCRIPT_DIRS = ['custom_components/casora/scripts', 'custom_components/casora/scripts/local', 'custom_components/casora/panel'];
export const TEMPLATES = 'dashboards/casora/button_card_templates.json';
// Built files: nothing to edit by hand there.
const BUILT = new Set(['custom_components/casora/scripts/casora-i18n.js']);
// The 12/24 language probe lives in casoraUse12 (casora-time.js) only; the Studio panel is a separate module and keeps its own.
const PROBE = /resolvedOptions\(\)\s*\.\s*hour12/;
const PROBE_FILES = new Set(['custom_components/casora/scripts/casora-time.js', 'custom_components/casora/panel/casora-panel.js']);
export const KINDS = ['duration', 'device', 'fallback', 'value'];
// The shared 12/24-hour rule lives here: no clock check inside.
const CLOCK_HOME = 'custom_components/casora/scripts/casora-time.js';
// Markers that also opt a line out of the clock rule: no clock time, or one that is not shown.
const CLOCK_KINDS = new Set(['duration', 'value', 'fallback']);

export const RULES = `Display zone ratchet: Casora shows times in the Display zone (casora-time.js: casoraWall, casoraDayStart, casoraDayKey,
casoraTimeZone), never in the browser's. Date and clock code that ignores it is listed in tools/display-zone-allow.txt,
one line "file | trimmed line text" per place. The list can only get shorter:
  - a new place (also next to a fixed one) fails: use the Display zone helpers;
  - the 12/24-hour language probe (resolvedOptions().hour12) is casoraUse12's alone, in casora-time.js; it is a place anywhere
    else, a marker does not hide it; the Studio panel keeps its own by name;
  - a listed place that is gone fails: delete its line from the allow file (a fix removes its entry);
  - moving code keeps it green; the same text twice is two entries;
  - rewording a listed line shows as one new place plus one stale entry: if it is still the same place and adds no date
    code, change its entry to the new text in the same commit (better: fix it while you are there).
A shown clock time takes 12 or 24 hours from the profile: casoraClockText(hass, casoraUse12(hass), date), in the
dashboard casoraClockAt, casoraWallText, casoraHourText or casoraHourCycle, or a use12 / h12 value on the same line. A place too: toLocaleTimeString, an hour or timeStyle option, and
hours joined by hand (":" or "Uhr" next to .hour, getHours or h) without one of those on the line.
A real duration or a deliberate device-zone use opts out on its own line, in a comment: // display-zone: <kind>, <why>
(kind: ${KINDS.join(', ')}; the reason is required; the same text inside a string does not count; a marker on a line without
such code fails). For the clock rule duration, value (a time no one reads: input field, stored data) and fallback opt out, device does not.
Limit: only the text of each [[[ ]]] body is scanned. A [[[ ]]] template nested inside a body (a card built by a template
literal) is part of that body's text: its code is not scanned.`;

// Same text, comments and string contents blanked (newlines and offsets kept). The ${…} of a template literal is code.
export function mask(src, comments = []) {   // comments: gets [start, end) of every // comment
  const out = src.split('');
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  const stack = [];   // template literals: brace depth where a ${ opened
  let i = 0, depth = 0, last = '';   // last: last significant code character (regex-or-divide decision)
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); const j = e < 0 ? src.length : e; comments.push([i, j]); blank(i, j); i = j; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const j = e < 0 ? src.length : e + 2; blank(i, j); i = j; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      blank(i + 1, j); i = j + 1; last = 'a'; continue;
    }
    if (c === '`' || (c === '}' && stack.length && stack[stack.length - 1] === depth)) {
      if (c === '}') { stack.pop(); depth--; }
      // template text up to the next ${ or the closing backtick
      let j = i + 1;
      while (j < src.length && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
      blank(i + 1, j);
      if (src[j] === '$') { stack.push(++depth); i = j + 2; last = '{'; } else { i = j + 1; last = 'a'; }
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    if (c === '/' && (last === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || /(?:return|typeof|case)$/.test(src.slice(Math.max(0, i - 7), i).trimEnd()))) {
      let j = i + 1, cls = false;
      while (j < src.length && src[j] !== '\n' && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; }
      blank(i + 1, j); i = j + 1; last = 'a'; continue;
    }
    if (!/\s/.test(c)) last = /[\w$)\]]/.test(c) ? 'a' : c;
    i++;
  }
  return out.join('');
}

const METHOD = /(?:\.|\?\.)\s*(getHours|getMinutes|getSeconds|getMilliseconds|getDay|getDate|getMonth|getFullYear|getTimezoneOffset|setHours|setMinutes|setSeconds|setDate|setMonth|setFullYear|toDateString|toTimeString|toLocaleTimeString|toLocaleDateString|toLocaleString)\s*\(|\bIntl\s*\.\s*DateTimeFormat\s*\(/g;
const DATE_OPTION = /\b(?:dateStyle|timeStyle|weekday|era|year|month|day|hour|minute|second|dayPeriod|timeZoneName|hour12|hourCycle)\b/;

function argsOf(masked, raw, open) {
  let depth = 0, j = open;
  for (; j < masked.length; j++) {
    if (masked[j] === '(') depth++;
    else if (masked[j] === ')' && --depth === 0) break;
  }
  return raw.slice(open + 1, j);
}

// The literal text inside raw[a, b): what mask() blanked, cut into one string per literal. A literal's own spaces stay in it.
function literalsOf(masked, raw, a, b) {
  const out = [];
  let cur = '', pend = '';
  const end = () => { if (cur) out.push(cur); cur = pend = ''; };
  for (let k = a; k < b; k++) {
    if (masked[k] !== raw[k]) { cur += pend + raw[k]; pend = ''; }
    else if (raw[k] === ' ' && cur) pend += ' ';
    else end();
  }
  end();
  return out;
}

// `new Date(` with its arguments cut at the call's closing bracket: built from parts (two or more arguments, always the
// browser's zone), or from a string that has a time and no zone (parsed in the browser's zone, unlike a date-only string,
// which JS reads as UTC). The string may be spread over a concatenation: s + 'T00:00:00'.
const DATE_NEW = /\bnew\s+Date\s*\(/g;
const TIME_IN_TEXT = /\d{1,2}:\d{2}/, ZONE_END = /(?:Z|[+-]\d{2}(?::?\d{2})?)\s*$/i, ZONE_ONLY = /^\s*(?:Z|[+-]\d{2}(?::?\d{2})?)\s*$/i;
function isLocalDate(masked, raw, open) {
  let depth = 0, close = open;
  for (; close < masked.length; close++) {
    if ('([{'.includes(masked[close])) depth++;
    else if (')]}'.includes(masked[close]) && --depth === 0) break;
  }
  const body = masked.slice(open + 1, close);
  if (/^\s*\.\.\./.test(body)) return false;   // a spread: the number of arguments is unknown
  depth = 0;
  for (let k = 0; k < body.length; k++) {
    if ('([{'.includes(body[k])) depth++;
    else if (')]}'.includes(body[k])) depth--;
    else if (body[k] === ',' && depth === 0 && /\S/.test(body.slice(k + 1))) return true;
  }
  const lits = literalsOf(masked, raw, open + 1, close);
  return lits.some((t) => TIME_IN_TEXT.test(t) && !ZONE_END.test(t)) && !lits.some((t) => ZONE_ONLY.test(t));
}

// Clock times that skip the shared 12/24-hour rule: line numbers (1-based).
const SHARED = /\bcasora(?:ClockText|ClockAt|WallText|HourText|HourCycle|Use12)\b|\buse12\b|\bh12\b/;
const HOUR_READ = /\.hour\b|\bget(?:UTC)?Hours\s*\(/;
const HOUR_JOINED = /(?<![\w$.])hh?\b\s*\)?(?:\s*\.padStart\([^()]*\))?\s*\+\s*(?=['"]:)/;
const CLOCK_CALL = /\.\s*toLocaleTimeString\s*\(|\btimeStyle\s*:|\bhour\s*:(?=[^,}\n]*['"])/g;
function clockLines(m, src) {
  const out = new Set(), lineOf = (i) => m.slice(0, i).split('\n').length;
  CLOCK_CALL.lastIndex = 0;
  for (let r; (r = CLOCK_CALL.exec(m));) {
    // hour: only as an Intl option, not a data field that happens to hold a text
    if (r[0].startsWith('hour') && !/^hour\s*:[^,}\n]*['"](?:numeric|2-digit)['"]/.test(src.slice(r.index, r.index + 80))) continue;
    out.add(lineOf(r.index));
  }
  // toLocaleString of a new Date without date or time options writes the time too
  const bare = /\bnew\s+Date\s*\([^()]*\)\s*\.\s*toLocaleString\s*\(/g;
  for (let r; (r = bare.exec(m));) if (!DATE_OPTION.test(argsOf(m, src, r.index + r[0].length - 1))) out.add(lineOf(r.index));
  const lines = m.split('\n'), raw = src.split('\n');
  let at = 0;
  lines.forEach((l, k) => {
    const lits = literalsOf(m, src, at, at + l.length);
    const joins = lits.some((t) => t === ':' || /^:\d\d/.test(t) || /(?:^|\s|\u00a0|\\u00a0)Uhr$/.test(t));
    // HOUR_JOINED needs the ':' itself, so it reads the source line, cut before a trailing comment
    if (joins && (HOUR_READ.test(l) || HOUR_JOINED.test(raw[k].slice(0, l.trimEnd().length)))) out.add(k + 1);
    at += l.length + 1;
  });
  // A call that names the rule anywhere in its arguments keeps it on all its lines.
  for (const r of m.matchAll(/\.\s*toLocale(?:Time)?String\s*\(|\bDateTimeFormat\s*\(/g)) {
    const end = r.index + r[0].length, args = argsOf(m, m, end - 1);
    if (SHARED.test(args)) for (let n = lineOf(r.index); n <= lineOf(end + args.length); n++) out.delete(n);
  }
  return [...out].filter((n) => !SHARED.test(lines[n - 1]) && !PROBE.test(lines[n - 1]));   // the 12/24 probe is its own rule
}

// Every place in one source text: { line (1-based, informational), text (trimmed line), marker }.
export function scan(src, probes = false, clocks = true) {
  const comments = [], m = mask(src, comments), lines = src.split('\n'), found = new Map();
  METHOD.lastIndex = 0;
  for (let r; (r = METHOD.exec(m));) {
    const name = r[1] || 'Intl.DateTimeFormat';
    const open = r.index + r[0].length - 1;
    const args = argsOf(m, src, open);
    let hit;
    if (/^(?:get|set)|^to(?:Date|Time)String$/.test(name)) hit = true;
    else if (name === 'toLocaleString') {
      const recv = m.slice(Math.max(0, r.index - 80), r.index);
      hit = !/\btimeZone\b/.test(args) && (DATE_OPTION.test(args) || /\bnew\s+Date\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/.test(recv));
    } else hit = !/\btimeZone\b/.test(args);
    if (!hit) continue;
    const line = m.slice(0, r.index).split('\n').length;
    if (!found.has(line)) found.set(line, { line, text: lines[line - 1].trim() });
  }
  DATE_NEW.lastIndex = 0;
  for (let r; (r = DATE_NEW.exec(m));) {
    if (!isLocalDate(m, src, r.index + r[0].length - 1)) continue;
    const line = m.slice(0, r.index).split('\n').length;
    if (!found.has(line)) found.set(line, { line, text: lines[line - 1].trim() });
  }
  const clock = new Set(clocks ? clockLines(m, src) : []);
  for (const line of clock) if (!found.has(line)) found.set(line, { line, text: lines[line - 1].trim() });
  // Markers: only a real // comment counts (not the same text in a string), only on a line with a place; a valid one takes
  // the place out.
  const out = [], bad = [];
  const MARK = /\/\/\s*display-zone:(.*)$/;
  let at = 0;
  const marks = lines.map((l) => { const mk = MARK.exec(l), r = mk && comments.some(([a]) => a === at + mk.index) ? mk : null; at += l.length + 1; return r; });
  for (const f of found.values()) {
    const mk = marks[f.line - 1];
    if (!mk) { out.push(f); continue; }
    const mm = /^\s*([a-z-]+)\s*,\s*(\S.*?)\s*$/.exec(mk[1]);
    if (mm && KINDS.includes(mm[1]) && clock.has(f.line) && !CLOCK_KINDS.has(mm[1])) out.push(f);
    else if (!mm || !KINDS.includes(mm[1])) bad.push({ line: f.line, text: f.text, why: 'marker needs "// display-zone: <kind>, <why>", kind one of ' + KINDS.join(', ') });
  }
  // A probe copy is a place whatever its marker says, unless the line is one already.
  if (probes) m.split('\n').forEach((l, k) => { if (PROBE.test(l) && !out.some((f) => f.line === k + 1)) out.push({ line: k + 1, text: lines[k].trim() }); });
  marks.forEach((mk, k) => { if (mk && !found.has(k + 1)) bad.push({ line: k + 1, text: lines[k].trim(), why: 'marker on a line without browser-zone date code' }); });
  return { places: out, bad };
}

// [[[ … ]]] bodies of the template source.
// paths: gets the key path of every body ("template.custom_fields.x"), in the same order.
export function templateBodies(json, paths = []) {
  const bodies = [];
  const walk = (v, at) => {
    if (typeof v === 'string') { const s = v.trim(); if (s.startsWith('[[[') && s.endsWith(']]]')) { bodies.push(s.slice(3, -3)); paths.push(at); } }
    else if (Array.isArray(v)) v.forEach((x, k) => walk(x, at + '.' + k));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, at ? at + '.' + k : k));
  };
  walk(JSON.parse(json), '');
  return bodies;
}

export function listSources() {
  const files = [];
  for (const d of SCRIPT_DIRS) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) {
    const p = d + '/' + f;
    if (f.endsWith('.js') && !BUILT.has(p) && !/\.min\.js$/.test(f)) files.push(p);
  }
  return files.concat([TEMPLATES]);
}

export function scanFile(file, text = fs.readFileSync(path.join(ROOT, file), 'utf8')) {   // text: a test plants its own
  if (!file.endsWith('.json')) return scan(text, !PROBE_FILES.has(file), file !== CLOCK_HOME);
  const r = { places: [], bad: [] };
  // In a template the line of the body says little: the place names its key path instead.
  const paths = [], bodies = templateBodies(text, paths);
  bodies.forEach((b, k) => {
    const s = scan(b), at = (x) => ({ ...x, line: paths[k] + ' line ' + x.line });
    r.places.push(...s.places.map(at)); r.bad.push(...s.bad.map(at));
  });
  return r;
}

// { file path -> [line text …] } from the text of the allow file: "file | line text" per line ("#" lines and blanks skipped;
// the line text may hold " | " itself, only the first bar splits).
export function parseAllow(text, into = {}) {
  for (const l of text.split('\n')) {
    if (!l.trim() || l.startsWith('#')) continue;
    const k = l.indexOf(' | ');
    if (k < 1) throw new Error('display-zone-allow: "file | text" expected: ' + l);
    (into[l.slice(0, k).trim()] ||= []).push(l.slice(k + 3).trim());
  }
  return into;
}

export function loadAllow() {
  return parseAllow(fs.readFileSync(ALLOW_FILE, 'utf8'));
}

// Compare the places of one file with its allow entries (a multiset): { added, stale, bad }.
export function compare(places, bad, allowed) {
  const left = new Map();
  for (const t of allowed) left.set(t, (left.get(t) || 0) + 1);
  const added = [];
  for (const p of places) {
    const n = left.get(p.text) || 0;
    if (n > 0) left.set(p.text, n - 1); else added.push(p);
  }
  const stale = [];
  for (const [t, n] of left) for (let k = 0; k < n; k++) stale.push(t);
  return { added, stale, bad };
}

export function run(files = listSources(), allow = loadAllow()) {
  const report = [];
  for (const f of files) {
    const { places, bad } = scanFile(f);
    report.push({ file: f, places, ...compare(places, bad, allow[f] || []) });
  }
  const unknown = Object.keys(allow).filter((f) => !files.includes(f));
  return { report, unknown };
}

// The lines of everything that is wrong: new places, stale entries, bad markers, allow entries of files not scanned.
export function problems(report, unknown) {
  const out = [];
  for (const r of report) {
    for (const a of r.added) out.push(`${r.file}:${a.line}: new browser-zone date code: ${a.text}`);
    for (const t of r.stale) out.push(`${r.file}: allow entry no longer present (remove it): ${t}`);
    for (const b of r.bad) out.push(`${r.file}:${b.line}: ${b.why}: ${b.text}`);
  }
  for (const u of unknown) out.push('allow entry for a file that is not scanned: ' + u);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { report, unknown } = run();
  const out = problems(report, unknown);
  if (out.length) console.log(out.join('\n') + '\n\n' + RULES);
  else console.log('display-zone: ok');
  process.exit(out.length ? 1 : 0);
}
