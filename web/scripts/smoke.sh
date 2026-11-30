#!/usr/bin/env bash
# HTTP smoke test against a running app (default http://127.0.0.1:3000). Practice mode only: no wallet, no real funds.
set -euo pipefail
BASE=${BASE:-http://127.0.0.1:3000}
J=$(mktemp); trap 'rm -f $J' EXIT
c(){ curl -sS -b "$J" -c "$J" -H 'content-type: application/json' "$@"; }
py(){ python3 -c "import sys,json;d=json.load(sys.stdin);$1"; }
fail(){ echo "SMOKE FAIL: $1"; exit 1; }

echo "visitor sees $(curl -sS "$BASE/api/services" | py "print(len(d['results']))") listings (practice data must never appear publicly)"
[ "$(curl -sS "$BASE/api/services" | py "print(len(d['results']))")" = "0" ] || fail "public marketplace should hold no practice listings in a fresh run"

# Cookies are signed: an unsigned or forged cookie is not a session
for v in usr_anything "usr_anything.9999999999999.forged"; do
  A=$(curl -sS -H "cookie: bazaar_session=$v" "$BASE/api/session" | py "print(d['actor'])")
  [ "$A" = "None" ] || fail "forged cookie '$v' was accepted"
done
echo "forged cookies rejected"

# Practice session: private buyer and provider
c -X POST $BASE/api/session -d '{"practice":true}' | py "assert d['ok']"
c "$BASE/api/session" | py "assert d['practice'] and [p['role'] for p in d['personas']]==['buyer','provider'], d; print('practice session with', [p['display_name'] for p in d['personas']])"
c -X POST $BASE/api/session -d '{"persona":"provider"}' | py "assert d['ok']"
c -X POST $BASE/api/session -d '{"user_id":"usr_someone_else"}' | py "assert d['error']['code']=='INVALID_INPUT', d; print('arbitrary user switch refused')"

# Wallet sign-in: challenge issued, forged proof refused, replay refused
CH=$(c -X POST $BASE/api/auth/challenge -d '{}')
MSG=$(echo "$CH" | py "print(json.dumps(d['message']))")
echo "$CH" | py "assert 'wants you to sign in with your Tari account' in d['message'] and 'Network: esmeralda' in d['message'] and d['nonce'], d; print('sign-in challenge issued')"
R=$(c -X POST $BASE/api/auth/verify -d "{\"message\":$MSG,\"walletAddress\":\"otl_esm_1nonsense\",\"publicNonce\":\"00\",\"signature\":\"00\"}")
echo "$R" | py "assert d['error']['code']=='INVALID_SIGNATURE', d; print('forged sign-in refused')"
R=$(c -X POST $BASE/api/auth/verify -d "{\"message\":$MSG,\"walletAddress\":\"otl_esm_1nonsense\",\"publicNonce\":\"00\",\"signature\":\"00\"}")
echo "$R" | py "assert d['error']['code']=='INVALID_CHALLENGE', d; print('used challenge cannot be replayed')"

# Agent keys: limited scopes; publishing and spending are not available to them
K=$(c -X POST $BASE/api/agent-keys -d '{"label":"smoke agent","scopes":["services:read","jobs:read","records:read","jobs:prepare"],"spending_limit":"0"}' | py "print(d['key'])")
m(){ curl -sS -H "authorization: Bearer $K" -H 'content-type: application/json' $BASE/api/mcp -d "$1"; }
echo "mcp tools: $(m '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | py "print([t['name'] for t in d['result']['tools']])")"
echo "mcp create_job without scope: $(m '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_job","arguments":{}}}' | py "print(json.loads(d['result']['content'][0]['text'])['error']['code'])")"
echo "agent publish attempt: $(curl -sS -H "authorization: Bearer $K" -H 'content-type: application/json' $BASE/api/services -d '{}' | py "print(d['error']['code'])")"
echo "openapi paths: $(curl -sS $BASE/api/openapi.json | py "print(len(d['paths']))")"

# Leaving practice ends the session
c -X POST $BASE/api/auth/logout -d '{}' | py "assert d['ok']"
c "$BASE/api/session" | py "assert d['actor'] is None, d; print('signed out')"
echo SMOKE OK
