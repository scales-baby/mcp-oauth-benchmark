import test from 'node:test';
import {fork} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import manifest from '../../endpoints.json' with {type:'json'};

process.chdir(fileURLToPath(new URL('../..',import.meta.url)));
// Run `npm run build:cli` first. Contacts no server: fetch is replaced before the CLI loads.
test('pinned CLI only emits a public discovery trace and selected checks',async()=>{
  assert.ok(existsSync('.certifier/dist/cli.js'),'Run npm run build:cli first');
  const url=manifest.servers[0].url;
  const simulated = `
    const url='${url}';
    const origin=new URL(url).origin;
    const prm=origin+'/.well-known/oauth-protected-resource/mcp';
    globalThis.fetch=async (location,options)=>{
      process.send({sent:location});
      if(location===url) return new Response('',{status:401,headers:{'www-authenticate':'Bearer resource_metadata="'+prm+'"'}});
      if(location===prm) return Response.json({resource:url,authorization_servers:[origin]});
      return Response.json({issuer:origin,authorization_endpoint:origin+'/authorize',token_endpoint:origin+'/token',
        grant_types_supported:['authorization_code','refresh_token'],response_types_supported:['code'],
        token_endpoint_auth_methods_supported:['none'],code_challenge_methods_supported:['S256'],registration_endpoint:origin+'/register'});
    };`;
  const c=fork('.certifier/dist/cli.js',['--url',url,'--no-register','--no-calls','--json','memory.json'],{
    env:{},execArgv:['--import','data:text/javascript,'+encodeURIComponent(simulated),'--import','./public-only.mjs'],stdio:['ignore','ignore','inherit','ipc']});
  const sent=[];
  let cli;
  c.on('message',m=>{if(m.sent) sent.push(m.sent);if(m.cli) cli=m.cli;});
  await new Promise(ok=>c.once('close',ok));
  const base=new URL(url).origin;
  assert.deepEqual(sent,[url,base+'/.well-known/oauth-protected-resource/mcp',base+'/.well-known/oauth-authorization-server']);
  assert.equal(cli?.statuses['oauth.challenge'],'pass');
  assert.equal(cli?.statuses['oauth.server_metadata'],'pass');
  assert.equal(cli?.statuses['oauth.registration'],'blocked');
  assert.equal(existsSync('memory.json'),false);
});
