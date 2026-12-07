// Puts casora-core.js's blinds summary and its one "is this blind open" rule on a window object, cut out of core at
// its markers. For tests that load 34-security-covers.js, which asks that rule instead of keeping one of its own.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const core = fs.readFileSync(new URL('../../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');

export function loadCoverRule(w) {
  const a = core.indexOf('  window.casoraCoverSummary = function');
  const b = core.indexOf('  // The words for a summary', a);
  assert.ok(a > 0 && b > a, 'casoraCoverSummary … "The words for a summary" in casora-core.js');
  new Function('window', core.slice(a, b))(w);
}
