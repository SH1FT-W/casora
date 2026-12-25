#!/usr/bin/env python3
"""Guard the dashboard translation table.

    python3 tools/i18ncheck.py

en.json is the reference translators work from, so it has to agree with the
English default sitting inline at every call site. A drift there is invisible:
English users keep reading the inline default while translators translate a
string nobody sees.
"""

import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "custom_components/casora/translations/dashboard")
OUT = os.path.join(ROOT, "custom_components/casora/scripts/casora-i18n.js")
SCAN = ("custom_components/casora/scripts", "custom_components/casora/panel")
# Keys used only by the removed YAML template copies (see main()); new keys still need a call site.
LEGACY_KEYS = {"filter.all", "filter.climate", "filter.energy", "filter.lights", "filter.media",
               "filter.presence", "filter.security", "presence.all_away", "presence.all_home",
               "presence.group.title", "presence.n_away", "presence.person"}

CALL = re.compile(
    r"(?:_casoraT|(?<![\w$])T)\(\s*'([^']+)'\s*,\s*'((?:[^'\\]|\\.)*)'"
)
SLOT = re.compile(r"\{(\w+)\}")


def call_sites():
    for rel in SCAN:
        base = os.path.join(ROOT, rel)
        for dirpath, _d, files in os.walk(base):
            if "untested" in dirpath:
                continue
            for name in files:
                if not name.endswith((".yaml", ".js")):
                    continue
                if name == "casora-i18n.js":
                    continue
                path = os.path.join(dirpath, name)
                try:
                    with open(path, encoding="utf-8", errors="replace") as fh:
                        text = fh.read()
                except OSError:
                    continue
                for m in CALL.finditer(text):
                    line = text.count("\n", 0, m.start()) + 1
                    yield os.path.relpath(path, ROOT), line, m.group(1), m.group(2)


