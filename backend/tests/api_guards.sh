#!/usr/bin/env bash
# API guard smoke tests for the Gold X backend.
#
# Usage:
#   BASE_URL=http://localhost:8085/api bash backend/tests/api_guards.sh
#
# Expects a running backend. Exits non-zero if any assertion fails.
# NOTE: these tests intentionally mutate demo data (a few users/agents are
# created), so run them against a disposable/dev instance. Records persist when
# PostgreSQL is connected.

set -uo pipefail

BASE_URL="${BASE_URL:-http://localhost:8085/api}"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@goldx.io}"
ADMIN_PASS="${ADMIN_PASS:-admin123}"
AGENT_EMAIL="${AGENT_EMAIL:-agent@goldx.io}"
AGENT_PASS="${AGENT_PASS:-agent123}"
USER_EMAIL="${USER_EMAIL:-user@goldx.io}"
USER_PASS="${USER_PASS:-user123}"

PASS=0
FAIL=0
TMP_DIR="$(mktemp -d)"
cleanup() {
  if [ -n "${ADMIN_TOKEN:-}" ] && [ -f "$TMP_DIR/gw_orig" ]; then
    request PUT /gateway "$ADMIN_TOKEN" "$(cat "$TMP_DIR/gw_orig")" >/dev/null || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

pass() { PASS=$((PASS + 1)); printf '  \033[32mPASS\033[0m %s\n' "$1"; }
fail() { FAIL=$((FAIL + 1)); printf '  \033[31mFAIL\033[0m %s (expected %s, got %s)\n' "$1" "$2" "$3"; }

assert_status() {
  local label=$1 expected=$2 actual=$3
  if [ "$actual" = "$expected" ]; then pass "$label"; else fail "$label" "$expected" "$actual"; fi
}

# request METHOD PATH TOKEN [BODY] — writes the response body to $TMP_DIR/body
# and prints the HTTP status code.
request() {
  local method=${1:-GET} path=${2:-/} token=${3:-} body=${4:-}
  local args=(-s -o "$TMP_DIR/body" -w '%{http_code}' -X "$method" -H 'Content-Type: application/json')
  [ -n "$token" ] && args+=(-H "Authorization: Bearer $token")
  [ -n "$body" ] && args+=(-d "$body")
  curl "${args[@]}" "$BASE_URL$path"
}

# expect_status LABEL EXPECTED METHOD PATH TOKEN [BODY]
expect_status() {
  local label=$1 expected=$2 method=$3 path=$4 token=${5:-} body=${6:-}
  assert_status "$label" "$expected" "$(request "$method" "$path" "$token" "$body")"
}

json_field() {
  python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get(sys.argv[2], ""))' "$TMP_DIR/body" "$1"
}

login() {
  local email=$1 password=$2 role=$3
  local body
  body=$(printf '{"email":"%s","password":"%s","role":"%s"}' "$email" "$password" "$role")
  request POST /auth/login '' "$body" >/dev/null
  json_field token
}

echo "Gold X API guard tests — $BASE_URL"

echo
echo "== Authentication =="
ADMIN_BODY=$(printf '{"email":"%s","password":"%s","role":"admin"}' "$ADMIN_EMAIL" "$ADMIN_PASS")
AGENT_BODY=$(printf '{"email":"%s","password":"%s","role":"agent"}' "$AGENT_EMAIL" "$AGENT_PASS")
USER_BODY=$(printf '{"email":"%s","password":"%s","role":"user"}' "$USER_EMAIL" "$USER_PASS")
ADMIN_TOKEN=$(login "$ADMIN_EMAIL" "$ADMIN_PASS" admin)
AGENT_TOKEN=$(login "$AGENT_EMAIL" "$AGENT_PASS" agent)
USER_TOKEN=$(login "$USER_EMAIL" "$USER_PASS" user)
expect_status 'admin login' 200 POST /auth/login '' "$ADMIN_BODY"
expect_status 'agent login' 200 POST /auth/login '' "$AGENT_BODY"
expect_status 'user login' 200 POST /auth/login '' "$USER_BODY"
expect_status 'wrong password rejected' 401 POST /auth/login '' \
  "$(printf '{"email":"%s","password":"wrong","role":"admin"}' "$ADMIN_EMAIL")"
expect_status 'protected route without token' 401 GET /admin/stats ''

