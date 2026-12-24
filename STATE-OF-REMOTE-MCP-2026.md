# State of Remote MCP OAuth 2026

**2026-12-23 · 30 documented URLs · Signed-out discovery · [Dataset](benchmark-results.json) · [Reproduce](README.md)**

**15 of 26 servers that challenged the client met all five discovery criteria (57.7%).**

PKCE was easy to find. 26 of 26 issuer documents listed S256. Client setup was less consistent. 21 advertised an automatic registration route. The rest may require a client ID from the provider.

We build Nest and maintain the [certifier](https://github.com/scales-baby/mcp-connector-certifier/tree/097236a1aa8919606adc57c74c06c6d9757fd068). Nest used the same profile and scored **5/5**. Its issuer advertised dynamic registration. We did not create a client.

**Directory readiness is a separate run.** On 2026-12-24 (UTC+8) we ran certifier v1.2.0 with `--directory-check` against the same URLs, and 21 of 30 came back ready. The results and limits are in the [README](README.md#directory-readiness). Everything below describes the earlier OAuth run only.

## What can a signed-out client learn?

| Observation | Count | What it tells a maintainer |
| --- | ---: | --- |
| MCP requests returning 401 | 26/30 | The server asked for authentication at initialization. |
| HTTPS pointer in the 401 | 26/26 | The challenge named a metadata location. |
| Resource JSON obtained from that pointer | 25/26 | Fallback documents are counted separately in the data. |
| Issuer JSON obtained | 26/26 | The first issuer published readable metadata. |
| S256 advertised | 26/26 | The client can see the required PKCE method. |
| DCR endpoint advertised | 21/26 | A prospective registration URL was present. |
| CIMD flag set | 11/26 | 11 also advertised DCR. These counts overlap. |
| Resource identity, issuer, code flow and S256 confirmed | 24/26 | Core discovery allowed warnings and preconfigured clients. |
| Five green signals | 15/26 | 9 had review items, 1 had a failed discovery check and 1 had incomplete evidence. |

[Claude](https://claude.com/docs/connectors/building/authentication) and [ChatGPT](https://developers.openai.com/plugins/build/auth) both document S256 and support multiple ways to identify a client, including preconfigured clients. The public documents cannot show whether a given client ID, callback, consent screen, token exchange or protected tool actually works. **The end-to-end pass rate for either client is unknown.** No account signed in.

**Before debugging PKCE, check how the client gets an ID.** For GitHub, Asana, Slack, HubSpot, Box, we found neither a dynamic client registration (DCR) endpoint nor the usual public Client ID Metadata Document (CIMD) configuration. Check the provider’s setup guide for preconfigured credentials.

## Scoring and exceptions

One point each for a passing certifier challenge, protected resource document, issuer document and PKCE advertisement. A fifth point requires either an HTTPS `registration_endpoint` or both CIMD fields (`client_id_metadata_document_supported: true` and `none` in `token_endpoint_auth_methods_supported`). A warning costs that point. These are our criteria. Neither vendor issues this score.

The first four checks are `oauth.challenge`, `oauth.resource_metadata`, `oauth.server_metadata` and `oauth.pkce_advertised` in [v1.0.0](https://github.com/scales-baby/mcp-connector-certifier/blob/097236a1aa8919606adc57c74c06c6d9757fd068/src/certifier.ts). The issuer check covers matching identity, HTTPS authorization and token URLs, the code response type and applicable grants. It warns about absent refresh and public-client methods. The PKCE check warns when `plain` is also listed. The fifth criterion reads the declarations directly because registration was disabled.

Of 30 initializations, 26 returned 401. We could score 25 of those, with 15/25 fully green. The headline keeps incomplete 401s in the denominator. No endpoint received zero for an untested operation.

- **Context7, DeepWiki, Microsoft Learn** returned an MCP result without a login. Tools can have their own sign-in requirements. These 3 public starts are outside the 401 cohort.
- **PayPal** returned HTTP 404 at [its documented URL](https://developer.paypal.com/ai-tools/mcp-server) `https://mcp.paypal.com/http`. We stopped there. One observation cannot distinguish a route change, gateway behavior or a transient response.
- **Hugging Face** used `https://huggingface.co/mcp?login`. The advertised metadata URL fell outside the collection policy. The standard path returned JSON, but its resource differed from the configured URL. The header target remains unverified. No score.

## Five most common reasons to look closer

Counts overlap across the 25 fully scored challenges. Only 1 had a hard failure on the four CLI checks. The other items are warnings or client setup choices. The 404 is a separate transport result. The fragments below are examples for a server you maintain. Publish only capabilities the implementation supports and retain other supported methods. All but the resource example belong in the issuer metadata.

### 1. Public client method absent (7 of 25)

GitHub, Supabase, Figma, Asana, Slack, HubSpot, Box.

**Issuer warning.** Issuer metadata did not list `none`. A client with its own credentials may still work. For an issuer that already supports public authorization-code clients with PKCE, include that method alongside every other method actually supported.

```json
{ "token_endpoint_auth_methods_supported": ["none", "client_secret_basic"] }
```

### 2. No advertised automatic client setup (5 of 25)

GitHub, Asana, Slack, HubSpot, Box.

**Setup choice.** We saw neither a usable dynamic client registration (DCR) URL nor a public Client ID Metadata Document (CIMD) route. Existing client IDs are invisible to this check. If you already validate client metadata documents and public clients, publish both fields. Otherwise document how to obtain a preconfigured client.

```json
{
  "client_id_metadata_document_supported": true,
  "token_endpoint_auth_methods_supported": ["none"]
}
```

### 3. Both S256 and plain listed (2 of 25)

Supabase, Webflow.

**PKCE warning.** These issuers advertised S256 alongside `plain`. Clients can still select S256. For a deployment that has migrated to S256 only, align the issuer configuration and its published list. No verifier exchange was attempted.

```json
{ "code_challenge_methods_supported": ["S256"] }
```

### 4. Refresh grant absent (2 of 25)

Prisma, ClickUp.

**Session continuity.** The issuer did not list `refresh_token`. This says nothing about whether an individual connection can renew. If the issuer supports refresh and rotation, describe the grant in the metadata. Otherwise explain when the user will need to sign in again.

```json
{ "grant_types_supported": ["authorization_code", "refresh_token"] }
```

### 5. Resource URL differs from the submitted URL (1 of 25)

Slack.

**Certifier failure.** The declared resource differed from the configured MCP URL. Check the canonical resource with the issuer and client before changing it. A provider may deliberately use a shared audience. For a path-specific resource, return this at `https://mcp.example.com/.well-known/oauth-protected-resource/mcp` and use the same identifier in the client and audience policy.

```json
{
  "resource": "https://mcp.example.com/mcp",
  "authorization_servers": ["https://auth.example.com"]
}
```

## Every observation

The provider names link to first-party instructions. HTTP codes follow request order, starting with `initialize`. After a public start the last two codes can both be resource lookups. The [per-request log](benchmark-results.json) identifies the role of every request. DCR and CIMD indicate metadata only. The origin column summarizes `Access-Control-Allow-Origin` on the first response.

| Server and source | HTTP sequence | S256 | DCR | CIMD | Origin | Profile | Detail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [Asana](https://developers.asana.com/docs/using-asanas-mcp-server) | 401 / 200 / 200 | yes | no | no | absent | 3/5 | Public client method absent, No advertised automatic client setup |
| [Atlassian](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/) | 401 / 200 / 200 | yes | yes | yes | specific | 5/5 | All five |
| [Box](https://developer.box.com/guides/box-mcp) | 401 / 200 / 200 | yes | no | no | absent | 3/5 | Public client method absent, No advertised automatic client setup |
| [ClickUp](https://developer.clickup.com/docs/connect-an-ai-assistant-to-clickups-mcp-server) | 401 / 200 / 200 | yes | yes | yes | wildcard | 4/5 | Refresh grant absent |
| [Cloudflare](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [Context7](https://github.com/upstash/context7) | 200 / 200 / 200 | yes | yes | yes | wildcard | Public start | Initialized signed out |
| [Datadog (US1)](https://docs.datadoghq.com/mcp_server/) | 401 / 200 / 200 | yes | yes | no | absent | 5/5 | All five |
| [DeepWiki](https://docs.devin.ai/work-with-devin/deepwiki-mcp) | 200 / 404 / 404 | n/a | n/a | n/a | absent | Public start | Initialized signed out |
| [Figma](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/) | 401 / 200 / 200 | yes | yes | no | wildcard | 4/5 | Public client method absent |
| [GitHub](https://github.com/github/github-mcp-server) | 401 / 200 / 200 | yes | no | no | absent | 3/5 | Public client method absent, No advertised automatic client setup |
| [HubSpot](https://developers.hubspot.com/ai-tools/mcp) | 401 / 200 / 200 | yes | no | no | absent | 3/5 | Public client method absent, No advertised automatic client setup |
| [Hugging Face](https://huggingface.co/learn/context-course/unit2/mcp-clients) | 401 / 200 / 200 | yes | yes | yes | wildcard | Incomplete | Filtered or interrupted |
| [Intercom (US)](https://developers.intercom.com/docs/guides/mcp) | 401 / 200 / 200 | yes | yes | no | absent | 5/5 | All five |
| [Linear](https://linear.app/docs/mcp) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [Microsoft Learn](https://learn.microsoft.com/en-us/training/support/mcp) | 200 / 302 / 302 | n/a | n/a | n/a | absent | Public start | Initialized signed out |
| [monday.com](https://developer.monday.com/api-reference/docs/integrate-with-monday-mcp) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [Neon](https://neon.com/docs/ai/neon-mcp-server) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [Nest](https://nest.scales.baby/) | 401 / 200 / 200 | yes | yes | no | absent | 5/5 | All five |
| [Netlify](https://docs.netlify.com/build/build-with-ai/agent-setup-guides/agent-setup-overview/) | 401 / 200 / 200 | yes | yes | no | wildcard | 5/5 | All five |
| [Notion](https://developers.notion.com/guides/mcp/get-started-with-mcp) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [PayPal](https://developer.paypal.com/ai-tools/mcp-server) | 404 | n/a | n/a | n/a | absent | Unresolved | HTTP 404 |
| [PostHog](https://posthog.com/docs/model-context-protocol) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [Prisma](https://www.prisma.io/mcp) | 401 / 200 / 200 | yes | yes | no | absent | 4/5 | Refresh grant absent |
| [Sentry](https://mcp.sentry.dev/) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [Slack](https://docs.slack.dev/ai/slack-mcp-server/) | 401 / 200 / 200 | yes | no | no | absent | 2/5 | Resource URL differs from the submitted URL, Public client method absent, No advertised automatic client setup |
| [Square](https://developer.squareup.com/docs/mcp) | 401 / 200 / 200 | yes | yes | no | absent | 5/5 | All five |
| [Stripe](https://docs.stripe.com/mcp) | 401 / 200 / 200 | yes | yes | no | absent | 5/5 | All five |
| [Supabase](https://github.com/supabase-community/supabase-plugin/blob/main/README.md) | 401 / 200 / 200 | yes | yes | no | absent | 3/5 | Public client method absent, Both S256 and plain listed |
| [Vercel](https://vercel.com/docs/agent-resources/vercel-mcp) | 401 / 200 / 200 | yes | yes | yes | absent | 5/5 | All five |
| [Webflow](https://developers.webflow.com/mcp/reference/getting-started) | 401 / 200 / 200 | yes | yes | no | absent | 4/5 | Both S256 and plain listed |

6 of 30 initial responses included an allow-origin header without an Origin request header. We did not send a second initialization or an OPTIONS preflight. This cannot establish [browser CORS behavior](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS). No CORS signal affects the score.

## Reproduce the snapshot

We chose one publicly documented HTTP URL per service, including the US endpoint for Intercom and US1 for Datadog. This is a convenience sample from one network and one time window. It does not estimate the ecosystem. We excluded private connection strings and account-specific URLs. The [source manifest](endpoints.json) records the exact URL and documentation for each selection.

- **Window** from 2026-12-23T15:04:39.661Z to 2026-12-23T15:06:43.316Z, UTC. Node v26.10.0. [Certifier commit 097236a1aa89](https://github.com/scales-baby/mcp-connector-certifier/commit/097236a1aa8919606adc57c74c06c6d9757fd068).
- **Traffic** totaled 30 ordinary `initialize` POSTs using MCP `2025-11-25` and 58 public discovery GETs. One process at a time, at least 1100 ms between requests. Each CLI request had a 10-second budget including the metadata delay. We followed no redirects, tried no alternate MCP paths and made no retries.
- **Discovery** followed the [MCP flow](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) for [protected resources](https://www.rfc-editor.org/rfc/rfc9728.html) and [issuer metadata](https://www.rfc-editor.org/rfc/rfc8414.html), with OpenID discovery fallback. Only the first issuer was considered. We kept to the configured vendor domains and allowed metadata paths. Filters and errors appear in the JSON.
- **Scope** excluded credentials, registration, tool calls, token tests, malformed inputs and sign-in. We used the actual CLI with a network filter. Its aggregate exit verdict includes intentionally omitted checks and has no role in this benchmark. Use `analysis.checks` for observed statuses. A CLI registration pass can reflect CIMD metadata alone.
- **Privacy** retained public source URLs, timing, status codes and selected protocol facts. No raw bodies, cookies, session identifiers or access tokens are included.

Run `node publish.mjs --check` for an offline replay. The [runbook](README.md) includes the pinned build, test suite and collection procedure. [Leaderboard JSON](leaderboard-data.json) has one entry per documented URL and keeps unknown scores null.

## Check your own server

Paste the public MCP URL into the [Nest MCP Checker](https://nest.scales.baby/mcp-checker/). Its 100-point checklist covers a different set of checks. To link a README to the checker, embed this [badge](https://nest.scales.baby/api/mcp-badge).

```markdown
[![Checked with Nest MCP Checker](https://nest.scales.baby/api/mcp-badge)](https://nest.scales.baby/mcp-checker/)
```

The badge endpoint serves an SVG. A displayed score is supplied by the maintainer. Loading the image does not rerun the check. Recheck after each change and date any published score.
