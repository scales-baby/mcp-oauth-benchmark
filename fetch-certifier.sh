#!/bin/sh
# Download the published certifier v1.2.0 release and check it before unpacking.
# It has no runtime dependencies, so there is nothing else to install.
set -eu
cd "$(dirname "$0")"
sum=22191a512b9cb4aabda3c96bdd222ab6f9af00372689ed832f6210fb8a32838c
dir=.certifier-v1.2.0
if [ ! -e "$dir" ]; then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  curl --fail --silent --show-error --location --proto '=https' --output "$tmp/certifier.tgz" \
    https://github.com/scales-baby/mcp-connector-certifier/releases/download/v1.2.0/mcp-connector-certifier-1.2.0.tgz
  node -e 'const [f,want]=process.argv.slice(1);const got=crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");if(got!==want)throw new Error("Unexpected tarball "+got)' "$tmp/certifier.tgz" "$sum"
  mkdir "$tmp/out"
  tar -xzf "$tmp/certifier.tgz" -C "$tmp/out"
  mv "$tmp/out/package" "$dir"
fi
node "$dir/dist/cli.js" --version
