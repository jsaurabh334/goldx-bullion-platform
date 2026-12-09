#!/usr/bin/env bash
# Happy-path workflow smoke tests for the Gold X backend.
# Usage: BASE_URL=http://localhost:8085/api bash backend/tests/api_workflows.sh
# NOTE: mutates dev data. Run against a disposable/dev instance.

set -uo pipefail
BASE_URL="${BASE_URL:-http://localhost:8085/api}"
PASS=0; FAIL=0
TMP=$(mktemp -d)
cleanup() {
  if [ -n "${ADMIN:-}" ] && [ -f "$TMP/gw_orig" ]; then
    req PUT /gateway "$ADMIN" "$(cat "$TMP/gw_orig")" >/dev/null || true
  fi
  rm -rf "$TMP"
}
trap cleanup EXIT

pass() { PASS=$((PASS + 1)); printf '  \033[32mPASS\033[0m %s\n' "$1"; }
fail() { FAIL=$((FAIL + 1)); printf '  \033[31mFAIL\033[0m %s (expected %s, got %s)\n' "$1" "$2" "$3"; }

req() {
  local method=$1 path=$2 token=${3:-} body=${4:-}
  local args=(-s -o "$TMP/body" -w '%{http_code}' -X "$method" -H 'Content-Type: application/json')
  [ -n "$token" ] && args+=(-H "Authorization: Bearer $token")
  [ -n "$body" ] && args+=(-d "$body")
  curl "${args[@]}" "$BASE_URL$path"
}
expect() { local label=$1 expected=$2 actual=$3; if [ "$actual" = "$expected" ]; then pass "$label"; else fail "$label" "$expected" "$actual"; fi; }
field() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get(sys.argv[2], ""))' "$TMP/body" "$1"; }
login() { req POST /auth/login '' "$(printf '{"email":"%s","password":"%s","role":"%s"}' "$1" "$2" "$3")" >/dev/null; field token; }
TS=$(date +%s)

echo "Gold X workflow smoke tests — $BASE_URL"
ADMIN=$(login admin@goldx.io admin123 admin)
AGENT=$(login agent@goldx.io agent123 agent)
USER=$(login user@goldx.io user123 user)

echo; echo "== User money flow =="
# Temporarily switch to manual mode for manual UTR deposit checks; restored on EXIT.
req GET /gateway "$ADMIN" >/dev/null
cp "$TMP/body" "$TMP/gw_orig"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); d["cryptoPaymentMode"]="manual"; open(sys.argv[2],"w").write(json.dumps(d))' "$TMP/gw_orig" "$TMP/gw_manual"
expect 'set cryptoPaymentMode=manual for UTR smoke' 200 "$(req PUT /gateway "$ADMIN" "$(cat "$TMP/gw_manual")")"
expect 'user stats' 200 "$(req GET /user/stats "$USER")"
USER_ID=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["user"]["id"])' "$TMP/body")
WALLET_BEFORE=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["user"]["depositWallet"])' "$TMP/body")

expect 'create crypto deposit (USDT BEP20)' 201 "$(req POST /deposits "$USER" "$(printf '{"amount":2000,"method":"USDT (BEP20)","referenceUtr":"WF-%s"}' "$TS")")"
DEP_ID=$(field id)
expect 'admin approves deposit' 200 "$(req PUT "/admin/deposits/$DEP_ID/status" "$ADMIN" '{"status":"approved"}')"
expect 'deposit cannot be approved twice' 409 "$(req PUT "/admin/deposits/$DEP_ID/status" "$ADMIN" '{"status":"approved"}')"
req GET /user/stats "$USER" >/dev/null
WALLET_AFTER=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["user"]["depositWallet"])' "$TMP/body")
if python3 -c "import sys; sys.exit(0 if abs(float('$WALLET_AFTER')-float('$WALLET_BEFORE')-2000)<0.01 else 1)"; then
  pass 'approved deposit credits wallet exactly once'
else
  fail 'approved deposit credits wallet exactly once' '+2000' "$WALLET_BEFORE -> $WALLET_AFTER"
fi

expect 'plans list' 200 "$(req GET /plans "$USER")"
PLAN_ID=$(python3 -c 'import json,sys; p=json.load(open(sys.argv[1])); print(p[0]["id"] if p else "")' "$TMP/body")
expect 'create investment' 201 "$(req POST /investments "$USER" "$(printf '{"planId":"%s","amount":200}' "$PLAN_ID")")"

