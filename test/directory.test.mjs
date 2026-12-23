// Directory check data, rules and request guard. Contacts no server.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import data from '../directory-results.json' with {type:'json'};
import board from '../leaderboard-data.json' with {type:'json'};
import sources from '../endpoints.json' with {type:'json'};
import {classify,checkedOn} from '../directory.mjs';
import {guard} from '../directory-guard.mjs';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const ids=['https','challenge','resource_metadata','server_metadata','pkce','refresh_token','registration','policy_links'];

test('the receipt names the released certifier, this collector and the listed servers',()=>{
  assert.equal(data.certifier.version,'1.2.0');
  assert.deepEqual(data.certifier.flags,['--directory-check','--no-badge','--json']);
  assert.ok(readFileSync('fetch-certifier.sh','utf8').includes('sum='+data.certifier.tarballSha256));
  for(const [f,h] of Object.entries(data.certifier.engine)) assert.equal(sha(f),h,f);
  assert.deepEqual(data.observations.map(o=>[o.name,o.url,o.source]),sources.servers.map(s=>[s.name,s.url,s.source]));
  assert.equal(data.checkedOn,'2026-12-24');
  assert.equal(checkedOn('2026-12-23T15:59:59.000Z'),'2026-12-23');
  assert.equal(checkedOn('2026-12-23T16:00:00.000Z'),'2026-12-24');
});
test('every run stayed signed out, spaced and inside public metadata',()=>{
  let prior=-Infinity;
  for(const o of data.observations) {
    assert.deepEqual(o.blocked,[],o.name);
    const posts=o.requests.filter(r=>r.method==='POST'), gets=o.requests.filter(r=>r.method==='GET');
    assert.equal(posts.length+gets.length,o.requests.length);
    assert.ok(gets.length<=6 && gets.every(r=>/\.well-known/.test(r.url)),o.name);
    assert.deepEqual(posts.map(r=>r.rpc),['initialize','server/discover'].slice(0,posts.length),o.name);
    assert.ok(posts.every(r=>r.url===new URL(o.url).href),o.name);
    for(const r of o.requests) {
      const at=Date.parse(r.at);
      assert.ok(at-prior>=data.certifier.limits.intervalMs-2,o.name+' was too fast');
      assert.ok(at>=Date.parse(o.startedAt) && at<=Date.parse(o.finishedAt),o.name);
      prior=at;
    }
  }
});
test('an independent count agrees with each row, the summary and the leaderboard',()=>{
  const seen={ready:0,'not-ready':0,incomplete:0,unreachable:0};
  for(const o of data.observations) {
    assert.deepEqual(o.tool.checks.map(c=>c.id),ids,o.name);
    const n={};
    for(const c of o.tool.checks) n[c.status]=(n[c.status]??0)+1;
    const t=o.tool;
    assert.deepEqual([t.passed,t.failed,t.warnings,t.blocked,t.notApplicable],['pass','fail','warn','blocked','na'].map(s=>n[s]??0),o.name);
    assert.equal(o.directoryReady==='ready',!n.fail && !n.blocked && o.exitCode===0,o.name);
    if(o.directoryReady==='not-ready') assert.ok(n.fail && o.exitCode===1,o.name);
    if(o.directoryReady==='incomplete') assert.ok(!n.fail && o.exitCode===2,o.name);
    seen[o.directoryReady]++;
    const e=board.entries.find(x=>x.url===o.url);
    assert.equal(e.directoryReady,o.directoryReady);
    assert.deepEqual([e.directoryCheck.passed,e.directoryCheck.failed,e.directoryCheck.warnings],[t.passed,t.failed,t.warnings]);
    assert.deepEqual(e.directoryCheck.failedChecks,t.checks.filter(c=>c.status==='fail').map(c=>c.id));
  }
  const s=data.summary;
  assert.deepEqual([s.ready,s.notReady,s.incomplete,s.unreachable],Object.values(seen));
  assert.equal(s.total,30);
  assert.equal(s.ready+s.notReady+s.incomplete+s.unreachable,s.total);
  assert.deepEqual(board.directory.summary,s);
  const answered=data.observations.filter(o=>o.directoryReady!=='unreachable');
  for(const [key,status] of [['failedChecks','fail'],['warningChecks','warn']])
    assert.deepEqual(new Map(s[key].map(x=>[x.id,x.count])),new Map(ids.map(id=>[id,answered.filter(o=>o.tool.checks.some(c=>c.id===id && c.status===status)).length]).filter(x=>x[1])
      .sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0],'en'))));
  assert.deepEqual(data.observations.filter(o=>o.tool.checks.at(-1).status==='pass').map(o=>o.name),['Box']);
  assert.equal(board.directory.sourceSha256,sha('directory-results.json'));
});
test('results separate a failure from no evidence',()=>{
  const row=(status,tool,extra={})=>({requests:[{method:'POST',status,error:null},...(extra.requests??[])],blocked:extra.blocked??[],tool:{ready:false,failed:1,...tool}});
  assert.equal(classify(row(401,{ready:true,failed:0})),'ready');
  assert.equal(classify(row(401,{})),'not-ready');
  assert.equal(classify(row(200,{failed:0})),'incomplete');
  for(const s of [404,410,429,500,503]) assert.equal(classify(row(s,{})),'unreachable');
  assert.equal(classify({...row(null,{}),requests:[{method:'POST',status:null,error:'timeout'}]}),'unreachable');
  assert.equal(classify(row(400,{})),'not-ready');
  assert.equal(classify(row(401,{},{requests:[{method:'GET',status:503,error:null}]})),'incomplete');
  assert.equal(classify(row(401,{},{blocked:[{}]})),'incomplete');
});
test('the guard refuses anything but signed-out public discovery',async()=>{
  const server={url:'https://mcp.example.org/mcp',domains:['example.org']};
  const calls=[]; let trace;
  const ask=guard(server,async u=>{calls.push(u);return new Response('',{status:calls.length===3?429:401})},t=>{trace=t},async()=>{});
  const post=(method,headers)=>({method:'POST',redirect:'manual',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method})});
  const get={method:'GET',redirect:'manual'}, meta='https://mcp.example.org/.well-known/oauth-protected-resource/mcp';
  await assert.rejects(ask(meta,get));
  await assert.rejects(ask(server.url,post('tools/list')));
  await assert.rejects(ask(server.url,post('server/discover')));
  await assert.rejects(ask(server.url,post('initialize',{authorization:'Bearer x'})));
  await assert.rejects(ask('https://mcp.example.org/register',post('initialize')));
  await ask(server.url,post('initialize'));
  await assert.rejects(ask(server.url,post('initialize')));
  await assert.rejects(ask(server.url,post('tools/call')));
  await ask(meta,get);
  for(const u of [meta,'https://mcp.example.org/privacy','https://example.org.example.net/.well-known/openid-configuration','http://mcp.example.org/.well-known/openid-configuration'])
    await assert.rejects(ask(u,get));
  await assert.rejects(ask('https://auth.example.org/.well-known/openid-configuration',{method:'GET',redirect:'follow'}));
  await ask('https://auth.example.org/.well-known/oauth-authorization-server',get);
  await assert.rejects(ask('https://auth.example.org/.well-known/openid-configuration',get),'a 429 stops the run');
  assert.equal(calls.length,3);
  assert.equal(trace.requests.length,3);
  assert.equal(trace.blocked.at(-1).reason,'stopped');
});
