import {counts} from './directory.mjs';
const md=s=>s.trim().replaceAll('~',String.fromCharCode(96))+'\n';
const label={
  public_client:'Public client method absent',
  registration:'No advertised automatic client setup',
  pkce_extra:'Both S256 and plain listed',
  refresh:'Refresh grant absent',
  resource_mismatch:'Resource URL differs from the submitted URL',
  pointer:'No HTTPS discovery pointer',
  resource_unreadable:'Resource document unavailable',
  issuer_unreadable:'Issuer document unavailable',
  issuer_missing:'No HTTPS issuer',
  issuer_mismatch:'Issuer identifier mismatch',
  multiple_issuers:'More than one issuer',
  authorization_code:'Incomplete code flow metadata',
  s256:'S256 absent'
};
const action={
  public_client:`**Issuer warning.** Issuer metadata did not list ~none~. A client with its own credentials may still work. For an issuer that already supports public authorization-code clients with PKCE, include that method alongside every other method actually supported.

~~~json
{ "token_endpoint_auth_methods_supported": ["none", "client_secret_basic"] }
~~~`,
  registration:`**Setup choice.** We saw neither a usable dynamic client registration (DCR) URL nor a public Client ID Metadata Document (CIMD) route. Existing client IDs are invisible to this check. If you already validate client metadata documents and public clients, publish both fields. Otherwise document how to obtain a preconfigured client.

~~~json
{
  "client_id_metadata_document_supported": true,
  "token_endpoint_auth_methods_supported": ["none"]
}
~~~`,
  pkce_extra:`**PKCE warning.** These issuers advertised S256 alongside ~plain~. Clients can still select S256. For a deployment that has migrated to S256 only, align the issuer configuration and its published list. No verifier exchange was attempted.

~~~json
{ "code_challenge_methods_supported": ["S256"] }
~~~`,
  refresh:`**Session continuity.** The issuer did not list ~refresh_token~. This says nothing about whether an individual connection can renew. If the issuer supports refresh and rotation, describe the grant in the metadata. Otherwise explain when the user will need to sign in again.

~~~json
{ "grant_types_supported": ["authorization_code", "refresh_token"] }
~~~`,
  resource_mismatch:`**Certifier failure.** The declared resource differed from the configured MCP URL. Check the canonical resource with the issuer and client before changing it. A provider may deliberately use a shared audience. For a path-specific resource, return this at ~https://mcp.example.com/.well-known/oauth-protected-resource/mcp~ and use the same identifier in the client and audience policy.

~~~json
{
  "resource": "https://mcp.example.com/mcp",
  "authorization_servers": ["https://auth.example.com"]
}
~~~`
};
const outcome={pass:'5/5',review:'Review',incomplete:'Incomplete',discovery_gap:'Gap',public_start:'Public start',unresolved:'Unresolved'};
const yn=x=>x==null?'n/a':x?'yes':'no';
const pct=(x,n)=>n?(x*100/n).toFixed(1)+'%':'n/a';
const headline=(s)=>`${s.strictPass} of ${s.challenged}`;
const names=rows=>rows.map(r=>r.name).join(', ')||'none';
function tableRow(o) {
  const {requests,analysis:a,authorization:d}=o;
  const statuses=requests.map(r=>r.error||r.status||'unknown').join(' / ');
  const acao=requests[0].cors?.allowOrigin;
  const score=a.score===null?outcome[a.outcome]:a.score+'/5';
  const note=a.gaps.length?a.gaps.map(g=>label[g]||g.replace('http_','HTTP ').replace('_',' ')).join(', '):
    a.outcome==='incomplete'?'Filtered or interrupted':a.outcome==='public_start'?'Initialized signed out':'All five';
  return `| [${o.name}](${o.source}) | ${statuses} | ${yn(d?.pkceS256)} | ${yn(d?.dcr)} | ${yn(d?.cimd)} | ${!requests[0].cors?'n/a':acao==='*'?'wildcard':acao??'absent'} | ${score} | ${note} |`;
}
function gapSections(data) {
  return data.summary.gapFrequencies.slice(0,5).map(({id,count},i)=>{
    const rows=data.observations.filter(r=>r.analysis.score!==null && r.analysis.gaps.includes(id));
    return `### ${i+1}. ${label[id]||id} (${count} of ${data.summary.fullyScored})

${names(rows)}.

${action[id]||'Review the corresponding document against the linked MCP discovery rules before making a change.'}`;
  }).join('\n\n');
}
export function report(data,directory){
  const {summary:s,certifier:c,observations:rows,links:l}=data;
  const h=s.inChallengeCohort;
  const nest=rows.find(r=>r.name==='Nest');
  const by=k=>rows.filter(r=>r.analysis.outcome===k);
  const first=rows.filter(r=>r.analysis.mode==='challenge' && r.authorization?.dcr && r.authorization?.cimd).length;
  const noRoute=rows.filter(r=>r.analysis.mode==='challenge' && r.analysis.checks.publicRegistrationAdvertised===false);
  const held=by('incomplete').map(o=>`- **${o.name}** used ~${o.url}~. ${o.exclusions.includes('resource_challenge')?'The advertised metadata URL fell outside the collection policy. The standard path returned JSON, but its resource differed from the configured URL. The header target remains unverified.':'A complete trace was unavailable.'} No score.`).join('\n');
  const unresolved=by('unresolved').map(o=>`- **${o.name}** returned ${o.requests[0].error || 'HTTP '+o.requests[0].status} at [its documented URL](${o.source}) ~${o.url}~. We stopped there. One observation cannot distinguish a route change, gateway behavior or a transient response.`).join('\n');
  const cors=rows.filter(o=>o.requests[0].cors?.allowOrigin!=null).length;
  return md(`# State of Remote MCP OAuth 2026

**${data.finishedAt.slice(0,10)} · ${s.total} documented URLs · Signed-out discovery · [Dataset](benchmark-results.json) · [Reproduce](README.md)**

**${headline(s)} servers that challenged the client met all five discovery criteria (${pct(s.strictPass,s.challenged)}).**

PKCE was easy to find. ${h.s256} of ${s.challenged} issuer documents listed S256. Client setup was less consistent. ${h.automatic} advertised an automatic registration route. The rest may require a client ID from the provider.

We build Nest and maintain the [certifier](${c.repository}/tree/${c.commit}). Nest used the same profile and scored **${nest.analysis.score??'unscored'}${nest.analysis.score===null?'':'/5'}**. ${nest.authorization?.dcr?'Its issuer advertised dynamic registration. ':''}We did not create a client.

**Directory readiness is a separate run.** On ${directory.checkedOn} (${directory.timeZone}) we ran certifier v${directory.certifier.version} with ~--directory-check~ against the same URLs, and ${directory.summary.ready} of ${directory.summary.total} came back ready. The results and limits are in the [README](README.md#directory-readiness). Everything below describes the earlier OAuth run only.

## What can a signed-out client learn?

| Observation | Count | What it tells a maintainer |
| --- | ---: | --- |
| MCP requests returning 401 | ${s.challenged}/${s.total} | The server asked for authentication at initialization. |
| HTTPS pointer in the 401 | ${h.pointer}/${s.challenged} | The challenge named a metadata location. |
| Resource JSON obtained from that pointer | ${h.viaHeader}/${s.challenged} | Fallback documents are counted separately in the data. |
| Issuer JSON obtained | ${h.issuerDocument}/${s.challenged} | The first issuer published readable metadata. |
| S256 advertised | ${h.s256}/${s.challenged} | The client can see the required PKCE method. |
| DCR endpoint advertised | ${h.dcr}/${s.challenged} | A prospective registration URL was present. |
| CIMD flag set | ${h.cimd}/${s.challenged} | ${first} also advertised DCR. These counts overlap. |
| Resource identity, issuer, code flow and S256 confirmed | ${s.coreDiscovery}/${s.challenged} | Core discovery allowed warnings and preconfigured clients. |
| Five green signals | ${s.strictPass}/${s.challenged} | ${h.review} had review items, ${h.failedRows} had a failed discovery check and ${h.incomplete} had incomplete evidence. |

[Claude](${l.claude}) and [ChatGPT](${l.chatgpt}) both document S256 and support multiple ways to identify a client, including preconfigured clients. The public documents cannot show whether a given client ID, callback, consent screen, token exchange or protected tool actually works. **The end-to-end pass rate for either client is unknown.** No account signed in.

**Before debugging PKCE, check how the client gets an ID.** For ${names(noRoute)}, we found neither a dynamic client registration (DCR) endpoint nor the usual public Client ID Metadata Document (CIMD) configuration. Check the provider’s setup guide for preconfigured credentials.

## Scoring and exceptions

One point each for a passing certifier challenge, protected resource document, issuer document and PKCE advertisement. A fifth point requires either an HTTPS ~registration_endpoint~ or both CIMD fields (~client_id_metadata_document_supported: true~ and ~none~ in ~token_endpoint_auth_methods_supported~). A warning costs that point. These are our criteria. Neither vendor issues this score.

The first four checks are ~oauth.challenge~, ~oauth.resource_metadata~, ~oauth.server_metadata~ and ~oauth.pkce_advertised~ in [v${c.version}](${c.repository}/blob/${c.commit}/src/certifier.ts). The issuer check covers matching identity, HTTPS authorization and token URLs, the code response type and applicable grants. It warns about absent refresh and public-client methods. The PKCE check warns when ~plain~ is also listed. The fifth criterion reads the declarations directly because registration was disabled.

Of ${s.total} initializations, ${s.challenged} returned 401. We could score ${s.fullyScored} of those, with ${s.strictPass}/${s.fullyScored} fully green. The headline keeps incomplete 401s in the denominator. No endpoint received zero for an untested operation.

- **${names(by('public_start'))}** returned an MCP result without a login. Tools can have their own sign-in requirements. These ${s.publicStarts} public starts are outside the 401 cohort.
${unresolved}
${held}

## Five most common reasons to look closer

Counts overlap across the ${s.fullyScored} fully scored challenges. Only ${h.failedRows} had a hard failure on the four CLI checks. The other items are warnings or client setup choices. The 404 is a separate transport result. The fragments below are examples for a server you maintain. Publish only capabilities the implementation supports and retain other supported methods. All but the resource example belong in the issuer metadata.

${gapSections(data)}

## Every observation

The provider names link to first-party instructions. HTTP codes follow request order, starting with ~initialize~. After a public start the last two codes can both be resource lookups. The [per-request log](benchmark-results.json) identifies the role of every request. DCR and CIMD indicate metadata only. The origin column summarizes ~Access-Control-Allow-Origin~ on the first response.

| Server and source | HTTP sequence | S256 | DCR | CIMD | Origin | Profile | Detail |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows.slice().sort((a,b)=>a.name.localeCompare(b.name,'en')).map(tableRow).join('\n')}

${cors} of ${s.total} initial responses included an allow-origin header without an Origin request header. We did not send a second initialization or an OPTIONS preflight. This cannot establish [browser CORS behavior](${l.cors}). No CORS signal affects the score.

## Reproduce the snapshot

We chose one publicly documented HTTP URL per service, including the US endpoint for Intercom and US1 for Datadog. This is a convenience sample from one network and one time window. It does not estimate the ecosystem. We excluded private connection strings and account-specific URLs. The [source manifest](endpoints.json) records the exact URL and documentation for each selection.

- **Window** from ${data.startedAt} to ${data.finishedAt}, UTC. Node ${c.node}. [Certifier commit ${c.commit.slice(0,12)}](${c.repository}/commit/${c.commit}).
- **Traffic** totaled ${s.initializations} ordinary ~initialize~ POSTs using MCP ~2025-11-25~ and ${s.metadataGets} public discovery GETs. One process at a time, at least ${c.limits.intervalMs} ms between requests. Each CLI request had a ${c.limits.requestMs/1000}-second budget including the metadata delay. We followed no redirects, tried no alternate MCP paths and made no retries.
- **Discovery** followed the [MCP flow](${l.mcp}) for [protected resources](${l.rfc9728}) and [issuer metadata](${l.rfc8414}), with OpenID discovery fallback. Only the first issuer was considered. We kept to the configured vendor domains and allowed metadata paths. Filters and errors appear in the JSON.
- **Scope** excluded credentials, registration, tool calls, token tests, malformed inputs and sign-in. We used the actual CLI with a network filter. Its aggregate exit verdict includes intentionally omitted checks and has no role in this benchmark. Use ~analysis.checks~ for observed statuses. A CLI registration pass can reflect CIMD metadata alone.
- **Privacy** retained public source URLs, timing, status codes and selected protocol facts. No raw bodies, cookies, session identifiers or access tokens are included.

Run ~node publish.mjs --check~ for an offline replay. The [runbook](README.md) includes the pinned build, test suite and collection procedure. [Leaderboard JSON](leaderboard-data.json) has one entry per documented URL and keeps unknown scores null.

## Check your own server

Paste the public MCP URL into the [Nest MCP Checker](${l.checker}). Its 100-point checklist covers a different set of checks. To link a README to the checker, embed this [badge](${l.badge}).

~~~markdown
[![Checked with Nest MCP Checker](${l.badge})](${l.checker})
~~~

The badge endpoint serves an SVG. A displayed score is supplied by the maintainer. Loading the image does not rerun the check. Recheck after each change and date any published score.
`);
}

