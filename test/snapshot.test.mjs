// Checksums, schema and README checks. Reads local files only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const read=f=>readFileSync(f,'utf8');
const data=JSON.parse(read('benchmark-results.json'));
const board=JSON.parse(read('leaderboard-data.json'));
const readme=read('README.md');

const bool=v=>typeof v==='boolean';
const string=v=>typeof v==='string' && v.length>0;
const count=v=>Number.isInteger(v) && v>=0;
const maybe=f=>v=>v===null || f(v);
const oneOf=(...x)=>v=>x.includes(v);
const list=f=>v=>Array.isArray(v) && v.every(f);
const time=v=>string(v) && new Date(v).toISOString()===v;
const url=v=>string(v) && URL.canParse(v) && new URL(v).protocol==='https:' && !new URL(v).username;
const status=oneOf('pass','warn','fail','blocked','na','unavailable','not_tested');
const outcome=oneOf('pass','review','discovery_gap','incomplete','public_start','unresolved');
const directoryReady=oneOf('ready','not-ready','incomplete','unreachable');
const checkIds=['https','challenge','resource_metadata','server_metadata','pkce','refresh_token','registration','policy_links'];
const checkId=oneOf(...checkIds);
function shape(value,spec,where) {
  assert.ok(value && typeof value==='object',where+' is not an object');
  assert.deepEqual(Object.keys(value).sort(),Object.keys(spec).sort(),where+' has different fields');
  for(const [key,ok] of Object.entries(spec)) assert.ok(ok(value[key]),`${where}.${key} is ${JSON.stringify(value[key])}`);
}

test('every file matches SHA256SUMS',()=>{
  const lines=read('SHA256SUMS').trim().split('\n').map(l=>l.split('  '));
  assert.deepEqual(lines.map(l=>l[1]).sort(),['STATE-OF-REMOTE-MCP-2026.md','benchmark-results.json','collect-directory.mjs','collect.mjs',
    'directory-guard.mjs','directory-results.json','endpoints.json',
    'findings.html','leaderboard-data.json','policy.mjs','public-only.mjs'].sort());
  for(const [digest,file] of lines) assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),digest,file);
});

test('replaying the stored observations gives the published files',()=>{
  assert.match(execFileSync(process.execPath,['publish.mjs','--check'],{encoding:'utf8'}),/^Offline replay matches every file\./);
});

test('leaderboard entries match the schema',()=>{
  assert.equal(board.schemaVersion,1);
  assert.ok(time(board.asOf));
  for(const e of board.entries) {
    shape(e,{id:string,name:string,url,source:url,checkedAt:time,http:maybe(count),error:maybe(string),outcome,
      score:maybe(oneOf(0,1,2,3,4,5)),maxScore:oneOf(5),coreDiscovery:maybe(bool),resource:status,issuer:status,
      s256:maybe(bool),dcr:maybe(bool),cimd:maybe(bool),allowOrigin:maybe(oneOf('*','null','specific')),
      gaps:list(string),exclusions:list(string),directoryReady,directoryCheck:v=>!!v},e.name);
    shape(e.directoryCheck,{checkedOn:oneOf('2026-12-24'),checkedAt:time,passed:count,failed:count,warnings:count,blocked:count,notApplicable:count,
      failedChecks:list(checkId),warningChecks:list(checkId),blockedChecks:list(checkId)},e.name+' directoryCheck');
    assert.equal(e.outcome==='pass',e.score===5,e.name);
    if(e.http!==401) assert.equal(e.score,null,e.name+' was scored without a 401');
  }
});

test('observations match the schema',()=>{
  assert.equal(data.schemaVersion,1);
  for(const o of data.observations) {
    for(const r of o.requests) {
      const {cors,jsonObject,error,...base}=r;
      shape(base,{kind:oneOf('initialize','resource','authorization'),via:string,method:oneOf('GET','POST'),at:time,status:maybe(count),elapsedMs:count},o.name+' request');
      if(cors) shape(cors,{allowOrigin:maybe(oneOf('*','null','specific')),exposesChallenge:bool},o.name+' cors');
      assert.ok(jsonObject===undefined || bool(jsonObject));
      assert.ok(error===undefined || string(error));
    }
    if(o.resource) shape(o.resource,{via:string,resourcePresent:bool,resourceMatches:bool,authorizationServerCount:count,firstIssuerHttps:bool},o.name+' resource');
    if(o.authorization) shape(o.authorization,{via:string,issuerMatches:bool,authorizationEndpointHttps:bool,tokenEndpointHttps:bool,responseTypeCode:bool,
      authorizationCode:maybe(bool),refreshToken:bool,pkceS256:bool,dcr:bool,cimd:bool,authMethodNone:bool,privateKeyJwt:bool},o.name+' authorization');
    const {score,mode,core}=o.analysis;
    assert.ok(maybe(count)(score) && maybe(bool)(core) && oneOf('challenge','public_start','unresolved')(mode),o.name);
  }
});

test('README rows and headline counts match the leaderboard data',()=>{
  const cells=line=>line.split('|').slice(1,-1).map(s=>s.trim());
  const table=readme.slice(readme.indexOf('| Server | Score |')).split('\n').filter(l=>l.startsWith('| [')).map(cells);
  assert.equal(table.length,board.entries.length);
  const yn=v=>v===null?'n/a':v?'yes':'no';
  for(const e of board.entries) {
    const row=table.filter(r=>r[0].startsWith(`[${e.name}](${e.source})`));
    assert.equal(row.length,1,e.name);
    assert.deepEqual(row[0].slice(1,8),[e.score===null?'Not scored':e.score+'/5','`'+e.directoryReady+'`',
      [e.directoryCheck.passed,e.directoryCheck.failed,e.directoryCheck.warnings].join(' / '),String(e.http??e.error),yn(e.s256),yn(e.dcr),yn(e.cimd)],e.name);
    assert.equal(row[0][0].includes('Built by us'),e.name==='Nest',e.name);
  }
  const asked=board.entries.filter(e=>e.http===401);
  assert.ok(readme.includes(`| Asked for sign-in with a 401 | ${asked.length} of ${board.entries.length} |`));
  assert.ok(readme.includes(`discovery checks** | **${asked.filter(e=>e.score===5).length} of ${asked.length}** |`));
  assert.ok(readme.includes(`| Listed PKCE S256 | ${asked.filter(e=>e.s256).length} of ${asked.length} |`));
  assert.ok(readme.includes(`readiness check** | **${board.entries.filter(e=>e.directoryReady==='ready').length} of ${board.entries.length}** |`));
});

test('local links in the docs resolve and no file holds a token or an em dash',()=>{
  for(const doc of ['README.md','CONTRIBUTING.md','STATE-OF-REMOTE-MCP-2026.md'])
    for(const [,target] of read(doc).matchAll(/\]\((?!https:)([^)#]+)[^)]*\)/g)) assert.ok(readFileSync(target).length,doc+' links to '+target);
  const files=readdirSync('.',{recursive:true,withFileTypes:true})
    .filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).replaceAll('\\','/').replace(/^\.\//,''))
    .filter(f=>!/^(?:\.git|\.certifier(?:-v[\d.]+)?|\.run-[^/]+|node_modules)\//.test(f) && !f.endsWith('.DS_Store'));
  assert.ok(files.length>=15);
  for(const f of files) assert.doesNotMatch(read(f),/\u2014|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|sk-[A-Za-z0-9_-]{20,}|eyJ[\w-]{20,}\.|-----BEGIN [A-Z ]*PRIVATE KEY/,f);
});
