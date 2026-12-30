#!/usr/bin/env bash
# Usage: bash scripts/release-scaffold-check.sh <version>
# Run by the release workflow once the @helenite packages are on npm: scaffolds app-vite, app-docs, app-site and plugin
# with --packages-version <version>, then installs each from npm and builds it (and tests the plugin), as a user would.
# npm install is retried for up to 10 minutes, since the registry can lag behind a fresh publish (a new package took 5).
set -euo pipefail
version="${1:?usage: release-scaffold-check.sh X.Y.Z}"
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

install_with_retry() {
  local deadline=$((SECONDS + 600))
  until npm install --no-audit --no-fund; do
    if ((SECONDS >= deadline)); then
      echo "::error::npm install still fails after 10 minutes in $(pwd)"
      return 1
    fi
    echo "npm install failed; the registry may not have @helenite $version yet. Retrying in 15s."
    sleep 15
  done
}

for template in app-vite app-docs app-site plugin; do
  echo "::group::$template"
  dir="$work/Apps/Check-$template"
  node "$root/packages/create-helenite/bin.mjs" "$dir" --template "$template" --name "Check $template" --packages-version "$version"
  grep -q "\"\\^$version\"" "$dir/package.json" || { echo "::error::$template's package.json does not ask for ^$version"; exit 1; }
  (
    cd "$dir"
    install_with_retry
    npm run build
    if [ "$template" = plugin ]; then npm test; fi
    if [ "$template" = app-vite ]; then npm run check:db; fi
  )
  echo "::endgroup::"
done
echo "app-vite, app-docs, app-site and plugin install and build from npm at $version."
