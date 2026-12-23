import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import data from '../benchmark-results.json' with {type:'json'};
import board from '../leaderboard-data.json' with {type:'json'};
import sources from '../endpoints.json' with {type:'json'};
import {evaluate} from '../analysis.mjs';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const rows=data.observations;
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
test('receipt matches the pinned collector, documented endpoint set and measured times',()=>{
  for(const [f,h] of Object.entries(data.certifier.engine)) assert.equal(sha(f),h);
  assert.equal(sha('endpoints.json'),data.certifier.hashes['endpoints.json']);
  assert.ok(rows.length>=25 && rows.length<=30);
  assert.deepEqual(rows.map(r=>[r.name,r.url,r.source]),sources.servers.map(r=>[r.name,r.url,r.source]));
  assert.equal(new Set(rows.map(o=>o.url)).size,rows.length);
  let prior=-Infinity;
  for (const o of rows) {
    assert.ok(o.source.startsWith('https://') && o.url.startsWith('https://'));
    assert.equal(o.requests.filter(r=>r.method==='POST').length,1);
    assert.equal(o.requests[0].via,'documented');
    assert.ok(o.requests.slice(1).every(r=>r.method==='GET' && ['resource','authorization'].includes(r.kind)));
    assert.ok(o.requests.length<=7);
    for(const r of o.requests) {
      assert.ok(r.status || r.error || o.executionError);
      const ms=Date.parse(r.at);
      assert.ok(ms>=Date.parse(o.startedAt) && ms<=Date.parse(o.finishedAt));
      assert.ok(ms-prior>=data.certifier.limits.intervalMs-2);
      prior=ms;
    }
  }
});
test('independent five-point tally agrees with every published row and totals',()=>{
  let green=0,scored=0;
  const challenges=rows.filter(r=>r.requests[0].status===401);
  assert.equal(challenges.length,data.summary.challenged);
  for (const r of rows) {
    const a=r.authorization;
    const complete=challenges.includes(r) && !!a && !!r.resource && !r.exclusions.length && !r.executionError && !r.requests.some(x=>x.error || x.status>=500 || x.status===429);
    if(!complete){assert.equal(r.analysis.score,null);continue;}
    const pts=['challenge','resource_metadata','server_metadata','pkce_advertised'].filter(k=>r.cli['oauth.'+k]==='pass').length + Number(a.dcr || (a.authMethodNone && a.cimd));
    assert.equal(r.analysis.score,pts);
    scored++;
    if (pts===5) green++;
  }
  assert.equal(data.summary.strictPass,green);
  assert.equal(data.summary.fullyScored,scored);
  assert.equal(data.summary.inChallengeCohort.s256,challenges.filter(o=>o.authorization?.pkceS256).length);
  assert.equal(data.summary.inChallengeCohort.dcr,challenges.filter(o=>o.authorization?.dcr).length);
  const observed=challenges.filter(o=>o.analysis.score!==null);
  const tally={public_client:o=>!o.authorization.authMethodNone,registration:o=>!o.authorization.dcr && !(o.authorization.cimd && o.authorization.authMethodNone),
    refresh:o=>!o.authorization.refreshToken,resource_mismatch:o=>!o.resource.resourceMatches,pkce_extra:o=>o.authorization.pkceS256 && o.cli['oauth.pkce_advertised']==='warn'};
  for(const [id,p] of Object.entries(tally)) {
    assert.equal(data.summary.gapFrequencies.find(g=>g.id===id)?.count??0,observed.filter(p).length);
  }
});
test('one-to-one leaderboard, no untested login, CORS or registration claims',()=>{
  assert.equal(board.sourceSha256,sha('benchmark-results.json'));
  assert.equal(rows.length,board.entries.length);
  for(const r of rows) {
    const entry=board.entries.find(e=>e.url===r.url);
    assert.equal(entry.score,r.analysis.score);
    assert.equal(entry.outcome,r.analysis.outcome);
    assert.equal(entry.http,r.requests[0].status);
    assert.equal(entry.dcr,r.authorization?.dcr??null);
    for(const k of ['pkceEnforcement','dcrCreation','corsPreflight','originComparison','claudeLogin','chatgptLogin'])
      assert.equal(r.analysis.checks[k],'not_tested');
  }
});
test('transport errors, incomplete lookups and HTTP 405 cannot score',()=>{
  const base=rows.find(o=>o.analysis.score===5);
  assert.ok(base);
  for (const first of [{status:405},{status:null,error:'timeout'},{status:404}]) {
    const a=evaluate({...base,requests:[first],resource:null,authorization:null,hello:null});
    assert.equal(a.score,null);
    assert.equal(a.checks.issuerMetadata,'not_tested');
    assert.equal(a.mode,'unresolved');
  }
  assert.equal(evaluate({...base,exclusions:['resource_challenge']}).score,null);
  assert.equal(evaluate({...base,executionError:'cli_error'}).score,null);
  assert.equal(evaluate({...base,cli:null}).score,null);
});
test('every example patch parses as JSON and the report states the headline',()=>{
  const report=readFileSync('STATE-OF-REMOTE-MCP-2026.md','utf8');
  const samples=[...report.matchAll(/`{3}json\n([\s\S]*?)\n`{3}/g)];
  const withExample=['public_client','registration','pkce_extra','refresh','resource_mismatch'];
  assert.equal(samples.length,data.summary.gapFrequencies.slice(0,5).filter(g=>withExample.includes(g.id)).length);
  for(const ex of samples) assert.ok(JSON.parse(ex[1]));
  assert.ok(report.includes(data.summary.strictPass+' of '+data.summary.challenged));
  for(const s of [report,JSON.stringify(board),JSON.stringify(data)]) assert.doesNotMatch(s,/\u2014|Bearer [a-zA-Z0-9_-]{8,}|set-cookie|mcp-session-id|\b(?:access|refresh)_token"\s*:/i);
});
