#!/usr/bin/env bash
# HTTP smoke test against a running app (default http://127.0.0.1:3000). Simulation network only.
set -euo pipefail
BASE=${BASE:-http://127.0.0.1:3000}
J=$(mktemp); trap 'rm -f $J' EXIT
c(){ curl -sS -b "$J" -c "$J" -H 'content-type: application/json' "$@"; }
py(){ python3 -c "import sys,json;d=json.load(sys.stdin);$1"; }
c -X POST $BASE/api/session -d '{"user_id":"usr_bola"}' >/dev/null
SID=$(c "$BASE/api/services?q=csv" | py "print([r for r in d['results'] if r['name'].startswith('CSV')][0]['service_id'])"); echo "service $SID"
TMP=$(mktemp --suffix=.csv); printf 'id,email\n1, A@X.COM \n' > $TMP
F=$(curl -sS -b "$J" -F "file=@$TMP;type=text/csv" $BASE/api/files); echo "uploaded sha256 $(echo "$F" | py "print(d['sha256'])")"
INPUTS=$(python3 -c "import json,sys;f=json.loads(sys.argv[1]);print(json.dumps({'source_csv':f,'target_schema':'id:integer\nemail:email','cleaning_rules':'trim','row_removal_policy':'never_remove'}))" "$F")
P=$(c -X POST $BASE/api/jobs/prepare -d "{\"service_id\":\"$SID\",\"version\":1,\"inputs\":$INPUTS}"); echo "agreement $(echo "$P" | py "print(d['agreement_hash'])")"
JOB=$(c -X POST $BASE/api/jobs -d "{\"prepared\":$P,\"inputs\":$INPUTS}"); JID=$(echo "$JOB" | py "print(d['job_id'])"); echo "job $JID $(echo "$JOB" | py "print(d['status'], d['contract']['delivery_deadline'])")"
K=$(c -X POST $BASE/api/agent-keys -d '{"label":"smoke agent","scopes":["services:read","jobs:read","records:read","jobs:prepare"],"spending_limit":"0"}' | py "print(d['key'])")
m(){ curl -sS -H "authorization: Bearer $K" -H 'content-type: application/json' $BASE/api/mcp -d "$1"; }
echo "mcp tools: $(m '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | py "print([t['name'] for t in d['result']['tools']])")"
echo "mcp job status: $(m "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/call\",\"params\":{\"name\":\"get_job_status\",\"arguments\":{\"job_id\":\"$JID\"}}}" | py "print(json.loads(d['result']['content'][0]['text'])['status'])")"
echo "mcp create_job without scope: $(m '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_job","arguments":{}}}' | py "print(json.loads(d['result']['content'][0]['text'])['error']['code'])")"
echo "agent publish attempt: $(curl -sS -H "authorization: Bearer $K" -H 'content-type: application/json' $BASE/api/services -d '{}' | py "print(d['error']['code'])")"
echo "openapi paths: $(curl -sS $BASE/api/openapi.json | py "print(len(d['paths']))")"
echo SMOKE OK
