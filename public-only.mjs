// Preload for the pinned CLI. Return only check IDs and statuses to the parent.
// The upstream JSON and arbitrary server text are never written to disk.
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {transport} from './policy.mjs';
import manifest from './endpoints.json' with {type:'json'};
const target = manifest.servers.find(s=>s.url===process.argv[3]);
if (!target || !process.send || process.argv.slice(4).join(' ')!=='--no-register --no-calls --json memory.json') {
  throw new Error('Only use through collect.mjs');
}
globalThis.fetch = transport(target,globalThis.fetch,trace=>process.send({trace}));
const keep = new Set(['transport.https','transport.no_redirect','oauth.challenge','oauth.resource_metadata',
  'oauth.server_metadata','oauth.pkce_advertised','oauth.registration']);
fs.writeFileSync = (file,raw) => {
  if (file!=='memory.json') throw new Error('Unexpected file');
  const report=JSON.parse(raw);
  const statuses=Object.fromEntries(report.results.filter(x=>keep.has(x.id)).map(x=>[x.id,x.status]));
  process.send({cli:{version:report.version, statuses}});
};
syncBuiltinESMExports();
