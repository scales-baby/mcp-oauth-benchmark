// Public interoperability subset. Nothing reaches the network without an exact
// match to the first initialize or a metadata location in the discovery chain.
import {setTimeout as sleep} from 'node:timers/promises';

export const limits = {
  intervalMs: 1100, requestMs: 10000, endpointMs: 85000,
  maxInitializations: 1, maxMetadataGets: 6, maxBytes: 524288, retries: 0
};
const parse = s => { try {return JSON.parse(s)} catch {return null} };
const object = d => d && typeof d === 'object' && !Array.isArray(d);
const https = s => {
  if (typeof s !== 'string' || !URL.canParse(s)) return null;
  const u = new URL(s);
  return u.protocol === 'https:' && !u.username && !u.password ? u : null;
};
function inScope(u, domains) {
  return u && !u.port && !u.search && !u.hash &&
    domains.some(d => u.hostname === d || u.hostname.endsWith('.'+d));
}
function rpc(text) {
  const whole = parse(text);
  if (whole?.jsonrpc === '2.0') return whole;
  for (const evt of text.split(/\r?\n\r?\n/)) {
    const data = evt.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
    const msg = parse(data);
    if (msg?.id === 1) return msg;
  }
  return null;
}
async function read(res, isInitial) {
  if (!res.body) return '';
  const stream = res.body.getReader(), decoder = new TextDecoder();
  let raw = '', size = 0;
  try {
    while (true) {
      const {done,value} = await stream.read();
      if (done) return raw + decoder.decode();
      size += value.byteLength;
      if (size > limits.maxBytes) throw new Error('body_limit');
      raw += decoder.decode(value, {stream:true});
      if (isInitial && /\n\r?\n/.test(raw) && rpc(raw)) return raw;
    }
  } finally { stream.cancel().catch(()=>{}); }
}
function cors(h) {
  const v = h.get('access-control-allow-origin');
  return {allowOrigin: v === null || v === '*' || v === 'null' ? v : 'specific',
    exposesChallenge: /(?:^|,)\s*www-authenticate\s*(?:,|$)/i.test(h.get('access-control-expose-headers') || '')};
}
function initialFacts(raw, response, state, target) {
  const msg = rpc(raw), h = response.headers.get('www-authenticate') ?? '';
  const bearer = /\bbearer\b/i.test(h);
  const m = h.match(/\bresource_metadata="([^"]*)"/i) ?? h.match(/\bresource_metadata=([^\s,"]+)/i);
  const pointer = bearer && m ? https(m[1]) : null;
  const initialized = response.ok && object(msg?.result);
  state.hello = {initialized, rpcError: Number.isInteger(msg?.error?.code) ? msg.error.code : null,
    bearer, pointer: pointer ? 'https' : bearer && m ? 'invalid' : 'absent'};
  if (response.status !== 401 && !initialized) return;
  const wellKnown = target.origin + '/.well-known/oauth-protected-resource';
  if (pointer && response.status === 401) state.resources.set(pointer.href,'challenge');
  const route = target.pathname.replace(/\/$/,'');
  if (route && !state.resources.has(wellKnown+route)) state.resources.set(wellKnown+route,'path');
  if (!state.resources.has(wellKnown)) state.resources.set(wellKnown,'root');
}
function resourceFacts(d, state, target, server, via) {
  const list = Array.isArray(d.authorization_servers) ? d.authorization_servers : [];
  const as = https(list[0]);
  const exact = d.resource === server.url || (target.pathname==='/' && !target.search && d.resource===target.href);
  state.resource = {via, resourcePresent: typeof d.resource==='string', resourceMatches:exact,
    authorizationServerCount:list.length, firstIssuerHttps:!!as};
  if (!as) return;
  state.issuer = as;
  const tail = as.pathname.replace(/\/$/,'');
  state.servers.set(as.origin + '/.well-known/oauth-authorization-server' + tail, 'rfc8414');
  state.servers.set(as.origin + '/.well-known/openid-configuration' + tail, 'oidc');
  if (tail) state.servers.set(as.origin + tail + '/.well-known/openid-configuration', 'oidc_path');
}
function issuerFacts(d, state, via) {
  const offers = (k,v) => Array.isArray(d[k]) && d[k].includes(v);
  state.authorization = {via,
    issuerMatches:typeof d.issuer === 'string' && d.issuer.replace(/\/$/,'')===state.issuer.href.replace(/\/$/,''),
    authorizationEndpointHttps: !!https(d.authorization_endpoint), tokenEndpointHttps: !!https(d.token_endpoint),
    responseTypeCode:offers('response_types_supported','code'),
    authorizationCode: d.grant_types_supported===undefined ? null : offers('grant_types_supported','authorization_code'),
    refreshToken:offers('grant_types_supported','refresh_token'),
    pkceS256:offers('code_challenge_methods_supported','S256'),
    dcr:!!https(d.registration_endpoint), cimd:d.client_id_metadata_document_supported===true,
    authMethodNone:offers('token_endpoint_auth_methods_supported','none'),
    privateKeyJwt:offers('token_endpoint_auth_methods_supported','private_key_jwt')};
}
export function transport(server, send, publish, delay=sleep) {
  const target = new URL(server.url), seen = new Set();
  const state = {resources:new Map(), servers:new Map(), hello:null, resource:null, authorization:null};
  const requests = [], exclusions = new Set();
  let stopped = false;
  const save = () => publish({requests, exclusions:[...exclusions], hello:state.hello, resource:state.resource, authorization:state.authorization});
  const deny = () => {throw new Error('outside public discovery')};
  return async (url, opt={}) => {
    const u = https(url), headers = new Headers(opt.headers);
    if (!u || stopped || opt.redirect!=='manual' || headers.has('authorization') || headers.has('cookie') ||
        headers.has('origin') || headers.has('mcp-session-id') || seen.has(u.href)) deny();
    let kind, via;
    if (opt.method==='POST') {
      const b=parse(opt.body);
      if (requests.length || u.href!==target.href || b?.method!=='initialize' || b.jsonrpc!=='2.0' || b.id!==1 ||
          b.params?.protocolVersion!=='2025-11-25' || b.params.clientInfo?.name!=='mcp-connector-certifier' ||
          b.params.clientInfo.version!=='1.0.0' || JSON.stringify(b.params.capabilities)!=='{}') deny();
      kind='initialize'; via='documented';
    } else if (opt.method==='GET' && !opt.body && headers.get('accept')==='application/json' && requests.length<=limits.maxMetadataGets) {
      if (!state.resource && state.resources.has(u.href)) {
        kind='resource'; via=state.resources.get(u.href);
      } else if (!state.authorization && state.servers.has(u.href)) {
        kind='authorization'; via=state.servers.get(u.href);
      } else deny();
      if (!inScope(u,server.domains) || (kind==='resource' &&
          !/(?:^|\/)oauth-protected-resource(?:\/|$)|(?:^|\/)protected-resource(?:\/|$)/.test(u.pathname))) {
        exclusions.add(kind+'_'+via); save(); deny();
      }
    } else deny();
    seen.add(u.href);
    if (requests.length) await delay(limits.intervalMs);
    opt.signal?.throwIfAborted();
    const entry={kind, via, method:opt.method, at:new Date().toISOString(), status:null};
    requests.push(entry); save();
    const t = performance.now();
    try {
      const res = await send(url,opt);
      entry.status=res.status;
      entry.cors=cors(res.headers);
      if (res.status===429 || res.status>=500) stopped=true;
      const raw = await read(res.clone(),kind==='initialize');
      if (kind==='initialize') initialFacts(raw,res,state,target);
      else if (res.status===200) {
        const d = parse(raw);
        entry.jsonObject = !!object(d);
        if (entry.jsonObject) {
          if (kind==='resource') resourceFacts(d,state,target,server,via);
          else issuerFacts(d,state,via);
        }
      }
      return res;
    } catch(e) {
      stopped=true;
      const code = e.cause?.code;
      entry.error=opt.signal?.aborted || e.name==='TimeoutError' ? 'timeout' :
        e.message==='body_limit' ? 'body_limit' : typeof code==='string' && /^[A-Z0-9_]{1,55}$/.test(code) ? code : 'network_error';
      throw e;
    } finally {
      entry.elapsedMs=Math.round(performance.now()-t); save();
    }
  };
}