echo
echo "== Role access matrix =="
check_access() {
  local role=$1 token=$2 path=$3 expected=$4
  expect_status "$role $path" "$expected" GET "$path" "$token"
}

for path in /admin/stats /admin/fraud-alerts /admin/system-health /admin/commissions/rates /admin/policy; do
  check_access admin "$ADMIN_TOKEN" "$path" 200
  check_access agent "$AGENT_TOKEN" "$path" 403
  check_access user "$USER_TOKEN" "$path" 403
done

check_access agent "$AGENT_TOKEN" /agent/stats 200
check_access agent "$AGENT_TOKEN" /agent/campaigns 200
check_access user "$USER_TOKEN" /agent/stats 200
check_access user "$USER_TOKEN" /agent/campaigns 200

check_access user "$USER_TOKEN" /user/stats 200
check_access user "$USER_TOKEN" /user/bank-accounts 200
check_access user "$USER_TOKEN" /users 200
check_access user "$USER_TOKEN" /agents 200
check_access agent "$AGENT_TOKEN" /users 200
check_access admin "$ADMIN_TOKEN" /users 200

echo
echo "== Caller identity forced (spoofed userId overridden cleanly) =="
# Manual POST /deposits checks require cryptoPaymentMode="manual"; restore original gateway at EXIT.
request GET /gateway "$ADMIN_TOKEN" >/dev/null
cp "$TMP_DIR/body" "$TMP_DIR/gw_orig"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); d["cryptoPaymentMode"]="manual"; open(sys.argv[2],"w").write(json.dumps(d))' "$TMP_DIR/gw_orig" "$TMP_DIR/gw_manual"
request PUT /gateway "$ADMIN_TOKEN" "$(cat "$TMP_DIR/gw_manual")" >/dev/null
TS=$(date +%s)
expect_status 'agent deposit with spoofed userId forces own ID' 201 POST /deposits "$AGENT_TOKEN" \
  "$(printf '{"userId":"user_1","amount":500,"method":"USDT (BEP20)","referenceUtr":"GUARD-AGT-%s"}' "$TS")"
AGENT_DEP_OWNER=$(json_field userId)
assert_status 'spoofed agent deposit owned by agent_1' 'agent_1' "$AGENT_DEP_OWNER"

expect_status 'agent KYC with spoofed userId forces own ID' 201 POST /kyc "$AGENT_TOKEN" \
  "$(printf '{"userId":"user_1","documentType":"Aadhaar Card","documentNo":"GUARD1-%s","panNo":"ABCDE1234F"}' "$TS")"
AGENT_KYC_OWNER=$(json_field userId)
assert_status 'spoofed agent KYC owned by agent_1' 'agent_1' "$AGENT_KYC_OWNER"

expect_status 'agent early-close other user investment rejected (404/403)' 404 POST /investments/early-close "$AGENT_TOKEN" \
  '{"investmentId":"INV-1001","userId":"user_1"}'

echo
echo "== Identity cannot be spoofed =="
# A campaign forging agentId must still be owned by the authenticated agent.
request GET /agents "$AGENT_TOKEN" >/dev/null
AGENT_CODE=$(python3 - "$TMP_DIR/body" <<'PY'
import json, sys
agents = json.load(open(sys.argv[1]))
print(agents[0].get('agentId') if agents else '')
PY
)
expect_status 'spoofed campaign accepted' 201 POST /agent/campaigns "$AGENT_TOKEN" \
  "$(printf '{"agentId":"GX-AG-SPOOF","name":"Guard Test %s","tag":"guard_%s"}' "$TS" "$TS")"
SPOOF_CODE=$(json_field agentId)
if [ -n "$AGENT_CODE" ] && [ "$SPOOF_CODE" = "$AGENT_CODE" ]; then
  pass 'campaign agentId forced to authenticated agent'
else
  fail 'campaign agentId forced to authenticated agent' "$AGENT_CODE" "$SPOOF_CODE"
fi

# A user submitting a deposit with someone else's userId must be forced to self.
request GET /user/stats "$USER_TOKEN" >/dev/null
USER_ID=$(python3 - "$TMP_DIR/body" <<'PY'
import json, sys
print(json.load(open(sys.argv[1]))['user']['id'])
PY
)
expect_status 'user deposit with spoofed userId accepted' 201 POST /deposits "$USER_TOKEN" \
  "$(printf '{"userId":"agent_1","amount":500,"method":"USDT (TRC20)","referenceUtr":"GUARD-USR-%s"}' "$TS")"
