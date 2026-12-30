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
import {simulator,quoteFirstBuy,inspectExternal} from "raywink-tools";
assert.equal(typeof inspectExternal,"function");
assert.equal(quoteFirstBuy(100000000n).expectedTokensRaw,"1194170345786034");
const buy=simulator.step(simulator.start,true,1000000000n);
const sell=simulator.step(buy.state,false,buy.output);
assert.deepEqual([buy.output,sell.output,sell.state.reserve,sell.state.tokens],[11856736053538119n,960399999n,1n,0n]);
EOF
node --import tsx "$work/check.mjs"
