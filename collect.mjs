import {fork, execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, existsSync, writeFileSync, readFileSync, renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {limits} from './policy.mjs';
import manifest from './endpoints.json' with {type:'json'};

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
if (process.argv.length!==3 || !/^--run=[a-z0-9-]{1,40}$/.test(process.argv[2])) throw new Error('Choose an unused --run=label');
const dir='.run-'+process.argv[2].slice(6);
const commit='097236a1aa8919606adc57c74c06c6d9757fd068';
const cli='.certifier/dist/cli.js';
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const hashes = {
  'endpoints.json':'cfb5efeb7ff8440d691dcb71b6b4d5cc952b69d783a37aed08885eb72cc0ed2c',
  [cli]:'7129e4c2efd81b3f334c3628056c3f80ee83bbde3953361dee62185ebe524938',
  '.certifier/dist/certifier.js':'29b5a283b7730ec7fb3930ebf96790e8e49f8e0f8174ba0cde8da7644d54037d',
  '.certifier/dist/rules.js':'c407aac1ae1dc818da704e4e2a82b67979d2dd155549f326a9c9c17edb3fc570'
};
for (const [file,digest] of Object.entries(hashes)) if (hash(file)!==digest) throw new Error('Unexpected input '+file);
if(execFileSync('git',['-C','.certifier','rev-parse','HEAD'],{encoding:'utf8'}).trim()!==commit) throw new Error('Wrong commit');
if(new Set(manifest.servers.map(s=>new URL(s.url).href)).size!==manifest.servers.length) throw new Error('Duplicate endpoint');
const env={LANG:'C', TZ:'UTC'};
const version=execFileSync(process.execPath,[cli,'--version'],{encoding:'utf8',env}).trim();
if (version!=='1.0.0') throw new Error('Wrong version');
const json = obj => JSON.stringify(obj,null,2)+'\n';
const inputs={version,commit,node:process.version,hashes,limits,flags:['--no-register','--no-calls'],
  engine:Object.fromEntries(['collect.mjs','policy.mjs','public-only.mjs'].map(f=>[f,hash(f)]))};
if (!existsSync(dir)) {
  mkdirSync(dir);
  writeFileSync(dir+'/inputs.json',json(inputs),{flag:'wx'});
}
if(readFileSync(dir+'/inputs.json','utf8')!==json(inputs)) throw new Error('Cannot mix measurement versions');
async function measure(s, index) {
  const base=dir+'/'+String(index+1).padStart(2,'0');
  const path=base+'.json';
  if (existsSync(path)) return JSON.parse(readFileSync(path,'utf8'));
  // Write before starting so an interrupted run cannot retry an ambiguous request.
  if (existsSync(base+'.started')) throw new Error('Unfinished measurement. Do not retry '+s.name);
  await sleep(limits.intervalMs);
  const startedAt=new Date().toISOString();
  writeFileSync(base+'.started',startedAt,{flag:'wx'});
  const child=fork(cli,['--url',s.url,...inputs.flags,'--json','memory.json'],{
    execArgv:['--import','./public-only.mjs'],env,stdio:['ignore','ignore','ignore','ipc']});
  let trace=null, result=null;
  child.on('message',m=>{if(m.trace)trace=m.trace; if(m.cli)result=m.cli;});
  const timer=setTimeout(()=>child.kill('SIGKILL'),limits.endpointMs);
  const code=await new Promise((ok,fail)=>{child.on('exit',ok);child.on('error',fail)});
  clearTimeout(timer);
  if (!trace?.requests?.length) throw new Error('CLI failed before measurement for '+s.name);
  if (result && result.version!==version) throw new Error('Version changed');
  const data={name:s.name,url:s.url,source:s.source,startedAt,finishedAt:new Date().toISOString(),
    ...trace,cli:result?.statuses??null,executionError:result?null:code===null?'endpoint_timeout':'cli_error'};
  writeFileSync(path+'.tmp',json(data)); renameSync(path+'.tmp',path);
  console.log(index+1,s.name,trace.requests.map(e=>e.via+'='+(e.error??e.status)).join(' '),trace.exclusions.join(' '),result?'':'CLI error');
  return data;
}
const observations=[];
for(const [index,s] of manifest.servers.entries()) {
  const row=await measure(s,index);
  if(row.url!==s.url) throw new Error('Endpoint mismatch');
  observations.push(row);
}
const record={startedAt:observations[0].startedAt,finishedAt:observations.at(-1).finishedAt,verifiedOn:manifest.verifiedOn,
  certifier:{repository:'https://github.com/scales-baby/mcp-connector-certifier',...inputs}, observations};
writeFileSync(dir+'/observations.json',json(record));
console.log(dir+'/observations.json');
