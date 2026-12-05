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
  if (parallel) await Promise.all(zones.map(one));
  else for (const tz of zones) await one(tz);
  console.log(name + ': ok (' + zones.join(', ') + ')');
  return true;
}
