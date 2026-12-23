// Turn the recorded --directory-check output into one status per server, and
// into the README tables. Pure functions, so the offline replay can rerun them.
export const directoryProfile={
  id:'directory-check-v1.2.0',
  statuses:{
    ready:'The certifier reported ready. No check failed or was blocked. Warnings are allowed.',
    'not-ready':'The server answered and at least one check failed.',
    incomplete:'Nothing failed, but a check was blocked, so the certifier did not report ready. Also used if a metadata lookup was cut short by a timeout, rate limit, server error or our request guard.',
    unreachable:'No MCP server answered at the documented URL. No reply, or HTTP 404, 410, 429 or 5xx.'
  },
  denominator:'All listed servers, including those that start without sign-in.',
  interpretation:'Automated signed-out discovery only. Ready is not approval, and not-ready does not mean the directory would refuse or has refused the server.'
};
const troubled=r=>!!r.error || r.status===429 || r.status>=500;
export function tally(checks) {
  const n=s=>checks.filter(c=>c.status===s).length;
  return {ready:n('fail')+n('blocked')===0,passed:n('pass'),failed:n('fail'),warnings:n('warn'),blocked:n('blocked'),notApplicable:n('na')};
}
export function classify({requests,blocked,tool}) {
  const first=requests.filter(r=>r.method==='POST').at(-1);
  if(troubled(first) || [404,410].includes(first.status)) return 'unreachable';
  if(tool.ready) return 'ready';
  if(blocked.length || requests.some(troubled)) return 'incomplete';
  return tool.failed?'not-ready':'incomplete';
}
// The run is dated in UTC+8. Every timestamp in the data stays in UTC.
export const checkedOn=at=>new Date(Date.parse(at)+8*3600000).toISOString().slice(0,10);
export function directoryEntry(o) {
  const {checks,ready,...counts}=o.tool;
  const ids=s=>checks.filter(c=>c.status===s).map(c=>c.id);
  return {directoryReady:o.directoryReady,directoryCheck:{checkedOn:checkedOn(o.startedAt),checkedAt:o.startedAt,...counts,
    failedChecks:ids('fail'),warningChecks:ids('warn'),blockedChecks:ids('blocked')}};
}
export function summarizeDirectory(rows) {
  const count=s=>rows.filter(o=>o.directoryReady===s).length;
  // Leaves out servers that did not answer. Their failures say nothing about the provider.
  const answered=rows.filter(o=>o.directoryReady!=='unreachable').flatMap(o=>o.tool.checks);
  const by=s=>Object.entries(Object.groupBy(answered.filter(c=>c.status===s),c=>c.id)).map(([id,list])=>({id,count:list.length}))
    .sort((a,b)=>b.count-a.count || a.id.localeCompare(b.id,'en'));
  return {total:rows.length,ready:count('ready'),notReady:count('not-ready'),incomplete:count('incomplete'),unreachable:count('unreachable'),
    readyWithoutSignIn:rows.filter(o=>o.directoryReady==='ready' && o.tool.notApplicable>0).length,
    failedChecks:by('fail'),warningChecks:by('warn'),
    posts:rows.flatMap(o=>o.requests).filter(r=>r.method==='POST').length,metadataGets:rows.flatMap(o=>o.requests).filter(r=>r.method==='GET').length};
}
export const counts=t=>`${t.passed} / ${t.failed} / ${t.warnings}`;
const why={
  challenge:'No 401 that points to the sign-in metadata',
  resource_metadata:'Resource metadata does not name the exact URL we used',
  server_metadata:'Authorization server metadata is missing or incomplete',
  pkce:'PKCE `S256` is not listed',
  refresh_token:'No `refresh_token` grant listed',
  registration:'No automatic client registration listed (DCR or CIMD)'
};
export function directoryTable({observations}) {
  const order=['not-ready','incomplete','unreachable'];
  const reason=o=>{
    if(o.directoryReady==='unreachable') return 'The documented URL returned '+(o.requests[0].error??'HTTP '+o.requests[0].status);
    const failed=o.tool.checks.filter(c=>c.status==='fail').map(c=>why[c.id]);
    if(failed.length) return failed.join('. ');
    return 'Nothing failed. It starts without sign-in but publishes sign-in metadata, so the 401 check needs a signed-in run';
  };
  const rows=observations.filter(o=>o.directoryReady!=='ready')
    .sort((a,b)=>order.indexOf(a.directoryReady)-order.indexOf(b.directoryReady) || a.name.localeCompare(b.name,'en'));
  return `| Server | Result | Why |
| --- | --- | --- |
${rows.map(o=>`| ${o.name} | \`${o.directoryReady}\` | ${reason(o)} |`).join('\n')}`;
}