TR = os.path.dirname(SRC)
# Placeholders and markup a translation has to keep: {name}, {1}, %s and HTML tags.
MARKS = re.compile(r"\{=?\w+\}|%s|<[^>]+>")
WORD = re.compile(r"[A-Za-zÄÖÜäöüßÁÉÍÓÚáéíóúÑñČčĎďĽľĹĺŇňÔôŔŕŠšŤťÝýŽž]+")
# German letters that no other Casora language uses (Spanish has ü: desagüe, antigüedad).
GERMAN_ONLY = re.compile(r"[äöÄÖßẞ]")
# Slovak writes ä too (päť, späť), so there only ö and ß give German away.
GERMAN_ONLY_LANG = {"sk": re.compile(r"[öÖßẞ]")}
# Words German shares with a translation; not a German leftover there.
SHARED = {
    "es": {"Portal", "Foto", "Fotos", "Sensor", "Sensores", "number", "Radar", "Hotel", "Taxi", "Bar", "Normal",
           "Total", "Global", "Final", "Manual", "Ideal", "Real", "Hemma", "Casora", "Studio", "Pulse"},
    "fr": {"Nord", "Platane", "Analyse", "Badge", "Badges", "Bar", "Batterie", "Casora", "Coach", "Code", "Design", "Filament", "Final", "Foto", "Global", "Hemma", "Hotel", "Ideal", "Lampe", "Liste", "Normal", "Papier", "Patrouille", "Pause", "Portal", "Position", "Profil", "Pulse", "Radar", "Sensor", "Signal", "Station", "Studio", "Tarif", "Taxi", "Terrasse", "Total", "Zone", "externe", "manuelle", "normale", "number"},
    "it": {"Nord", "Ambrosia", "Auto", "Bar", "Casora", "Dashboard", "Design", "Download", "Foto", "Hemma", "Hotel", "Layout", "Pulse", "Radar", "Router", "Speedtest", "Studio", "Taxi", "Upload", "doppio", "intelligente", "live", "normale", "number", "offline"},
    "nl": {"Ambrosia", "Linde", "Wandtablet", "Winternacht", "niemand", "Datum", "Beste", "Alarm", "Alle", "Alles", "Andere", "Auto", "Automatisch", "Automatische", "Badge", "Badges", "Balken", "Balkon", "Bedienen", "Beide", "Boot", "Casora", "Code", "Dashboard", "Details", "Diagnose", "Dienst", "Elektrisch", "Energie", "Energieprognose", "Filament", "Filamentgewicht", "Filter", "Foto", "Geladen", "Geometrisch", "Gering", "Glas", "Hagel", "Hemma", "Hier", "Idee", "Internetstatus", "Kalender", "Kilometerstand", "Klein", "Kosten", "Laden", "Lampen", "Licht", "Link", "Live", "Minuten", "Modus", "Morgen", "Motor", "Nacht", "Nachtfoto", "Nachtmodus", "Nachts", "Namen", "Niemand", "Papier", "Patrouille", "Personen", "Prognose", "Pulse", "Regen", "Reinigen", "Reinigt", "Sensor", "Sensoren", "Sirene", "Slicen", "Springen", "Stand", "Start", "Starten", "Starts", "Status", "Studio", "Tank", "Tanken", "Temperaturen", "Titel", "Update", "Updates", "Ventilator", "Vogel", "Volle", "Warme", "YAML", "alle", "alles", "andere", "anders", "automatisch", "automatische", "bedienen", "beginnen", "beide", "bewegen", "binnen", "dringend", "echte", "externe", "gebracht", "geladen", "hier", "klein", "kleine", "kleiner", "kosten", "laden", "lange", "links", "live", "melden", "morgen", "nachts", "normale", "number", "offline", "paar", "passen", "passend", "rechts", "reinigen", "scrollen", "starten", "stoppen", "tanken", "testen", "verborgen", "verkalkt", "verloren", "vier", "vorige"},
    "pl": {"Alarm", "Balkon", "Bar", "Casora", "Doktor", "Hemma", "Hotel", "Kakao", "Kamera", "Komfort", "Kontakt", "Konto", "Mikrofon", "Normal", "Offline", "Online", "Papier", "Ping", "Portal", "Problem", "Profil", "Program", "Pulse", "Radar", "Sensor", "Solar", "Standard", "Status", "Studio", "Tablet", "Taxi", "Total", "number", "offline"},
    "pt": {"Auto", "Bar", "Casora", "Design", "Download", "Foto", "Fotos", "Hemma", "Hotel", "Layout", "Normal", "Portal", "Pulse", "Radar", "Sensor", "Sirene", "Speedtest", "Studio", "Taxi", "Total", "Upload", "number", "offline"},
    # Norwegian shares many words with German (alle, aktiv, Kamera, Temperatur, i morgen …).
    # Slovak shares loan words with German (Dashboard, Popup, Kamera, Profil …).
    "sk": {"Alarm", "Auto", "Casora", "Dashboard", "Doktor", "Kamera", "Kino", "Komfort", "Kontakt", "Modul", "Objekt", "Papier",
           "Ping", "Popup", "Profil", "Pulse", "Push", "Sensor", "Skript", "Stream", "Studio", "Text", "Ventil", "number",
           "offline"},
    "nb": {"Nord", "Orkan", "Ambrosia", "Himmel", "Beste", "Aktiv", "Aktive", "Alle", "Apples", "Bilder", "Casora", "Casoras", "Cookidoos", "Design", "Fokus", "Glatt", "Gruppe", "Hemma", "Hemmas", "Hund", "Inaktiv", "Intensiv", "Kakao", "Kalender", "Kamera", "Kanal", "Kilometerstand", "Kino", "Klar", "Klare", "Klima", "Komfort", "Kontakt", "Kopiert", "Lampe", "Liste", "Luft", "Manuell", "Messing", "Mikrofon", "Modell", "Modul", "Modus", "Mopp", "Natur", "Negativ", "Objekt", "Popup", "Profil", "Prognose", "Pulse", "Pumpe", "Sensor", "Sirene", "Skript", "Standard", "Status", "Stopp", "Struktur", "Studio", "Temperatur", "Temperaturalarm", "Temperatursensor", "Terrasse", "Ventil", "Vertikal", "aktiv", "aktive", "alle", "defekt", "inaktiv", "kopier", "mobil", "morgen", "number"},
}
# Second person singular everywhere (wortliste: du / tú).
FORMAL = {"es": re.compile(r"\b(usted|Usted|ustedes|Ustedes)\b"),
          "pt": re.compile(r"\b([Vv]ocê|[Vv]ocês|[Oo] senhor|[Aa] senhora|[Vv]ossa [Ee]xcelência)\b"),
          "pl": re.compile(r"\b(Pan|Pani|Pana|Pani\u0105|Panu|Panem|Pa\u0144stwo|Pa\u0144stwa|Pa\u0144stwu|prosz\u0119)\b"),
          "nl": re.compile(r"\b[Uu]w\b|(?<![\d}] )\b[Uu]\b(?!$)(?! (over|geleden)\b)"),
          "it": re.compile(r"\b(Lei|Suo|Sua|Suoi|Sue)\b"),
          "fr": re.compile(r"\b(vous|Vous|votre|Votre|vos|Vos|veuillez|Veuillez)\b"),
          "sk": re.compile(r"\b(Vy|Vás|Vám|Vami|Váš|Vaša|Vaše|Vášho|Vašej|Vašu|Vašim|Vašich)\b")}


