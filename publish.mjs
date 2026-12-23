import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {evaluate,summarize,profile,links} from './analysis.mjs';
import {report,readmeSummary,chart} from './writing.mjs';
import {classify,directoryEntry,directoryProfile,directoryTable,checkedOn,summarizeDirectory,tally} from './directory.mjs';
import assert from 'node:assert/strict';
import manifest from './endpoints.json' with {type:'json'};

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const arg=process.argv[2], verify=arg==='--check';
if (arg && !verify && !/^\.run-[a-z0-9-]+\/observations\.json$/.test(arg)) throw new Error('Expected a collected observations.json file');
const json = o=>JSON.stringify(o,null,2)+'\n';
const digest = value=>createHash('sha256').update(value).digest('hex');
const snapshot='benchmark-results.json', directorySnapshot='directory-results.json';
// A .run-directory-* run replaces the directory results. Any other run replaces the OAuth scores.
const fresh=arg && !verify?arg:null, freshDirectory=fresh?.startsWith('.run-directory-');
const input=JSON.parse(readFileSync(fresh && !freshDirectory?fresh:snapshot,'utf8'));
const directoryInput=JSON.parse(readFileSync(freshDirectory?fresh:directorySnapshot,'utf8'));
const {startedAt,finishedAt,verifiedOn,certifier}=input;
assert.equal(certifier.hashes['endpoints.json'],digest(readFileSync('endpoints.json')));
assert.equal(verifiedOn,manifest.verifiedOn);
assert.equal(input.observations.length,manifest.servers.length);
const observations=input.observations.map(({analysis:discard,...o},i)=>{
  const {url,name,source}=manifest.servers[i];
  assert.deepEqual([o.name,o.url,o.source],[name,url,source]);
  assert.equal(o.requests[0].kind,'initialize');
  assert.equal(o.requests.filter(e=>e.method==='POST').length,1);
  assert.ok(o.requests.slice(1).every(e=>e.method==='GET' && ['resource','authorization'].includes(e.kind)));
  assert.ok(o.requests.length<=1+certifier.limits.maxMetadataGets);
  return {...o,analysis:evaluate(o)};
});
assert.equal(observations[0].startedAt,startedAt);
assert.equal(observations.at(-1).finishedAt,finishedAt);
const summary=summarize(observations);
const metadata={
  schemaVersion:1,startedAt,finishedAt,verifiedOn,certifier,profile,links,summary,
  interpretation:{
    cli:'Exact selected CLI statuses before scope correction. Filtered operations can cause artificial failures here. Use analysis.checks for measured outcomes.',
    checks:'Only checks supported by live observations. registration is an untested DCR operation or a CIMD metadata indication. Null means unknown or unscored.',
    core:'Resource matches, first issuer is HTTPS, issuer identity and HTTPS URLs match certifier rules, code is offered, authorization_code is listed if grants are explicit, S256 is advertised. Only complete 401 chains count.',
    gapFrequencies:'Overlapping criteria among fully scored challenges. Sorted by count, then ID. Review items include optional metadata.',
    cors:'No Origin or OPTIONS request. allowOrigin is the observed header: null for absent, * for wildcard, specific for other origins, the string null for a literal null. exposesChallenge checks for the explicit WWW-Authenticate name.',
    traffic:'Unmodified CLI with a restricted fetch adapter. One initialize and bounded discovery GETs. No tokens, client registration, tool calls or login. No redirects or retries.'
  }
};
const result={...metadata,observations};

