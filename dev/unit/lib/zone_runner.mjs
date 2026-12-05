// Runs a test file once per time zone, each in its own process (the zone must be set before any Date is made).
// Use at the top of the test: `if (await runPerZone(import.meta.url, ZONES, 'name')) process.exit(0);`.
// In the child, CASORA_ZONE_CHILD holds the zone (and TZ is set), the call returns false and the test goes on.
// parallel: all zones side by side (faster; only for tests that stay small in memory, a test that makes
// a new Intl formatter per call takes about 2 GB per process).
import { spawn } from 'node:child_process';

export async function runPerZone(testUrl, zones, name, { parallel = false } = {}) {
  if (process.env.CASORA_ZONE_CHILD) return false;
  const one = (tz) => new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [new URL(testUrl).pathname], { env: { ...process.env, TZ: tz, CASORA_ZONE_CHILD: tz }, stdio: 'inherit' });
    p.on('exit', (code, sig) => (code === 0 ? resolve() : reject(new Error(name + ' failed in ' + tz + ' (exit ' + code + ' ' + sig + ')'))));
  });
  // CASORA_ZONES_SERIAL=1 (set by dev/qa/unit-tests.sh, which already runs tests side by side): one zone at a time.
  if (parallel && !process.env.CASORA_ZONES_SERIAL) await Promise.all(zones.map(one));
  else for (const tz of zones) await one(tz);
  console.log(name + ': ok (' + zones.join(', ') + ')');
  return true;
}

// The hourly instants of 2026 (a day of slack each side, at :30 so half-hour zones are covered) the difference tests
// walk: every hour in March, April, October and November (the clock changes of Amsterdam, New York and Sydney all
// fall there), every 6th hour in the other months.
export function sampleInstants() {
  const HOUR = 3600e3, out = [];
  const from = Date.UTC(2026, 0, 1) - 24 * HOUR, to = Date.UTC(2027, 0, 1) + 24 * HOUR;
  for (let t = from, i = 0; t < to; t += HOUR, i++) {
    const month = new Date(t).getUTCMonth();   // 0-based
    if ([2, 3, 9, 10].includes(month) || i % 6 === 0) out.push(t + 30 * 60e3);
  }
  return out;
}
// Whether an instant of sampleInstants is one of the every-6th-hour ones (the rest are the hourly ones of the clock-change months).
export const isSixthHour = (t) => Math.round((t - 30 * 60e3 - (Date.UTC(2026, 0, 1) - 24 * 3600e3)) / 3600e3) % 6 === 0;
// Whether a clock change of the process's zone lies within 30 hours of the instant.
export const nearClockChange = (t) => new Date(t - 30 * 3600e3).getTimezoneOffset() !== new Date(t + 30 * 3600e3).getTimezoneOffset();
