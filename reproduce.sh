set -euo pipefail
work=$(mktemp -d ./replay.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
curl -fsSL --proto '=https' --proto-redir '=https' --max-time 45 https://github.com/elenakhripkova1185-ops/raywink-tools/releases/download/v1.4.0/raywink-tools-1.4.0.tgz -o "$work/sdk.tgz"
echo "e0511c627d2c172009d162a91286d756b1b7fb9223d0428c8b2986f86bd0cd97  $work/sdk.tgz" | sha256sum -c -
mkdir -p "$work/node_modules/raywink-tools"
tar -xzf "$work/sdk.tgz" --strip-components=1 -C "$work/node_modules/raywink-tools"
cp reproduction.mjs "$work/"
node --import tsx "$work/reproduction.mjs"
