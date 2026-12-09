#!/usr/bin/env bash
# Creates players lt1..ltN under admin1 and gives each of them chips, so the load test has players to use.
# Run:  SUPER_PASS='your-superadmin-password' bash loadtest/setup-players.sh
set -euo pipefail

API=${API:-http://localhost:3000}
N=${N:-40}
CHIPS=${CHIPS:-10000}
SUPER_USER=${SUPER_USER:-superadmin1234}
: "${SUPER_PASS:?Set SUPER_PASS to the superadmin password}"
J='Content-Type: application/json'

jget() {
  node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{let v=JSON.parse(d);for(const k of process.argv[1].split("."))v=v?.[k];console.log(v)})' "$1"
}
login() {
  curl -s -X POST "$API/auth/login" -H "$J" -d "{\"username\":\"$1\",\"password\":\"$2\"}" | jget accessToken
}

# SUPER=$(login "$SUPER_USER" "$SUPER_PASS")
SUPER=$(curl -s -X POST "$API/auth/superadmin/login" -H "$J" -d "{\"username\":\"$SUPER_USER\",\"password\":\"$SUPER_PASS\"}" | jget accessToken)

ADMIN=$(login admin1 Admin12345)
ADMIN_ID=$(curl -s "$API/auth/me" -H "Authorization: Bearer $ADMIN" | jget id)

echo "Minting $((N * CHIPS)) credits to admin1..."
curl -s -o /dev/null -X POST "$API/ledger/mint" -H "$J" -H "Authorization: Bearer $SUPER" \
  -H "Idempotency-Key: lt-setup-$(date +%s)" \
  -d "{\"adminId\":\"$ADMIN_ID\",\"amount\":$((N * CHIPS))}"

echo "Creating players lt1..lt$N (existing ones are skipped)..."
for i in $(seq 1 "$N"); do
  curl -s -o /dev/null -X POST "$API/users/players" -H "$J" -H "Authorization: Bearer $ADMIN" \
    -d "{\"username\":\"lt$i\",\"password\":\"Player12345\"}"
done

echo "Giving each player $CHIPS chips..."
IDS=$(curl -s "$API/users" -H "Authorization: Bearer $ADMIN" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{for(const u of JSON.parse(d)) if(/^lt\d+$/.test(u.username)) console.log(u.id)})')
for ID in $IDS; do
  curl -s -o /dev/null -X POST "$API/ledger/give" -H "$J" -H "Authorization: Bearer $ADMIN" \
    -d "{\"playerId\":\"$ID\",\"amount\":$CHIPS}"
done
echo "Done."