DEPOSIT_OWNER=$(json_field userId)
if [ -n "$USER_ID" ] && [ "$DEPOSIT_OWNER" = "$USER_ID" ]; then
  pass 'deposit userId forced to authenticated user'
else
  fail 'deposit userId forced to authenticated user' "$USER_ID" "$DEPOSIT_OWNER"
fi

echo
echo "== Public registration =="
expect_status 'cannot self-register as admin' 400 POST /auth/register '' \
  '{"name":"Guard","email":"guard.admin@goldx.io","password":"x123456","role":"admin"}'
UNIQUE_EMAIL="guard.$TS@goldx.io"
RANK_BODY=$(printf '{"name":"Guard User","email":"%s","password":"x123456","role":"user","rank":"Apex Founder"}' "$UNIQUE_EMAIL")
expect_status 'public user registration allowed' 201 POST /auth/register '' "$RANK_BODY"
REGISTERED_RANK=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["user"]["rank"])' "$TMP_DIR/body")
if [ "$REGISTERED_RANK" = "Bronze Partner" ]; then
  pass 'public registration cannot self-assign rank'
else
  fail 'public registration cannot self-assign rank' 'Bronze Partner' "$REGISTERED_RANK"
fi
REGISTERED_ROLE=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["user"]["role"])' "$TMP_DIR/body")
assert_status 'public registration always creates unified partner role (agent)' 'agent' "$REGISTERED_ROLE"

echo
echo "== Agent codes are admin-issued and unique =="
expect_status 'agent cannot create an agent' 403 POST /admin/agents "$AGENT_TOKEN" \
  "$(printf '{"name":"Bad Agent","email":"bad.agent.%s@goldx.io","password":"Agent@12345"}' "$TS")"
expect_status 'admin agent creation requires a password' 400 POST /admin/agents "$ADMIN_TOKEN" \
  "$(printf '{"name":"No Password Agent","email":"nopass.%s@goldx.io"}' "$TS")"
AGENT_A_EMAIL="guard.agenta.$TS@goldx.io"
expect_status 'admin creates agent A' 201 POST /admin/agents "$ADMIN_TOKEN" \
  "$(printf '{"name":"Guard Agent A","email":"%s","password":"Agent@12345"}' "$AGENT_A_EMAIL")"
CODE_A=$(json_field agentId)
expect_status 'admin creates agent B' 201 POST /admin/agents "$ADMIN_TOKEN" \
  "$(printf '{"name":"Guard Agent B","email":"guard.agentb.%s@goldx.io","password":"Agent@12345"}' "$TS")"
CODE_B=$(json_field agentId)
expect_status 'admin-created agent can sign in' 200 POST /auth/login '' \
  "$(printf '{"email":"%s","password":"Agent@12345","role":"agent"}' "$AGENT_A_EMAIL")"
if [ -n "$CODE_A" ] && [ -n "$CODE_B" ] && [ "$CODE_A" != "$CODE_B" ]; then
  pass 'new agent codes are unique'
else
  fail 'new agent codes are unique' 'distinct codes' "$CODE_A / $CODE_B"
fi
if [[ "$CODE_A" =~ ^GX-AG-[0-9]{4}$ && "$CODE_B" =~ ^GX-AG-[0-9]{4}$ ]]; then
  pass 'agent codes use the GX-AG-NNNN format'
else
  fail 'agent codes use the GX-AG-NNNN format' 'GX-AG-NNNN' "$CODE_A / $CODE_B"
fi
request GET /agents "$ADMIN_TOKEN" >/dev/null
UNIQUE_AGENTS=$(python3 - "$TMP_DIR/body" <<'PY'
import json, sys
agents = json.load(open(sys.argv[1]))
codes = [a.get('agentId') for a in agents if a.get('role') == 'agent' and a.get('agentId')]
print('OK' if codes and len(codes) == len(set(codes)) else 'FAIL')
PY
)
assert_status 'all agent codes platform-wide are unique' 'OK' "$UNIQUE_AGENTS"

echo
printf 'TOTAL: %s passed, %s failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
