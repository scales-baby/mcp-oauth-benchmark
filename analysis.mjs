// Reduce signed-out observations. Do not use the full verdict: omitted
// operations in a restricted run have no bearing on a public server.
export const profile = {
  id:'public-discovery-v1',
  conditions:[
    'CLI oauth.challenge passes on the signed-out 401',
    'CLI oauth.resource_metadata passes',
    'CLI oauth.server_metadata passes',
    'CLI oauth.pkce_advertised passes',
    'HTTPS DCR endpoint or CIMD with token auth method none is advertised'
  ],
  denominator:'Endpoints returning HTTP 401 to initialize. Public starts and transport errors are separate.',
  interpretation:'Five green signals, including no warnings on the four selected CLI checks. This is a benchmark convention. Sign-in, enforcement, registration and directory approval are untested.'
};
export const links={
  checker:'https://nest.scales.baby/mcp-checker/',
  badge:'https://nest.scales.baby/api/mcp-badge',
  claude:'https://claude.com/docs/connectors/building/authentication',
  chatgpt:'https://developers.openai.com/plugins/build/auth',
  mcp:'https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization',
  rfc9728:'https://www.rfc-editor.org/rfc/rfc9728.html',
  rfc8414:'https://www.rfc-editor.org/rfc/rfc8414.html',
  cors:'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS'
};
export function evaluate(o) {
  const first=o.requests[0], cli=o.cli??{}, a=o.authorization, r=o.resource;
  const gated=first.status===401;
  const mode=gated?'challenge':o.hello?.initialized?'public_start':'unresolved';
  const done=kind=>o.requests.some(e=>e.kind===kind && e.status && !e.error);
  const observation=(key,active)=>active?cli[key]??'unavailable':'not_tested';
  const automatic=a? a.dcr || (a.cimd && a.authMethodNone) : null;
  const checks={
    https:observation('transport.https',!!first.status),
    noRedirect:observation('transport.no_redirect',!!first.status && !(first.status>=300 && first.status<400)),
    challenge:observation('oauth.challenge',gated),
    resourceMetadata:observation('oauth.resource_metadata',done('resource') && !o.exclusions.some(x=>x.startsWith('resource_'))),
    issuerMetadata:observation('oauth.server_metadata',done('authorization') && !o.exclusions.some(x=>x.startsWith('authorization_'))),
    pkce:observation('oauth.pkce_advertised',!!a),
    dcrAdvertised:a?.dcr??null, cimdAdvertised:a?.cimd??null, publicRegistrationAdvertised:automatic,
    registration:observation('oauth.registration',!!a),
    pkceEnforcement:'not_tested', dcrCreation:'not_tested', corsPreflight:'not_tested', originComparison:'not_tested',
    claudeLogin:'not_tested', chatgptLogin:'not_tested'
  };
  const flags=[checks.challenge,checks.resourceMetadata,checks.issuerMetadata,checks.pkce];
  const incomplete=!o.cli || !!o.executionError || !!o.exclusions.length || o.requests.some(e=>e.error||e.status===429||e.status>=500);
  const score=gated && !incomplete && a && r && flags.every(x=>['pass','warn','fail'].includes(x))
    ? flags.filter(x=>x==='pass').length+Number(automatic) : null;
  const core = gated && !incomplete && a && r ? r.resourceMatches && r.firstIssuerHttps &&
    a.issuerMatches && a.authorizationEndpointHttps && a.tokenEndpointHttps &&
    a.responseTypeCode && a.authorizationCode!==false && a.pkceS256 : null;
  const gaps=[];
  if(mode==='unresolved') gaps.push(first.status?'http_'+first.status:'no_answer');
  if(gated && !incomplete) {
    if(o.hello?.pointer!=='https') gaps.push('pointer');
    if(!r && done('resource')) gaps.push('resource_unreadable');
    if(r && !r.resourceMatches) gaps.push('resource_mismatch');
    if(r && !r.firstIssuerHttps) gaps.push('issuer_missing');
    if(r?.authorizationServerCount>1) gaps.push('multiple_issuers');
    if(!a && done('authorization')) gaps.push('issuer_unreadable');
    if(a) {
      if(!a.issuerMatches) gaps.push('issuer_mismatch');
      if(!a.authorizationEndpointHttps || !a.tokenEndpointHttps || !a.responseTypeCode || a.authorizationCode===false) gaps.push('authorization_code');
      if(!a.authMethodNone) gaps.push('public_client');
      if(!automatic) gaps.push('registration');
      if(!a.refreshToken) gaps.push('refresh');
      if(!a.pkceS256) gaps.push('s256');
      else if(checks.pkce==='warn') gaps.push('pkce_extra');
    }
  }
  const outcome=mode!=='challenge'?mode:incomplete?'incomplete':score===5?'pass':
    flags.includes('fail')?'discovery_gap':score===null?'incomplete':'review';
  return {mode,outcome,score,core,checks,gaps};
}
export function summarize(rows) {
  const count=f=>rows.filter(f).length;
  const all=rows.flatMap(o=>o.requests);
  const histogram=keys=>Object.fromEntries([...new Set(keys)].sort().map(x=>[x,keys.filter(y=>x===y).length]));
  const gaps=rows.filter(r=>r.analysis.mode==='challenge' && r.analysis.score!==null).flatMap(r=>r.analysis.gaps);
  const frequencies=Object.entries(histogram(gaps)).map(([id,count])=>({id,count})).sort((a,b)=>b.count-a.count);
  return {total:rows.length,initialStatuses:histogram(rows.map(r=>r.requests[0].status??'no_answer')),
    initializations:all.filter(x=>x.kind==='initialize').length,metadataGets:all.filter(x=>x.method==='GET').length,
    challenged:count(r=>r.analysis.mode==='challenge'),publicStarts:count(r=>r.analysis.mode==='public_start'),
    unresolved:count(r=>r.analysis.mode==='unresolved'),strictPass:count(r=>r.analysis.outcome==='pass'),
    fullyScored:count(r=>r.analysis.score!==null),coreDiscovery:count(r=>r.analysis.core===true),outcomes:histogram(rows.map(r=>r.analysis.outcome)),
    inChallengeCohort:{
      pointer:count(r=>r.analysis.mode==='challenge' && r.hello?.pointer==='https'),
      viaHeader:count(r=>r.analysis.mode==='challenge' && r.resource?.via==='challenge'),
      resourceDocument:count(r=>r.analysis.mode==='challenge' && r.resource),
      issuerDocument:count(r=>r.analysis.mode==='challenge' && r.authorization),
      s256:count(r=>r.analysis.mode==='challenge' && r.authorization?.pkceS256),
      dcr:count(r=>r.analysis.mode==='challenge' && r.authorization?.dcr),
      cimd:count(r=>r.analysis.mode==='challenge' && r.authorization?.cimd),
      automatic:count(r=>r.analysis.mode==='challenge' && r.analysis.checks.publicRegistrationAdvertised),
      review:count(r=>r.analysis.outcome==='review'),
      incomplete:count(r=>r.analysis.outcome==='incomplete'),
      failedRows:count(r=>r.analysis.outcome==='discovery_gap')
    },gapFrequencies:frequencies, signInsTested:0};
}
