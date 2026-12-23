import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import manifest from '../../endpoints.json' with {type:'json'};
process.chdir(fileURLToPath(new URL('../..',import.meta.url)));
// Run `npm run fetch:certifier` first. Contacts no server: fetch is replaced before the CLI loads.
async function run(server,grants=['authorization_code','refresh_token']) {
  assert.ok(existsSync('.certifier-v1.2.0/dist/cli.js'),'Run npm run fetch:certifier first');
  const fake=`const url=${JSON.stringify(server.url)}, origin=new URL(url).origin, prm=origin+'/.well-known/oauth-protected-resource/mcp';
    globalThis.fetch=async(to,opt)=>{
      process.send({sent:[opt.method??'GET',String(to)]});
      if(String(to)===url) return new Response('',{status:401,headers:{'www-authenticate':'Bearer resource_metadata="'+prm+'"'}});
      if(String(to)===prm) return Response.json({resource:url,authorization_servers:[origin]});
      return Response.json({issuer:origin,authorization_endpoint:origin+'/authorize',token_endpoint:origin+'/token',registration_endpoint:origin+'/register',
        grant_types_supported:${JSON.stringify(grants)},response_types_supported:['code'],token_endpoint_auth_methods_supported:['none'],code_challenge_methods_supported:['S256']});
    };`;
  const c=fork('.certifier-v1.2.0/dist/cli.js',['--url',server.url,'--directory-check','--no-badge','--json'],{env:{DIRECTORY_CHECK:'1'},
    execArgv:['--import','data:text/javascript,'+encodeURIComponent(fake),'--import','./directory-guard.mjs'],stdio:['ignore','pipe','inherit','ipc']});
  const sent=[]; let out='', trace;
  c.on('message',m=>{if(m.sent) sent.push(m.sent); if(m.trace) trace=m.trace;});
  c.stdout.on('data',d=>{out+=d});
  const code=await new Promise(ok=>c.once('close',ok));
  return {sent,trace,code,check:JSON.parse(out).directoryCheck};
}
const server=manifest.servers.find(s=>s.name==='Cloudflare'), origin=new URL(server.url).origin;
test('the released CLI sends one initialize and two metadata GETs',async()=>{
  const r=await run(server);
  assert.deepEqual(r.sent,[['POST',server.url],['GET',origin+'/.well-known/oauth-protected-resource/mcp'],['GET',origin+'/.well-known/oauth-authorization-server']]);
  assert.equal(r.code,0);
  assert.equal(r.check.ready,true);
  assert.deepEqual(r.trace.blocked,[]);
});
test('a missing refresh grant fails the directory check',async()=>{
  const r=await run(server,['authorization_code']);
  assert.equal(r.code,1);
  assert.deepEqual(r.check.checks.filter(c=>c.status==='fail').map(c=>c.id),['refresh_token']);
});
