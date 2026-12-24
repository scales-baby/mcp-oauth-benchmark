# Remote MCP OAuth benchmark 2026

[![CI](https://github.com/scales-baby/mcp-oauth-benchmark/actions/workflows/ci.yml/badge.svg)](https://github.com/scales-baby/mcp-oauth-benchmark/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> **[Check your own MCP server](https://nest.scales.baby/mcp-checker/)** in the browser. Paste its URL and get a score out of 100, free and with no sign-up.
>
> **[Browse the interactive leaderboard](https://nest.scales.baby/mcp-leaderboard/)** to search and filter all 30 servers.
>
> Disclosure: [Nest](https://nest.scales.baby/) is our own server. It is live in Claude's official Connectors Directory, the [Official MCP Registry](https://registry.modelcontextprotocol.io/?q=io.github.scales-baby/nest) and [Glama](https://glama.ai/mcp/connectors/io.github.scales-baby/nest).

How far can an MCP client get with only the URL from a provider's setup guide? We sent one signed-out request to each of 30 documented remote MCP servers on 2026-12-23, then read the public OAuth metadata.

On 2026-12-24 we also ran the certifier's `--directory-check` on the same 30 URLs, to see which ones pass an automated readiness check for [Claude's Connectors Directory](https://claude.com/docs/connectors/directory). [What that check covers, and what it can't tell you](#directory-readiness).

<!-- summary:start -->
| Result | Servers |
| --- | ---: |
| Asked for sign-in with a 401 | 26 of 30 |
| **Passed all 5 signed-out OAuth discovery checks** | **15 of 26** |
| Listed PKCE S256 | 26 of 26 |
| Advertised automatic client setup (DCR or CIMD) | 21 of 26 |
| **Passed the automated Claude directory readiness check** | **21 of 30** |
| Actual Claude or ChatGPT sign-ins tested | 0 |

| Server | Score | Directory check (2026-12-24) | Pass / fail / warn | First reply | S256 | DCR | CIMD | What the OAuth score saw |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| [Atlassian](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [Cloudflare](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [Datadog (US1)](https://docs.datadoghq.com/mcp_server/) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | no |  |
| [Intercom (US)](https://developers.intercom.com/docs/guides/mcp) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | no |  |
| [Linear](https://linear.app/docs/mcp) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [monday.com](https://developer.monday.com/api-reference/docs/integrate-with-monday-mcp) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [Neon](https://neon.com/docs/ai/neon-mcp-server) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [Nest](https://nest.scales.baby/) (**Built by us**) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | no |  |
| [Netlify](https://docs.netlify.com/build/build-with-ai/agent-setup-guides/agent-setup-overview/) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | no |  |
| [Notion](https://developers.notion.com/guides/mcp/get-started-with-mcp) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [PostHog](https://posthog.com/docs/model-context-protocol) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [Sentry](https://mcp.sentry.dev/) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [Square](https://developer.squareup.com/docs/mcp) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | no |  |
| [Stripe](https://docs.stripe.com/mcp) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | no |  |
| [Vercel](https://vercel.com/docs/agent-resources/vercel-mcp) | 5/5 | `ready` | 7 / 0 / 1 | 401 | yes | yes | yes |  |
| [ClickUp](https://developer.clickup.com/docs/connect-an-ai-assistant-to-clickups-mcp-server) | 4/5 | `not-ready` | 6 / 1 / 1 | 401 | yes | yes | yes | No `refresh_token` grant listed |
| [Figma](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/) | 4/5 | `ready` | 6 / 0 / 2 | 401 | yes | yes | no | Does not list public clients (`none`) |
| [Prisma](https://www.prisma.io/mcp) | 4/5 | `not-ready` | 6 / 1 / 1 | 401 | yes | yes | no | No `refresh_token` grant listed |
| [Webflow](https://developers.webflow.com/mcp/reference/getting-started) | 4/5 | `ready` | 6 / 0 / 2 | 401 | yes | yes | no | Also lists `plain` |
| [Asana](https://developers.asana.com/docs/using-asanas-mcp-server) | 3/5 | `not-ready` | 5 / 1 / 2 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [Box](https://developer.box.com/guides/box-mcp) | 3/5 | `not-ready` | 6 / 1 / 1 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [GitHub](https://github.com/github/github-mcp-server) | 3/5 | `not-ready` | 5 / 1 / 2 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [HubSpot](https://developers.hubspot.com/ai-tools/mcp) | 3/5 | `not-ready` | 5 / 1 / 2 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [Supabase](https://github.com/supabase-community/supabase-plugin/blob/main/README.md) | 3/5 | `ready` | 5 / 0 / 3 | 401 | yes | yes | no | Does not list public clients (`none`). Also lists `plain` |
| [Slack](https://docs.slack.dev/ai/slack-mcp-server/) | 2/5 | `not-ready` | 4 / 2 / 2 | 401 | yes | no | no | Resource URL differs from the one we used. Does not list public clients (`none`). No automatic client setup listed |
| [Hugging Face](https://huggingface.co/learn/context-course/unit2/mcp-clients) | Not scored | `ready` | 6 / 0 / 2 | 401 | yes | yes | yes | Our request filter blocked a metadata link, so no score |
| [Context7](https://github.com/upstash/context7) | Not scored | `incomplete` | 5 / 0 / 2 | 200 | yes | yes | yes | Starts without sign-in |
| [DeepWiki](https://docs.devin.ai/work-with-devin/deepwiki-mcp) | Not scored | `ready` | 1 / 0 / 1 | 200 | n/a | n/a | n/a | Starts without sign-in |
| [Microsoft Learn](https://learn.microsoft.com/en-us/training/support/mcp) | Not scored | `ready` | 1 / 0 / 1 | 200 | n/a | n/a | n/a | Starts without sign-in |
| [PayPal](https://developer.paypal.com/ai-tools/mcp-server) | Not scored | `unreachable` | 1 / 2 / 1 | 404 | n/a | n/a | n/a | HTTP 404 |
<!-- summary:end -->

**[Interactive leaderboard](https://nest.scales.baby/mcp-leaderboard/)** · **[Test your own server](https://nest.scales.baby/mcp-checker/)** · [Full report](STATE-OF-REMOTE-MCP-2026.md) · [Per-request data](benchmark-results.json) · [Directory check data](directory-results.json) · [Leaderboard JSON](leaderboard-data.json)

**[Submit a server](https://github.com/scales-baby/mcp-oauth-benchmark/issues/new?template=submit-server.yml)** · **[Request a re-test](https://github.com/scales-baby/mcp-oauth-benchmark/issues/new?template=retest-server.yml)** · [Contributing](CONTRIBUTING.md)

Context7 publishes OAuth metadata but starts without sign-in, so its "yes" cells are outside the 26. The two directory columns come from the 2026-12-24 run, and every other column from 2026-12-23. Hugging Face has a directory result but no score because the first run's request filter blocked its metadata link, and the second run's filter allows it.

**Who made this:** we build Nest (`https://nest.scales.baby/mcp`), one of the servers in the table, and we maintain the [certifier](https://github.com/scales-baby/mcp-connector-certifier) that ran the checks. We also chose the scoring rules and decided what counts as ready. Nest went through the same code as everyone else, and you can replay every score.

## Directory readiness

The directory column is the result of `mcp-connector-certifier v1.2.0 --directory-check`, run once per server without signing in. It has eight checks:

| Check | Fails when |
| --- | --- |
| `https` | The address is not HTTPS or does not answer |
| `challenge` | There is no 401, or it has no Bearer `resource_metadata` pointer |
| `resource_metadata` | The protected resource metadata is missing, names another URL or lists no authorization server |
| `server_metadata` | The authorization server metadata is missing, or its issuer, endpoints or code flow are wrong |
| `pkce` | `S256` is not listed |
| `refresh_token` | The `refresh_token` grant is not listed |
| `registration` | Claude has no way to register: no DCR endpoint, and no CIMD support for public clients |
| `policy_links` | Never. It warns when the metadata has no privacy policy or documentation link |

Each server gets one of four results:

- **`ready`**: nothing failed or was blocked. Warnings are allowed.
- **`not-ready`**: the server answered and at least one check failed.
- **`incomplete`**: nothing failed, but one check could not be proven while signed out.
- **`unreachable`**: no MCP server answered at the documented URL. The certifier itself prints NOT READY here, but one 404 says nothing about the provider's real server, so we don't count it as a failure.

The table shows passed, failed and warning counts. Only Box's metadata links to both a privacy policy and documentation, so every other server has at least one warning. Checks that were blocked or did not apply are in the [data](directory-results.json). A server without sign-in can be ready, because the directory accepts those for public data. Its six OAuth checks then don't apply.

These are the servers that did not come back `ready`:

<!-- directory:start -->
| Server | Result | Why |
| --- | --- | --- |
| Asana | `not-ready` | No automatic client registration listed (DCR or CIMD) |
| Box | `not-ready` | No automatic client registration listed (DCR or CIMD) |
| ClickUp | `not-ready` | No `refresh_token` grant listed |
| GitHub | `not-ready` | No automatic client registration listed (DCR or CIMD) |
| HubSpot | `not-ready` | No automatic client registration listed (DCR or CIMD) |
| Prisma | `not-ready` | No `refresh_token` grant listed |
| Slack | `not-ready` | Resource metadata does not name the exact URL we used. No automatic client registration listed (DCR or CIMD) |
| Context7 | `incomplete` | Nothing failed. It starts without sign-in but publishes sign-in metadata, so the 401 check needs a signed-in run |
| PayPal | `unreachable` | The documented URL returned HTTP 404 |
<!-- directory:end -->

### What this result does not mean

- **Ready is not approved.** The check never sees your tools, sign-in, privacy policy or docs. Anthropic [scans every submission, and a person reviews some of them](https://claude.com/docs/connectors/building/submission#after-you-submit). Anthropic makes the decision.
- **Not ready is not rejected.** On 2026-12-24, Claude's directory already listed [Asana](https://claude.com/marketplace/plugins/asana-connector), [Box](https://claude.com/marketplace/plugins/box-connector), [ClickUp](https://claude.com/marketplace/plugins/clickup) and [Slack](https://claude.com/marketplace/plugins/slack-connector) at the same URLs we tested. A provider can [give Anthropic an OAuth client to hold](https://claude.com/docs/connectors/building/authentication#anthropic-held-client-credentials), which makes automatic registration unnecessary. We can't see that from outside.
- **The check is stricter than Anthropic's docs in two places.** Claude can sometimes find the metadata without the pointer in the 401, and a missing refresh grant may only mean people sign in more often. Both count as failures here.
- **The URL matters.** The directory listings for [HubSpot](https://claude.com/marketplace/plugins/hubspot) and [PayPal](https://claude.com/marketplace/plugins/paypal-connector) use different URLs from the ones we took from their docs.

So use it to find problems before you submit, not to predict the outcome. The rules live in the [certifier](https://github.com/scales-baby/mcp-connector-certifier/tree/v1.2.0#check-directory-readiness), and the four results in [directory.mjs](directory.mjs).

## What the score means

This is the 2026-12-23 OAuth score, separate from the directory check. One point for each:

1. The signed-out 401 points to the sign-in metadata.
2. The protected resource metadata is valid and names the URL we used.
3. The authorization server metadata is valid, and lists public clients and refresh tokens.
4. PKCE S256 is listed, and the weaker `plain` method is not.
5. A client can set itself up, through Dynamic Client Registration (DCR) or a public Client ID Metadata Document (CIMD).

A warning costs the point, so this is a strict checklist. A lower score does not mean a server is broken. GitHub, Asana, Slack, HubSpot and Box, for example, may simply expect a client ID you create in advance. The exact rules are in [analysis.mjs](analysis.mjs) and the [report](STATE-OF-REMOTE-MCP-2026.md#scoring-and-exceptions).

## What this does not tell you

- **Whether sign-in works.** We never signed in, registered a client, exchanged a token or called a tool. The Claude and ChatGPT sign-in success rate is unknown.
- **How secure a server is.** This is not a security audit, a ranking of products or a sign of directory approval.
- **How the wider ecosystem looks.** These are 30 hand-picked servers, tested once per run, from one network, within about two minutes. Servers may have changed since.

We make Nest. This benchmark is not made or endorsed by Anthropic, OpenAI or any other provider listed. If a result about your server is wrong or out of date, please [request a re-test](https://github.com/scales-baby/mcp-oauth-benchmark/issues/new?template=retest-server.yml) or [open an issue](https://github.com/scales-baby/mcp-oauth-benchmark/issues).

## Reproduce the results offline

You need Node 22 or later. There is nothing to install, and none of these commands contact the listed servers.

```sh
git clone https://github.com/scales-baby/mcp-oauth-benchmark.git
cd mcp-oauth-benchmark
shasum -a 256 -c SHA256SUMS
npm run verify
npm test
```

`npm run verify` recomputes every score and directory result from the stored observations and compares the JSON, report, chart, checksums and the tables above byte for byte. CI runs the same three checks on Node 22 and 24. On Linux you can use `sha256sum -c SHA256SUMS`.

This proves the scores follow from the recorded observations. It cannot replay a past HTTP response. For that, take a new snapshot.

## Take a new snapshot

This does contact all 30 servers. Check each provider's current instructions in [endpoints.json](endpoints.json) first, and please don't run it on a schedule. Both recorded runs used Node 26.10.0.

### OAuth score

```sh
npm run build:cli
npm run test:cli
npm run collect -- --run=my-snapshot
node publish.mjs .run-my-snapshot/observations.json
npm run verify
```

- `build:cli` fetches the [certifier at commit 097236a](https://github.com/scales-baby/mcp-connector-certifier/tree/097236a1aa8919606adc57c74c06c6d9757fd068) and builds it in `.certifier/`. It needs Git and npm. `collect` refuses to start unless the built files match the recorded hashes.
- Certifier commit ids here were updated on 2026-12-24, after that repository's commit metadata was rewritten. Its source files and the recorded build hashes are unchanged. The two collector scripts changed only by that id, and their hashes in the results were re-recorded to match. Every observation and score is unchanged. The files attached to releases up to v1.1.0 keep the old ids.
- `test:cli` runs that CLI against a fake server, to show that only discovery requests get out.
- `collect` sends each server one `initialize` and at most six public metadata GETs, at least 1.1 seconds apart. It follows no redirects, makes no retries and stops on a rate limit. [policy.mjs](policy.mjs) blocks everything else.
- `publish.mjs` replaces the results in this folder and the tables above. The rest of this README, and the notes in the report, describe the 2026-12-23 run, so review them before you share new numbers.

### Directory readiness

```sh
npm run fetch:certifier
npm run test:directory
npm run collect:directory -- --run=my-check
node publish.mjs .run-directory-my-check/observations.json
npm run verify
```

- `fetch:certifier` downloads the published v1.2.0 release into `.certifier-v1.2.0/` and stops if its SHA-256 is wrong.
- `test:directory` runs that release against a fake server.
- `collect:directory` runs `--directory-check` once per server, one server at a time, with at least 1.1 seconds between requests and no retries. Each server gets a signed-out `initialize`, sometimes a `server/discover`, and at most six public metadata GETs. [directory-guard.mjs](directory-guard.mjs) blocks everything else.
- `publish.mjs` replaces only the directory results. The examples in [Directory readiness](#directory-readiness) describe the 2026-12-24 run, so review them too.

If a run is interrupted, neither collector will repeat a request it may already have sent. Start again with a new `--run` label.

## Check your own server

The quickest way is the [Nest MCP Checker](https://nest.scales.baby/mcp-checker/). Paste a public MCP URL and get a score out of 100. It uses a different, longer checklist, so its score will not match the one here.

To run the same checks as this benchmark, use the [certifier](https://github.com/scales-baby/mcp-connector-certifier). This prints the directory check and the five-point score together:

```sh
npx --yes --allow-remote=all https://github.com/scales-baby/mcp-connector-certifier/releases/download/v1.2.0/mcp-connector-certifier-1.2.0.tgz --url https://your-mcp.example.com/mcp --directory-check --summary
```

Leave out either flag to run just the other one.

npm 12 needs `--allow-remote=all` to install from a URL.

For a deeper check, leave out both flags. The full run does much more than this benchmark did. By default it registers up to two OAuth clients, tries two unsafe registrations, sends invalid requests and can call read-only tools. Add `--no-register --no-calls` to turn off the registrations and tool calls, and only point it at servers you are allowed to test.

To link your README to the checker, add this badge:

[![Checked with Nest MCP Checker](https://nest.scales.baby/api/mcp-badge)](https://nest.scales.baby/mcp-checker/)

```markdown
[![Checked with Nest MCP Checker](https://nest.scales.baby/api/mcp-badge)](https://nest.scales.baby/mcp-checker/)
```

The badge is a link. It does not run the check or prove a score.

## What is in the data

- [benchmark-results.json](benchmark-results.json) has every request in order, with its status, timing and selected OAuth fields, plus the tool version, limits and file hashes. Read `analysis` for results. The raw `cli` statuses are kept for audit and include failures caused by our own request filter.
- [directory-results.json](directory-results.json) has every request from the directory run, and all eight checks per server with the certifier's own explanation. Those explanations can quote public metadata, such as a resource URL. The run is dated 2026-12-24 in UTC+8. Its timestamps are in UTC, so they read 2026-12-23.
- [leaderboard-data.json](leaderboard-data.json) has one entry per server, with both results. `directoryReady` holds the directory result, and `directoryCheck` its date and counts. `score` is `null` when we could not score it, which is not the same as zero.
- [endpoints.json](endpoints.json) lists each URL and the provider page we took it from.
- [findings.html](findings.html) is a small chart of the most common gaps.

There are no response bodies, cookies, session IDs, tokens or account data in the files.

## License

[MIT](LICENSE)
