#!/usr/bin/env bash
# Usage: bash scripts/release-scaffold-check.sh <version>
# Run by the release workflow once the @helenite packages are published to npm: scaffolds app-vite, app-docs, app-site
# and plugin with --packages-version <version>, then installs each from npm and builds it (and tests the plugin), as a
# user would. The registry lags behind a fresh publish (by 5 minutes at times), so it first waits, once, until npm
# serves every published package's <version>, its tarball too. --prefer-online makes npm ask again each time: it
# otherwise keeps a package's list of versions for 5 minutes, and retries against a list that lacks the new one.
set -euo pipefail
version="${1:?usage: release-scaffold-check.sh X.Y.Z}"
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# The packages scripts/release-packages.mjs publishes (@helenite/<dir>, and create-helenite).
wait_for_npm() {
  local deadline=$((SECONDS + 600)) name tarball
  for name in @helenite/types @helenite/ui @helenite/ui-kit @helenite/connectors create-helenite; do
    until tarball="$(npm view --prefer-online "$name@$version" dist.tarball 2>/dev/null)" && [ -n "$tarball" ] &&
      curl -sfIo /dev/null "$tarball"; do
      if ((SECONDS >= deadline)); then
        echo "::error::npm still does not serve $name@$version after 10 minutes"
        return 1
      fi
      echo "Waiting for $name@$version on npm."
      sleep 15
    done
    echo "npm serves $name@$version (${SECONDS}s)."
  done
}

# A second guard: the registry's servers do not all catch up at the same moment.
install_with_retry() {
  local deadline=$((SECONDS + 600))
  until npm install --prefer-online --no-audit --no-fund; do
    if ((SECONDS >= deadline)); then
      echo "::error::npm install still fails after 10 minutes in $(pwd)"
      return 1
    fi
    echo "npm install failed; the registry may not have @helenite $version yet. Retrying in 15s."
    sleep 15
  done
}

wait_for_npm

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