// Summary block for the top of README.md, so its numbers cannot drift from the data.
export function readmeSummary({summary:s,observations:rows},directory) {
  const h=s.inChallengeCohort;
  const order=['pass','review','discovery_gap','incomplete','public_start','unresolved'];
  const sorted=rows.slice().sort((x,y)=>(y.analysis.score??-1)-(x.analysis.score??-1) ||
    order.indexOf(x.analysis.outcome)-order.indexOf(y.analysis.outcome) || x.name.localeCompare(y.name,'en'));
  const why={public_start:'Starts without sign-in'};
  const seen={public_client:'Does not list public clients (`none`)',registration:'No automatic client setup listed',
    pkce_extra:'Also lists `plain`',refresh:'No `refresh_token` grant listed',resource_mismatch:'Resource URL differs from the one we used',no_answer:'No answer'};
  const line=({name,url,source,requests,exclusions,analysis:a,authorization:d})=>{
    why.incomplete=exclusions.length?'Our request filter blocked a metadata link, so no score':'Metadata lookup did not complete, so no score';
    const note=a.gaps.map(g=>seen[g]||label[g]||g.replace('http_','HTTP ')).join('. ')||why[a.outcome]||'';
    const d2=directory.observations.find(o=>o.url===url);
    return `| [${name}](${source})${name==='Nest'?' (**Built by us**)':''} | ${a.score===null?'Not scored':a.score+'/5'} | \`${d2.directoryReady}\` | ${counts(d2.tool)} | ${requests[0].status??requests[0].error} | ${yn(d?.pkceS256)} | ${yn(d?.dcr)} | ${yn(d?.cimd)} | ${note} |`;
  };
  return `| Result | Servers |
| --- | ---: |
| Asked for sign-in with a 401 | ${s.challenged} of ${s.total} |
| **Passed all 5 signed-out OAuth discovery checks** | **${s.strictPass} of ${s.challenged}** |
| Listed PKCE S256 | ${h.s256} of ${s.challenged} |
| Advertised automatic client setup (DCR or CIMD) | ${h.automatic} of ${s.challenged} |
| **Passed the automated Claude directory readiness check** | **${directory.summary.ready} of ${directory.summary.total}** |
| Actual Claude or ChatGPT sign-ins tested | ${s.signInsTested} |

| Server | Score | Directory check (${directory.checkedOn}) | Pass / fail / warn | First reply | S256 | DCR | CIMD | What the OAuth score saw |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | --- |
${sorted.map(line).join('\n')}`;
}
export function chart({summary:s}) {
  const groups=s.gapFrequencies.slice(0,5);
  return `<!doctype html>
<html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8">
<title>Remote MCP discovery observations</title>
<style>
body{margin:0;color:var(--foreground, #253138);font:14px/1.4 var(--font-sans,system-ui)}
h2{margin:0 0 3px;font-size:16px;line-height:1.3}
p{margin:0 0 16px;color:var(--muted-foreground,inherit);font-size:13px}
.group{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(70px,1fr) 20px;align-items:center;gap:12px;margin:10px 0}
.track{background:var(--secondary,#eee);height:10px;border-radius:3px;overflow:hidden}
.bar{height:10px;background:var(--chart-1,#277871);border-radius:3px}
b{font-variant-numeric:tabular-nums;text-align:right}
small{font-size:12px;color:var(--muted-foreground,inherit)}
@media(max-width:490px){.group{grid-template-columns:1fr 24px;gap:3px}.track{grid-row:2;grid-column:1/3}b{grid-column:2;grid-row:1}}
</style>
<h2>OAuth discovery across ${s.fullyScored} fully scored servers</h2>
<p>${s.strictPass} clean results, ${s.inChallengeCohort.review} for review and ${s.inChallengeCohort.failedRows} with a failed discovery check.</p>
${groups.map(g=>`<div class="group"><span>${label[g.id]}</span><div class="track"><div class="bar" style="width:${100*g.count/Math.max(groups[0].count,1)}%"></div></div><b>${g.count}</b></div>`).join('\n')}
<small>Counts overlap. A warning or a preconfigured client can still allow sign-in.</small>
</html>\n`;
}
