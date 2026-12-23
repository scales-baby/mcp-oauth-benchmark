import test from 'node:test';
import assert from 'node:assert/strict';
import {transport} from '../policy.mjs';
const server={url:'https://mcp.example.org/mcp',domains:['example.org']};
const prm='https://mcp.example.org/.well-known/oauth-protected-resource/mcp';
const as='https://auth.example.org/.well-known/oauth-authorization-server';
const body=JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{capabilities:{},protocolVersion:'2025-11-25',clientInfo:{name:'mcp-connector-certifier',version:'1.0.0'}}});
const init={method:'POST',body,redirect:'manual'};
const get={method:'GET',headers:{accept:'application/json'},redirect:'manual'};
function mock(replies) {
  const calls=[];
  const obj={calls};
  obj.ask=transport(server,async url=>{calls.push(url);return replies.shift()},trace=>obj.trace=trace,async()=>{});
  return obj;
}
test('one initialize, two allowed discovery GETs, no side effects or sensitive strings',async()=>{
  const ctx=mock([new Response('test-marker-431 text',{status:401,headers:{'www-authenticate':'Bearer resource_metadata="'+prm+'"','set-cookie':'test-marker-431'}}),
    Response.json({resource:server.url,authorization_servers:['https://auth.example.org']}),
    Response.json({issuer:'https://auth.example.org',code_challenge_methods_supported:['S256'],registration_endpoint:'https://auth.example.org/register'})]);
  await assert.rejects(ctx.ask(server.url,{...init,headers:{authorization:'Bearer test-marker-431'}}));
  await assert.rejects(ctx.ask(server.url,{...init,body:'{}'}));
  await ctx.ask(server.url,init);
  await assert.rejects(ctx.ask(server.url,init));
  await assert.rejects(ctx.ask(as,get));
  await assert.rejects(ctx.ask('https://mcp.example.org/privacy',get));
  await ctx.ask(prm,get); await ctx.ask(as,get);
  await assert.rejects(ctx.ask(as,get));
  await assert.rejects(ctx.ask('https://auth.example.org/register',init));
  assert.deepEqual(ctx.calls,[server.url,prm,as]);
  assert.equal(ctx.trace.authorization.pkceS256,true);
  assert.equal(ctx.trace.authorization.dcr,true);
  assert.ok(!JSON.stringify(ctx.trace).includes('test-marker-431'));
});
test('unrelated issuers, credentialed URLs, redirects and rate limits are out of scope',async()=>{
  for(const issuer of ['https://example.org.example.net','https://127.0.0.1','https://test-marker-431@auth.example.org']) {
    const ctx=mock([new Response('',{status:401}),Response.json({resource:server.url,authorization_servers:[issuer]})]);
    await ctx.ask(server.url,init);await ctx.ask(prm,get);
    await assert.rejects(ctx.ask(new URL(issuer).origin+'/.well-known/oauth-authorization-server',get));
    assert.equal(ctx.calls.length,2);
  }
  for (const status of [302,403,404,405,429,503]) {
    const ctx=mock([new Response('',{status})]);
    await ctx.ask(server.url,init);
    await assert.rejects(ctx.ask(prm,get));
    assert.equal(ctx.calls.length,1);
  }
});
test('server-sent events are recognized and a 429 stops fallback discovery',async()=>{
  const ctx=mock([new Response('data: {"jsonrpc":"2.0","id":1,"result":{}}\n\n'),new Response('',{status:429})]);
  await ctx.ask(server.url,init); await ctx.ask(prm,get);
  assert.equal(ctx.trace.hello.initialized,true);
  await assert.rejects(ctx.ask(prm.slice(0,-4),get));
  assert.equal(ctx.calls.length,2);
});
