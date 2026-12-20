#!/bin/bash
# Built files = committed files a builder under tools/ writes from its source. Rebuilds them all, then lists every one
# that differs from HEAD (changed, new or removed) and exits 1. Run on a clean checkout (the gate copy is one).
#   bash dev/qa/check-built-files.sh
cd "$(dirname "$0")/../.." || exit 2
CC=custom_components/casora
PY="uv run --python 3.14"
YAML=(uv run --python 3.14 --with "pyyaml>=6,<7" python)  # pin keeps yaml.safe_dump output stable
OUTPUTS=(
  dashboards/casora/button_card_templates.json  # build-templates.py may write its source back
  $CC/panel/casora-templates.json $CC/panel/umbenennung.json
  $CC/scripts/casora-i18n.js $CC/scripts/i18n
  $CC/panel/casora-panel-i18n.js $CC/panel/i18n
  $CC/studio_schema.py
  $CC/theme_nebel.yaml $CC/theme_salbei.yaml $CC/theme_marine.yaml $CC/theme_daemmerung.yaml $CC/theme_farbe.yaml
)
{ python3 tools/build-templates.py \
  && python3 tools/build-i18n.py \
  && $PY tools/build-panel-i18n.py \
  && node tools/build-studio-schema.mjs \
  && "${YAML[@]}" tools/build-nebel-theme.py \
  && "${YAML[@]}" tools/build-color-themes.py \
  ; } >/dev/null || { echo "a builder failed" >&2; exit 2; }
stale=$(git status --porcelain --untracked-files=all -- "${OUTPUTS[@]}")
[ -z "$stale" ] && { echo "Built files are current"; exit 0; }
echo "$stale"
echo "These Built files do not match HEAD: rebuild them with the builders this script runs and commit."
exit 1
