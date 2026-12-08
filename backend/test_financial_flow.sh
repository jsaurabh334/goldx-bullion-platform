#!/bin/bash
set -e

BASE_URL="http://localhost:8085/api"
echo "🔍 Starting Gold FX End-to-End Financial Flow Sanity Test..."

# 1. Health Probe
echo "1. Checking API Health..."
HEALTH=$(curl -s "$BASE_URL/health")
if [[ "$HEALTH" != *"UP"* ]]; then
  echo "❌ API Health Check failed: $HEALTH"
  exit 1
fi
echo "✅ API Health is UP."

# 2. Admin Authentication
echo "2. Authenticating as Super Admin..."
ADMIN_LOGIN=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@goldx.io","password":"admin123","role":"admin"}')
ADMIN_TOKEN=$(echo "$ADMIN_LOGIN" | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [[ -z "$ADMIN_TOKEN" ]]; then
  echo "❌ Admin login failed: $ADMIN_LOGIN"
  exit 1
fi
echo "✅ Admin authenticated successfully."

# 3. Partner / Investor Authentication
echo "3. Authenticating as Unified Partner & Investor..."
USER_LOGIN=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"user@goldx.io","password":"user123","role":"agent"}')
USER_TOKEN=$(echo "$USER_LOGIN" | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [[ -z "$USER_TOKEN" ]]; then
  echo "❌ User login failed: $USER_LOGIN"
  exit 1
fi
echo "✅ User authenticated successfully."

# 4. Check Plans
echo "4. Checking Forex USDT Investment Plans..."
PLANS=$(curl -s -X GET "$BASE_URL/plans" -H "Authorization: Bearer $USER_TOKEN")
if [[ "$PLANS" != *"name"* ]]; then
  echo "❌ Failed to retrieve investment plans: $PLANS"
  exit 1
fi
echo "✅ Investment plans retrieved."

# 5. Check Ledger
echo "5. Verifying Admin Financial Ledger..."
LEDGER=$(curl -s -X GET "$BASE_URL/ledger" -H "Authorization: Bearer $ADMIN_TOKEN")
if [[ "$LEDGER" != *"balance"* ]]; then
  echo "❌ Failed to query admin ledger: $LEDGER"
  exit 1
fi
echo "✅ Ledger audit log verified."

echo "🎉 All 5 Core Financial Flow Sanity Tests Passed with 100% precision!"
