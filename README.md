# Remote MCP OAuth benchmark 2026

[![CI](https://github.com/scales-baby/mcp-oauth-benchmark/actions/workflows/ci.yml/badge.svg)](https://github.com/scales-baby/mcp-oauth-benchmark/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

How far can an MCP client get with only the URL from a provider's setup guide? We sent one signed-out request to each of 30 documented remote MCP servers on 2026-12-23, then read the public OAuth metadata.

<!-- summary:start -->
| Result | Servers |
| --- | ---: |
| Asked for sign-in with a 401 | 26 of 30 |
| **Passed all 5 signed-out OAuth discovery checks** | **15 of 26** |
| Listed PKCE S256 | 26 of 26 |
| Advertised automatic client setup (DCR or CIMD) | 21 of 26 |
| Actual Claude or ChatGPT sign-ins tested | 0 |

| Server | Score | First reply | S256 | DCR | CIMD | What we saw |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| [Atlassian](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/) | 5/5 | 401 | yes | yes | yes |  |
| [Cloudflare](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/) | 5/5 | 401 | yes | yes | yes |  |
| [Datadog (US1)](https://docs.datadoghq.com/mcp_server/) | 5/5 | 401 | yes | yes | no |  |
| [Intercom (US)](https://developers.intercom.com/docs/guides/mcp) | 5/5 | 401 | yes | yes | no |  |
| [Linear](https://linear.app/docs/mcp) | 5/5 | 401 | yes | yes | yes |  |
| [monday.com](https://developer.monday.com/api-reference/docs/integrate-with-monday-mcp) | 5/5 | 401 | yes | yes | yes |  |
| [Neon](https://neon.com/docs/ai/neon-mcp-server) | 5/5 | 401 | yes | yes | yes |  |
| [Nest](https://nest.scales.baby/) (**Built by us**) | 5/5 | 401 | yes | yes | no |  |
| [Netlify](https://docs.netlify.com/build/build-with-ai/agent-setup-guides/agent-setup-overview/) | 5/5 | 401 | yes | yes | no |  |
| [Notion](https://developers.notion.com/guides/mcp/get-started-with-mcp) | 5/5 | 401 | yes | yes | yes |  |
| [PostHog](https://posthog.com/docs/model-context-protocol) | 5/5 | 401 | yes | yes | yes |  |
| [Sentry](https://mcp.sentry.dev/) | 5/5 | 401 | yes | yes | yes |  |
| [Square](https://developer.squareup.com/docs/mcp) | 5/5 | 401 | yes | yes | no |  |
| [Stripe](https://docs.stripe.com/mcp) | 5/5 | 401 | yes | yes | no |  |
| [Vercel](https://vercel.com/docs/agent-resources/vercel-mcp) | 5/5 | 401 | yes | yes | yes |  |
| [ClickUp](https://developer.clickup.com/docs/connect-an-ai-assistant-to-clickups-mcp-server) | 4/5 | 401 | yes | yes | yes | No `refresh_token` grant listed |
| [Figma](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/) | 4/5 | 401 | yes | yes | no | Does not list public clients (`none`) |
| [Prisma](https://www.prisma.io/mcp) | 4/5 | 401 | yes | yes | no | No `refresh_token` grant listed |
| [Webflow](https://developers.webflow.com/mcp/reference/getting-started) | 4/5 | 401 | yes | yes | no | Also lists `plain` |
| [Asana](https://developers.asana.com/docs/using-asanas-mcp-server) | 3/5 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [Box](https://developer.box.com/guides/box-mcp) | 3/5 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [GitHub](https://github.com/github/github-mcp-server) | 3/5 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [HubSpot](https://developers.hubspot.com/ai-tools/mcp) | 3/5 | 401 | yes | no | no | Does not list public clients (`none`). No automatic client setup listed |
| [Supabase](https://github.com/supabase-community/supabase-plugin/blob/main/README.md) | 3/5 | 401 | yes | yes | no | Does not list public clients (`none`). Also lists `plain` |
| [Slack](https://docs.slack.dev/ai/slack-mcp-server/) | 2/5 | 401 | yes | no | no | Resource URL differs from the one we used. Does not list public clients (`none`). No automatic client setup listed |
| [Hugging Face](https://huggingface.co/learn/context-course/unit2/mcp-clients) | Not scored | 401 | yes | yes | yes | Our request filter blocked a metadata link, so no score |
| [Context7](https://github.com/upstash/context7) | Not scored | 200 | yes | yes | yes | Starts without sign-in |
| [DeepWiki](https://docs.devin.ai/work-with-devin/deepwiki-mcp) | Not scored | 200 | n/a | n/a | n/a | Starts without sign-in |
| [Microsoft Learn](https://learn.microsoft.com/en-us/training/support/mcp) | Not scored | 200 | n/a | n/a | n/a | Starts without sign-in |
| [PayPal](https://developer.paypal.com/ai-tools/mcp-server) | Not scored | 404 | n/a | n/a | n/a | HTTP 404 |
<!-- summary:end -->

**[Interactive leaderboard](https://nest.scales.baby/mcp-leaderboard/)** · **[Test your own server](https://nest.scales.baby/mcp-checker/)** · [Full report](STATE-OF-REMOTE-MCP-2026.md) · [Per-request data](benchmark-results.json) · [Leaderboard JSON](leaderboard-data.json)

**[Submit a server](https://github.com/scales-baby/mcp-oauth-benchmark/issues/new?template=submit-server.yml)** · **[Request a re-test](https://github.com/scales-baby/mcp-oauth-benchmark/issues/new?template=retest-server.yml)** · [Contributing](CONTRIBUTING.md)

Context7 publishes OAuth metadata but starts without sign-in, so its "yes" cells are outside the 26.

**Who made this:** we build Nest, one of the servers in the table, and we maintain the [certifier](https://github.com/scales-baby/mcp-connector-certifier) that ran the checks. We also chose the scoring rules. Nest went through the same code as everyone else, and you can replay every score.

## What the score means

One point for each:

1. The signed-out 401 points to the sign-in metadata.
2. The protected resource metadata is valid and names the URL we used.
3. The authorization server metadata is valid, and lists public clients and refresh tokens.
4. PKCE S256 is listed, and the weaker `plain` method is not.
5. A client can set itself up, through Dynamic Client Registration (DCR) or a public Client ID Metadata Document (CIMD).

A warning costs the point, so this is a strict checklist. A lower score does not mean a server is broken. GitHub, Asana, Slack, HubSpot and Box, for example, may simply expect a client ID you create in advance. The exact rules are in [analysis.mjs](analysis.mjs) and the [report](STATE-OF-REMOTE-MCP-2026.md#scoring-and-exceptions).

## What this does not tell you

- **Whether sign-in works.** We never signed in, registered a client, exchanged a token or called a tool. The Claude and ChatGPT sign-in success rate is unknown.
- **How secure a server is.** This is not a security audit, a ranking of products or a directory approval.
- **How the wider ecosystem looks.** These are 30 hand-picked servers, tested once, from one network, within about two minutes. Servers may have changed since.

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

`npm run verify` recomputes every score from the stored observations and compares the JSON, report, chart, checksums and the tables above byte for byte. CI runs the same three checks on Node 22 and 24. On Linux you can use `sha256sum -c SHA256SUMS`.

This proves the scores follow from the recorded observations. It cannot replay a past HTTP response. For that, take a new snapshot.

## Take a new snapshot

This does contact all 30 servers. Check each provider's current instructions in [endpoints.json](endpoints.json) first, and please don't run it on a schedule. The recorded run used Node 26.10.0.

```sh
npm run build:cli
npm run test:cli
npm run collect -- --run=my-snapshot
node publish.mjs .run-my-snapshot/observations.json
npm run verify
```

- `build:cli` fetches the [certifier at commit 4b0e3dd](https://github.com/scales-baby/mcp-connector-certifier/tree/4b0e3ddc6c73af0b459caa40fd64be18fc4fa4dc) and builds it in `.certifier/`. It needs Git and npm. `collect` refuses to start unless the built files match the recorded hashes.
- `test:cli` runs that CLI against a fake server, to show that only discovery requests get out.
- `collect` sends each server one `initialize` and at most six public metadata GETs, at least 1.1 seconds apart. It follows no redirects, makes no retries and stops on a rate limit. [policy.mjs](policy.mjs) blocks everything else.
- `publish.mjs` replaces the results in this folder and the tables above. The rest of this README, and the notes in the report, describe the 2026-12-23 run, so review them before you share new numbers.

If a run is interrupted, `collect` will not repeat a request it may already have sent. Start again with a new `--run` label.

## Check your own server

The quickest way is the [Nest MCP Checker](https://nest.scales.baby/mcp-checker/). Paste a public MCP URL and get a score out of 100. It uses a different, longer checklist, so its score will not match the one here.

To run the same five checks as this benchmark, use the [certifier](https://github.com/scales-baby/mcp-connector-certifier) with `--summary`:

```sh
npx --allow-remote=all https://github.com/scales-baby/mcp-connector-certifier/releases/download/v1.1.0/mcp-connector-certifier-1.1.0.tgz --url https://your-mcp.example.com/mcp --summary
```

npm 12 needs `--allow-remote=all` to install from a URL.

For a deeper check, leave out `--summary`. The full run does much more than this benchmark did. By default it registers up to two OAuth clients, tries two unsafe registrations, sends invalid requests and can call read-only tools. Add `--no-register --no-calls` to turn off the registrations and tool calls, and only point it at servers you are allowed to test.

To link your README to the checker, add this badge:

[![Checked with Nest MCP Checker](https://nest.scales.baby/api/mcp-badge)](https://nest.scales.baby/mcp-checker/)

```markdown
[![Checked with Nest MCP Checker](https://nest.scales.baby/api/mcp-badge)](https://nest.scales.baby/mcp-checker/)
```

The badge is a link. It does not run the check or prove a score.

## What is in the data

- [benchmark-results.json](benchmark-results.json) has every request in order, with its status, timing and selected OAuth fields, plus the tool version, limits and file hashes. Read `analysis` for results. The raw `cli` statuses are kept for audit and include failures caused by our own request filter.
- [leaderboard-data.json](leaderboard-data.json) has one entry per server. `score` is `null` when we could not score it, which is not the same as zero.
- [endpoints.json](endpoints.json) lists each URL and the provider page we took it from.
- [findings.html](findings.html) is a small chart of the most common gaps.

There are no response bodies, cookies, session IDs, tokens or account data in the files.

## License

[MIT](LICENSE)
