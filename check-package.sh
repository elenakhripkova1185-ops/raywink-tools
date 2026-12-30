set -euo pipefail
work=$(mktemp -d ./consumer.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
archive=$(npm pack --ignore-scripts --silent --pack-destination "$work")
dest="$work/node_modules/raywink-tools"
mkdir -p "$dest"
tar -xzf "$work/$archive" --strip-components=1 -C "$dest"
sha256sum "$work/$archive"
cat > "$work/check.mjs" <<'EOF'
import assert from "node:assert/strict";
import {quoteFirstBuy,inspectExternal} from "raywink-tools";
assert.equal(typeof inspectExternal,"function");
assert.equal(quoteFirstBuy(100000000n).expectedTokensRaw,"1194170345786034");
EOF
node --import tsx "$work/check.mjs"