const {certifier:dc}=directoryInput;
assert.equal(dc.engine['endpoints.json'],digest(readFileSync('endpoints.json')));
assert.equal(directoryInput.observations.length,manifest.servers.length);
const directoryRows=directoryInput.observations.map(({directoryReady:discard,...o},i)=>{
  const {url,name,source}=manifest.servers[i];
  assert.deepEqual([o.name,o.url,o.source],[name,url,source]);
  const {checks,...counts}=o.tool;
  assert.deepEqual(counts,tally(checks),name+' counts');
  assert.equal(o.exitCode,counts.failed?1:counts.ready?0:2,name+' exit code');
  return {...o,directoryReady:classify(o)};
});
const directory={
  schemaVersion:1,checkedOn:checkedOn(directoryInput.startedAt),timeZone:'UTC+8',startedAt:directoryInput.startedAt,finishedAt:directoryInput.finishedAt,
  certifier:dc,profile:directoryProfile,summary:summarizeDirectory(directoryRows),
  interpretation:{
    tool:'Counts, statuses and details exactly as certifier v1.2.0 printed them. A detail can quote a public metadata value.',
    blocked:'Requests our guard refused to send. Different from tool.blocked, which counts checks the certifier could not run.',
    traffic:'The unmodified release with a guard around fetch. One signed-out initialize, one server/discover if that gets no 401, redirect or MCP result, then public metadata GETs. No sign-in, client registration, tool calls, redirects or retries.'
  },
  observations:directoryRows
};
const leaderboard={
  schemaVersion:1,asOf:finishedAt,certifierVersion:certifier.version,commit:certifier.commit,profile,links,summary,
  sourceSha256:digest(json(result)),
  directory:{checkedOn:directory.checkedOn,timeZone:directory.timeZone,certifierVersion:dc.version,commit:dc.commit,profile:directoryProfile,
    summary:directory.summary,sourceSha256:digest(json(directory))},
  entries:observations.map(({name,url,source,startedAt,requests,analysis:a,authorization,exclusions})=>({
    id:new URL(url).hostname, name,url,source,checkedAt:startedAt,
    http:requests[0].status, error:requests[0].error??null, outcome:a.outcome, score:a.score, maxScore:5,
    coreDiscovery:a.core, resource:a.checks.resourceMetadata,issuer:a.checks.issuerMetadata,
    s256:authorization?.pkceS256??null,dcr:authorization?.dcr??null,cimd:authorization?.cimd??null,
    allowOrigin:requests[0].cors?.allowOrigin??null, gaps:a.gaps, exclusions,
    ...directoryEntry(directoryRows.find(d=>d.url===url))
  })).sort((x,y)=>(y.score??-1)-(x.score??-1) || x.id.localeCompare(y.id,'en'))
};
assert.equal(new Set(leaderboard.entries.map(e=>e.id)).size,observations.length);
const files={
  [snapshot]:json(result),
  [directorySnapshot]:json(directory),
  'leaderboard-data.json':json(leaderboard),
  'STATE-OF-REMOTE-MCP-2026.md':report(result,directory),
  'findings.html':chart(result)
};
// Checksums cover the outputs plus the inputs that produced them.
const inputs=['endpoints.json','collect.mjs','policy.mjs','public-only.mjs','collect-directory.mjs','directory-guard.mjs'];
files['SHA256SUMS']=[...Object.entries(files),...inputs.map(f=>[f,readFileSync(f)])].map(([path,data])=>digest(data)+'  '+path+'\n').join('');
let readme=readFileSync('README.md','utf8');
for(const [name,text] of [['summary',readmeSummary(result,directory)],['directory',directoryTable(directory)]]) {
  const block=new RegExp(`(<!-- ${name}:start -->\\n)[\\s\\S]*?(\\n<!-- ${name}:end -->)`);
  assert.match(readme,block);
  readme=readme.replace(block,(_,start,end)=>start+text+end);
}
files['README.md']=readme;
for (const [path,data] of Object.entries(files)) {
  assert.doesNotMatch(data,/\u2014|\bundefined\b|Bearer [\w.-]{12,}|[?&](?:token|key|api_key|secret)=/i);
  if(verify) assert.equal(readFileSync(path,'utf8'),data,path+' changed');
  else writeFileSync(path,data);
}
console.log(verify?'Offline replay matches every file.':'Published local files.',summary,directory.summary);
