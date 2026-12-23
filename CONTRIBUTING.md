# Contributing

## Submit a server

[Open the submission form](https://github.com/scales-baby/mcp-oauth-benchmark/issues/new?template=submit-server.yml). It asks for the server name, its official Remote MCP URL, the docs page that shows that URL, and whether you maintain it.

A server is a good fit when:

- it is public and uses an HTTPS URL
- the provider's own docs publish that exact URL
- anyone can send it a signed-out request without a private link or key

We review each suggestion for the next snapshot. Opening an issue does not add a server automatically. Servers that start without sign-in are welcome, but they are listed as "Not scored".

## Request a re-test

Fixed something since the 2026-12-23 snapshot? Check it with one of the options below, then [open the re-test form](https://github.com/scales-baby/mcp-oauth-benchmark/issues/new?template=retest-server.yml).

A lower score does not mean a server is broken. Some providers expect a client ID you create in advance, and that can be a deliberate choice.

Published results are a dated record, so we do not edit a single score. A new result appears when we publish a new snapshot.

## Check a server yourself

**In the browser:** paste the URL into the [Nest MCP Checker](https://nest.scales.baby/mcp-checker/). It runs live and gives a score out of 100. Its checklist is longer than this benchmark's, so the two scores will not match.

**In the terminal:** use [mcp-connector-certifier v1.2.0](https://github.com/scales-baby/mcp-connector-certifier/releases/tag/v1.2.0) with `--summary` for the same five checks as the leaderboard score. You need Node 22 or later.

```sh
npx --yes --allow-remote=all https://github.com/scales-baby/mcp-connector-certifier/releases/download/v1.2.0/mcp-connector-certifier-1.2.0.tgz --url https://your-mcp.example.com/mcp --summary
```

Keep `--allow-remote=all`. The certifier installs from a GitHub release, and npm 12 blocks installs from a URL without that flag. npm 10 and 11 accept it too.

`--summary` sends one signed-out `initialize` and up to six metadata GETs. It does not sign in, register a client or call a tool.

| Exit code | Meaning |
| --- | --- |
| 0 | 5/5 |
| 1 | Scored below 5/5 |
| 2 | Not scored |
| 3 | The command could not run |

For the directory column, use `--directory-check` instead. It is also signed out and read-only. It exits with 0 when ready, 1 when a check failed and 2 when something could not be proven.

Without either flag, the certifier runs its full check, which can register OAuth clients and call read-only tools. Only run that on servers you are allowed to test.

## Change the code or docs

Run the same offline checks as CI before you open a pull request. There is nothing to install, and they contact no listed server.

```sh
shasum -a 256 -c SHA256SUMS
npm run verify
npm test
```

On Linux you can use `sha256sum -c SHA256SUMS`.

Please do not edit `benchmark-results.json`, `directory-results.json`, `leaderboard-data.json` or the results tables in the README by hand. They are generated from recorded observations, and CI rejects files that do not match.

## Keep it public

Issues and pull requests are public. Never include tokens, cookies, private URLs or account data. If you find a security problem in a listed server, report it to that provider privately, not here.
