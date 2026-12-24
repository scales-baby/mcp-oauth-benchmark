// Run the published certifier once per listed server with --directory-check.
// One server at a time, no retries. Contacts all 30 servers.
import {fork,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {limits} from './directory-guard.mjs';
import manifest from './endpoints.json' with {type:'json'};

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
if(process.argv.length!==3 || !/^--run=[a-z0-9-]{1,40}$/.test(process.argv[2])) throw new Error('Choose an unused --run=label');
const dir='.run-directory-'+process.argv[2].slice(6);
const cli='.certifier-v1.2.0/dist/cli.js';
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const json=o=>JSON.stringify(o,null,2)+'\n';
const hashes={
  'dist/cli.js':'a37221aa5e67702d0014fe67c2a40f17893b490be4f0a63f20f6174498de49f5',
  'dist/certifier.js':'f4987aad86d61b78447c600b887c2cf9281c7bc2a8407a5af01d4e882fe91b3b',
  'dist/directory.js':'0f45de10a1f18764d4ba030f66450a11046e707f18db30a735e1bfc6e237a704',
  'dist/discovery.js':'f4e3978192c5c4309fe87d9af29b8214acdaea2b9dd9c100fa00a2ffd6b9b9f2',
  'dist/rules.js':'577736982af72569c12e1d02ce0e0af9dff25a0bbdcf8e012917115d88d3a578'
};
for(const [f,want] of Object.entries(hashes)) if(hash('.certifier-v1.2.0/'+f)!==want) throw new Error('Unexpected certifier file '+f);
const env={LANG:'C',TZ:'UTC'};
const version=execFileSync(process.execPath,[cli,'--version'],{encoding:'utf8',env}).trim();
if(version!=='1.2.0') throw new Error('Wrong version');
const flags=['--directory-check','--no-badge','--json'];
const certifier={
  repository:'https://github.com/scales-baby/mcp-connector-certifier',version,commit:'7abd9e6f3ac4981e4cde25ee650a440111f5ac90',
  tarball:'https://github.com/scales-baby/mcp-connector-certifier/releases/download/v1.2.0/mcp-connector-certifier-1.2.0.tgz',
  tarballSha256:'22191a512b9cb4aabda3c96bdd222ab6f9af00372689ed832f6210fb8a32838c',
  hashes,flags,node:process.version,limits,
  engine:Object.fromEntries(['endpoints.json','collect-directory.mjs','directory-guard.mjs'].map(f=>[f,hash(f)]))
};
mkdirSync(dir,{recursive:true});
if(!existsSync(dir+'/inputs.json')) writeFileSync(dir+'/inputs.json',json(certifier));
if(readFileSync(dir+'/inputs.json','utf8')!==json(certifier)) throw new Error('Cannot mix measurement versions');

async function measure(s,i) {
  const base=dir+'/'+String(i+1).padStart(2,'0'), path=base+'.json';
  if(existsSync(path)) return JSON.parse(readFileSync(path,'utf8'));
  // Write before starting, so an interrupted run cannot repeat a request.
  if(existsSync(base+'.started')) throw new Error('Unfinished measurement. Do not retry '+s.name);
  await sleep(limits.intervalMs);
  const startedAt=new Date().toISOString();
  writeFileSync(base+'.started',startedAt,{flag:'wx'});
  const child=fork(cli,['--url',s.url,...flags],{execArgv:['--import','./directory-guard.mjs'],env:{...env,DIRECTORY_CHECK:'1'},stdio:['ignore','pipe','inherit','ipc']});
  let trace=null, out='';
  child.on('message',m=>{trace=m.trace??trace});
  child.stdout.setEncoding('utf8').on('data',d=>{out+=d});
  const timer=setTimeout(()=>child.kill('SIGKILL'),limits.endpointMs);
  const exitCode=await new Promise((ok,fail)=>{child.on('close',ok);child.on('error',fail)});
  clearTimeout(timer);
  if(!trace?.requests.length || ![0,1,2].includes(exitCode)) throw new Error('No result for '+s.name);
  const report=JSON.parse(out);
  if(report.version!==version) throw new Error('Version changed');
  const {checks,...counts}=report.directoryCheck;
  const row={name:s.name,url:s.url,source:s.source,startedAt,finishedAt:new Date().toISOString(),exitCode,...trace,
    tool:{...counts,checks:checks.map(({id,status,detail})=>({id,status,detail}))}};
  writeFileSync(path+'.tmp',json(row)); renameSync(path+'.tmp',path);
  console.log(i+1,s.name,'exit',exitCode,trace.requests.map(r=>r.error??r.status).join('/'),trace.blocked.length?'BLOCKED '+JSON.stringify(trace.blocked):'');
  return row;
}
const observations=[];
for(const [i,s] of manifest.servers.entries()) observations.push(await measure(s,i));
writeFileSync(dir+'/observations.json',json({startedAt:observations[0].startedAt,finishedAt:observations.at(-1).finishedAt,certifier,observations}));
console.log(dir+'/observations.json');
