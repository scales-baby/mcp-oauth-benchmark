// Preload for the unmodified certifier in --directory-check mode. It logs each
// request, spaces them out, and lets nothing but public discovery through.
import {setTimeout as sleep} from 'node:timers/promises';
import manifest from './endpoints.json' with {type:'json'};

export const limits={intervalMs:1100,requestMs:10000,endpointMs:85000,maxPosts:2,maxGets:6,retries:0};
const starts=['initialize','server/discover'];
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const metadata=/\/\.well-known\/|(?:^|\/)(?:oauth-)?protected-resource(?:\/|$)/;

export function guard(server,send,publish,delay=sleep) {
  const target=new URL(server.url).href, requests=[], blocked=[], seen=new Set();
  let stopped=false;
  const save=()=>publish({requests,blocked});
  return async (url,opt={})=>{
    const u=new URL(url), method=opt.method??'GET', headers=new Headers(opt.headers);
    const count=m=>requests.filter(r=>r.method===m).length;
    const rpc=method==='POST'?parse(opt.body)?.method:null;
    const allowed=!stopped && opt.redirect==='manual' && u.protocol==='https:' && !u.username && !u.password && !u.port &&
      !['authorization','cookie','origin','mcp-session-id'].some(h=>headers.has(h)) &&
      (method==='POST' ? u.href===target && rpc===starts[count('POST')] && !count('GET') && count('POST')<limits.maxPosts :
        method==='GET' && !opt.body && count('POST')>0 && count('GET')<limits.maxGets && !seen.has(u.href) &&
        metadata.test(u.pathname) && server.domains.some(d=>u.hostname===d || u.hostname.endsWith('.'+d)));
    if(!allowed) {
      blocked.push({method,url:u.origin+u.pathname,reason:stopped?'stopped':'outside_public_discovery'});
      save();
      throw new Error('outside public discovery');
    }
    if(method==='GET') seen.add(u.href);
    if(requests.length) await delay(limits.intervalMs);
    opt.signal?.throwIfAborted();
    const entry={method,...(rpc && {rpc}),url:u.href,at:new Date().toISOString(),status:null,error:null,elapsedMs:0};
    requests.push(entry); save();
    const t=performance.now();
    try {
      const res=await send(url,opt);
      entry.status=res.status;
      if(res.status===429) stopped=true;
      return res;
    } catch(e) {
      const code=e.cause?.code;
      entry.error=opt.signal?.aborted?'timeout':typeof code==='string' && /^[A-Z0-9_]{1,55}$/.test(code)?code:'network_error';
      throw e;
    } finally {
      entry.elapsedMs=Math.round(performance.now()-t); save();
    }
  };
}

if(process.env.DIRECTORY_CHECK==='1') {
  const server=manifest.servers.find(s=>s.url===process.argv[3]);
  if(!server || !process.send || process.argv.slice(4).join(' ')!=='--directory-check --no-badge --json') throw new Error('Only use through collect-directory.mjs');
  globalThis.fetch=guard(server,globalThis.fetch,trace=>process.send({trace}));
}