expect 'submit KYC' 201 "$(req POST /kyc "$USER" "$(printf '{"documentType":"Aadhaar Card","documentNo":"WF%s","panNo":"ABCDE1234F"}' "$TS")")"
KYC_ID=$(field id)
expect 'admin verifies KYC' 200 "$(req PUT "/admin/kyc/$KYC_ID/status" "$ADMIN" '{"status":"verified"}')"

expect 'create crypto withdrawal (USDT TRC-20)' 201 "$(req POST /withdrawals "$USER" '{"amount":100,"method":"USDT (TRC-20)","accountNo":"TGoLdFx999Br1nksZ9FineUSDT2026VaultX"}')"
WTH_ID=$(field id)
expect 'admin rejects withdrawal without UTR' 400 "$(req PUT "/admin/withdrawals/$WTH_ID/status" "$ADMIN" '{"status":"approved"}')"
expect 'admin approves withdrawal with UTR' 200 "$(req PUT "/admin/withdrawals/$WTH_ID/status" "$ADMIN" "$(printf '{"status":"approved","utr":"WFU-%s"}' "$TS")")"

echo; echo "== Agent & admin operations =="
expect 'agent creates campaign' 201 "$(req POST /agent/campaigns "$AGENT" "$(printf '{"name":"Workflow %s","tag":"wf%s"}' "$TS" "$TS")")"
expect 'agent deposit forces own userId (spoof-safe)' 201 "$(req POST /deposits "$AGENT" "$(printf '{"userId":"user_1","amount":500,"method":"USDT (BEP20)","referenceUtr":"WF-AG-%s"}' "$TS")")"
expect 'agent deposit rejects fiat UPI when bank toggle OFF' 403 "$(req POST /deposits "$AGENT" "$(printf '{"amount":500,"method":"UPI","referenceUtr":"WF-AG-UPI-%s"}' "$TS")")"
expect 'admin triggers automation' 200 "$(req POST /admin/automation/trigger "$ADMIN" '{"job":"daily_roi"}')"
expect 'automation rejects unknown job' 400 "$(req POST /admin/automation/trigger "$ADMIN" '{"job":"not_a_job"}')"
expect 'admin ledger' 200 "$(req GET /ledger "$ADMIN")"
expect 'admin fraud alerts' 200 "$(req GET /admin/fraud-alerts "$ADMIN")"
expect 'admin system health' 200 "$(req GET /admin/system-health "$ADMIN")"
expect 'admin policy read' 200 "$(req GET /admin/policy "$ADMIN")"
cp "$TMP/body" "$TMP/policy"
expect 'admin policy update' 200 "$(req PUT /admin/policy "$ADMIN" "$(cat "$TMP/policy")")"
expect 'cms read' 200 "$(req GET /cms "$USER")"
cp "$TMP/body" "$TMP/cms"
expect 'admin cms update' 200 "$(req PUT /admin/cms "$ADMIN" "$(cat "$TMP/cms")")"
expect 'admin settles agent commissions' 200 "$(req POST /admin/agents/agent_1/settle "$ADMIN")"

echo; echo "== Support & bank accounts toggle =="
expect 'create ticket' 201 "$(req POST /support/tickets "$USER" "$(printf '{"subject":"Workflow test %s","message":"Please verify","category":"General"}' "$TS")")"
expect 'list tickets' 200 "$(req GET /support/tickets "$USER")"
expect 'bank account rejected when toggle OFF' 403 "$(req POST /user/bank-accounts "$USER" "$(printf '{"bankName":"ICICI","accountNo":"123%s","ifsc":"ICIC0000012","accountHolder":"Test User"}' "$TS")")"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); d["bankAccountEnabled"]=True; open(sys.argv[2],"w").write(json.dumps(d))' "$TMP/gw_orig" "$TMP/gw_on"
expect 'admin enables bank toggle' 200 "$(req PUT /gateway "$ADMIN" "$(cat "$TMP/gw_on")")"
expect 'add bank account when toggle ON' 201 "$(req POST /user/bank-accounts "$USER" "$(printf '{"bankName":"ICICI","accountNo":"123%s","ifsc":"ICIC0000012","accountHolder":"Test User"}' "$TS")")"
expect 'list bank accounts' 200 "$(req GET /user/bank-accounts "$USER")"
expect 'restore gateway settings' 200 "$(req PUT /gateway "$ADMIN" "$(cat "$TMP/gw_orig")")"

echo
printf 'TOTAL: %s passed, %s failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
