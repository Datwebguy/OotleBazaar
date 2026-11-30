#!/usr/bin/env bash
# Start local Postgres (if installed as a service) and the production build of the app on :3000.
set -e
cd "$(dirname "$0")/.."
(service postgresql start >/dev/null 2>&1 || true)
[ -f .next/BUILD_ID ] || npx next build
pkill -f next-server 2>/dev/null || true
nohup npx next start -p 3000 > /tmp/ootle-bazaar-next.log 2>&1 &
for i in $(seq 1 60); do curl -s http://127.0.0.1:3000/api/session | grep -q usr_ && echo "app up on :3000" && exit 0; sleep 1; done
echo "app did not start; see /tmp/ootle-bazaar-next.log"; exit 1