# Same text in several languages: names, data-source credits, drink names, formats. Not a copied sentence.
SAME_TEXT = {"Bosch Smart System", "Café au lait", "Café con leche", "Caffè crema doppio",
             "Data: Deutscher Wetterdienst (DWD)", "Data: Fuel Prices", "Data: Open Charge Map, CC BY 4.0",
             "Data: Tankerkönig, CC BY 4.0",
             "Latte macchiato extra", "Latte macchiato triple", "Smart Heating Control",
             "Fuel Prices in Home Assistant", "Tankerkönig in Home Assistant", "Team (Team Tracker)", "YYYY-MM-DD"}
# Per language: normal words there, but the same text as English or German (no native speaker has read them yet).
SAME_TEXT_LANG = {"nb": {"Casora Kamera-KI", "Start café au lait", "Start café au lait?", "via Wi-Fi"},
                  "nl": {"AI: 1 breaking change", "AI: {1} breaking changes", "Mbit/s download", "Mbit/s upload"},
                  "pt": {"Mbit/s download", "Mbit/s upload"}}


def _load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def _marks(s):
    return sorted(MARKS.findall(str(s)))


def _flat(obj, prefix=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from _flat(v, prefix + "/" + k)
    else:
        yield prefix, obj


def _regex_words(rx):
    # Literal words of a pattern: drop escapes, classes and groups.
    s = re.sub(r"\\.", " ", rx)
    s = re.sub(r"\[[^\]]*\]|\(\?:|[()^$|?*+{}.,0-9]", " ", s)
    return s


def _leftovers(lang, value, german, reference):
    """German words in a translation: in the German source, not in the reference (English) text."""
    shared = SHARED.get(lang, set())
    keep = set(WORD.findall(reference)) | shared
    src = set(WORD.findall(german))
    bad = []
    for w in WORD.findall(value):
        if w in keep:
            continue
        if GERMAN_ONLY_LANG.get(lang, GERMAN_ONLY).search(w) or (len(w) >= 4 and w in src):
            bad.append(w)
    return sorted(set(bad))


def _regex_english(rx):
    """English text of a Studio pattern (its key is English): capture groups become {1}, {2}, …"""
    n = [0]

    def slot(_m):
        n[0] += 1
        return "{%d}" % n[0]

    s = re.sub(r"\((?!\?)[^()]*\)", slot, rx).replace("^", "").replace("$", "")
    return re.sub(r"\\(.)", r"\1", s)


def same_text(where, lang, value, english, german, err):
    """A translation copied unchanged from the English or German text: 3 or more words, not in the
    allowlist. Entries whose text is HA's own [%key:…%] reference are skipped."""
    if value.startswith("[%key:") or len(WORD.findall(value)) < 3:
        return
    if value in SAME_TEXT or value in SAME_TEXT_LANG.get(lang, set()):
        return
    for label, text in (("English", english), ("German", german)):
        if text and value == text:
            err(where, "%r same as the %s text %r" % (value, label, text))
            return


def _pattern_text(patterns, text):
    """English text of the first pattern matching text (None without a match)."""
    for rx, rep, *_ in patterns:
        try:
            m = re.search(rx, text)
        except re.error:
            continue
        if m:
            return re.sub(r"\{=?(\d)\}", lambda g: m.group(int(g.group(1))) or "", rep)
    return None


def check_language(lang, errors):
    """A further language (not de/en) has to match English entry for entry: same keys,
    same patterns in the same order, same placeholders and markup, no German leftovers."""
    err = lambda where, msg: errors.append("%s/%s.json: %s" % (where, lang, msg))  # noqa: E731
    formal = FORMAL.get(lang)

    def common(where, key, value, ref, german, source_for_words, english=None):
        if not isinstance(value, str) or not value.strip():
            err(where, "%r is empty" % key)
            return
        same_text(where, lang, value, ref if english is None else english, german, err)
        if _marks(value) != _marks(ref):
            err(where, "%r placeholders/markup %s != %s" % (key, _marks(value), _marks(ref)))
        bad = _leftovers(lang, value, german, source_for_words)
        if bad:
            err(where, "%r German leftover %s in %r" % (key, bad, value))
        if formal and formal.search(value):
            err(where, "%r formal address in %r" % (key, value))

    # Dashboard phrases: German source, English reference.
    path = os.path.join(SRC, "phrases", lang + ".json")
    if os.path.isfile(path):
        en, tbl = _load(os.path.join(SRC, "phrases", "en.json")), _load(path)
        # phrases/de.json translates English leftovers ("Favorites", "Home"); a further language needs them too.
        de_extra = _load(os.path.join(SRC, "phrases", "de.json")).get("exact", {})
        for k in de_extra:
            if k not in tbl.get("exact", {}):
                err("phrases", "missing %r (de.json: %r)" % (k, de_extra[k]))
        for k in en["exact"]:
            if k not in tbl.get("exact", {}):
                err("phrases", "missing %r (en: %r)" % (k, en["exact"][k]))
        for k, v in tbl.get("exact", {}).items():
            if k in de_extra and k not in en["exact"]:
                if not v.strip():
                    err("phrases", "%r is empty" % k)
                same_text("phrases", lang, v, k, de_extra[k], err)
                continue
            if k not in en["exact"]:
                # Grammar refinement: an exact text an English pattern covers, e.g. the singular
                # "1 entriegelt" → "1 desbloqueada" next to "{1} desbloqueadas" (exact entries win).
                ref = _pattern_text(en.get("patterns", []), k)
                if ref is None:
                    err("phrases", "%r is not in en.json (and no en pattern matches it)" % k)
                else:
                    common("phrases", k, v, ref, k, ref)
                continue
            common("phrases", k, v, en["exact"][k], k, en["exact"][k])
        ep, tp = en.get("patterns", []), tbl.get("patterns", [])
        if [p[0] for p in ep] != [p[0] for p in tp]:
            have = {p[0] for p in tp}
            want = {p[0] for p in ep}
            for rx in [p[0] for p in ep if p[0] not in have]:
                err("phrases", "missing pattern %r" % rx)
            for rx in [p[0] for p in tp if p[0] not in want]:
                err("phrases", "pattern %r is not in en.json" % rx)
            if have == want:
                err("phrases", "patterns not in the order of en.json (the first match wins)")
        enmap = {p[0]: p[1] for p in ep}
        for rx, rep, *_ in tp:
            if rx in enmap:
                common("phrases", rx, rep, enmap[rx], _regex_words(rx), enmap[rx])

    # Studio: English source, German as the complete table.
    path = os.path.join(TR, "panel", lang + ".json")
    if os.path.isfile(path):
        de, tbl = _load(os.path.join(TR, "panel", "de.json")), _load(path)
        en_extra = _load(os.path.join(TR, "panel", "en.json")).get("exact", {})
        want = dict(de["exact"])
        for k in en_extra:
            want.setdefault(k, k)
        for k in want:
            if k not in tbl.get("exact", {}):
                err("panel", "missing %r (de: %r)" % (k, want[k]))
        for k, v in tbl.get("exact", {}).items():
            if k not in want:
                ref = _pattern_text(de.get("patterns", []), k)  # grammar refinement, see phrases
                if ref is None:
                    err("panel", "%r is not in de.json (and no de pattern matches it)" % k)
                elif not v.strip():
                    err("panel", "%r is empty" % k)
                continue
            common("panel", k, v, k, want[k], k)
        dp, tp = de.get("patterns", []), tbl.get("patterns", [])
        if [p[0] for p in dp] != [p[0] for p in tp]:
            err("panel", "patterns differ from de.json (missing, extra or out of order)")
        demap = {p[0]: p[1] for p in dp}
        for rx, rep, *_ in tp:
            if rx in demap:
                common("panel", rx, rep, demap[rx], demap[rx], _regex_words(rx), _regex_english(rx))

    # Dashboard keys and Home Assistant setup: same keys and placeholders as en.json.
    for where, ref_path, de_path in (("dashboard", os.path.join(SRC, "en.json"), os.path.join(SRC, "de.json")),
                                     ("translations", os.path.join(TR, "en.json"), os.path.join(TR, "de.json"))):
        path = os.path.join(os.path.dirname(ref_path), lang + ".json")
        if not os.path.isfile(path):
            err(where, "file missing")
            continue
        ref = dict(_flat(_load(ref_path)))
        de = dict(_flat(_load(de_path)))
        tbl = dict(_flat(_load(path)))
        for k in ref:
            if k not in tbl:
                err(where, "missing %r" % k)
        for k, v in tbl.items():
            if k not in ref:
                err(where, "%r is not in en.json" % k)
                continue
            # HA keeps its own [%key:…%] references as they are.
            german = "" if str(ref[k]).startswith("[%key:") else str(de.get(k, ""))
            common(where, k, v, ref[k], german, str(ref[k]))


def languages():
    """Further languages besides the sources: every phrases/<lang>.json other than de/en."""
    out = set()
    for d in (os.path.join(SRC, "phrases"), os.path.join(TR, "panel")):
        out |= {n[:-5] for n in os.listdir(d) if n.endswith(".json")}
    return sorted(out - {"de", "en"})


def main() -> int:
    errors = []
    with open(os.path.join(SRC, "en.json"), encoding="utf-8") as fh:
        en = json.load(fh)

    used = set()
    for path, line, key, default in call_sites():
        used.add(key)
        if key not in en:
            errors.append("%s:%d  key not in en.json: %r" % (path, line, key))
        elif en[key] != default:
            errors.append(
                "%s:%d  %r default %r != en.json %r"
                % (path, line, key, default, en[key])
            )

    # Keys without a call site in the repo stay allowed: since the YAML template copies were removed
    # (dashboards/templates), these keys serve only templates in users' dashboards that still call
    # window._casoraT (old YAML installs, or Casora templates of older bundles the user edited and the
    # refresh therefore keeps); dropping them would turn those strings English.
    for key in sorted(set(en) - used - LEGACY_KEYS):
        errors.append("en.json: %r is not used at any call site" % key)

    for name in sorted(os.listdir(SRC)):
        if not name.endswith(".json") or name == "en.json":
            continue
        with open(os.path.join(SRC, name), encoding="utf-8") as fh:
            tbl = json.load(fh)
        for key, value in sorted(tbl.items()):
            if key not in en:
                errors.append("%s: %r is not in en.json" % (name, key))
                continue
            if SLOT.findall(en[key]) and set(SLOT.findall(value)) != set(
                SLOT.findall(en[key])
            ):
                errors.append(
                    "%s: %r placeholders %s != en %s"
                    % (name, key, SLOT.findall(value), SLOT.findall(en[key]))
                )

    # Doppelte Schlüssel (z. B. Reste aus dem Zusammenführen): JSON nimmt still den letzten.
    tr_root = os.path.dirname(SRC)
    for dirpath, _d, files in os.walk(tr_root):
        for name in sorted(files):
            if not name.endswith(".json"):
                continue
            path = os.path.join(dirpath, name)

            def dup_hook(pairs, path=path):
                seen = set()
                for k, _v in pairs:
                    if k in seen:
                        errors.append("%s: duplicate key %r" % (os.path.relpath(path, ROOT), k))
                    seen.add(k)
                return dict(pairs)

            with open(path, encoding="utf-8") as fh:
                json.load(fh, object_pairs_hook=dup_hook)

    for lang in languages():
        check_language(lang, errors)

    before = open(OUT, encoding="utf-8").read() if os.path.isfile(OUT) else None
    subprocess.run(
        [sys.executable, os.path.join(ROOT, "tools/build-i18n.py")],
        check=True, capture_output=True,
    )
    if before != open(OUT, encoding="utf-8").read():
        errors.append("casora-i18n.js was stale; rebuilt. Commit the result.")

    for e in errors:
        print(e)
    print("i18ncheck: %d key(s), %d problem(s)" % (len(en), len(errors)))
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
