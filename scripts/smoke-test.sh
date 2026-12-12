#!/usr/bin/env bash
# Smoke-test a deployed EventHub backend.
#
# Usage:
#   ./scripts/smoke-test.sh https://<your-backend>.onrender.com
#   ./scripts/smoke-test.sh http://localhost:4000
#
# Checks, in order: GET /api/health, POST /api/auth/register
# (unique throwaway account), POST /api/auth/login, and
# GET /api/events with the login token. Prints PASS/FAIL per
# step and exits non-zero if any step fails.
#
# Note: Render free-tier services sleep when idle — the first
# request can take ~30-60s (cold start). That is expected.

set -u

BASE="${1:-}"
if [ -z "$BASE" ]; then
  echo "Usage: $0 <backend-base-url>   e.g. $0 https://eventhub-backend.onrender.com" >&2
  exit 2
fi
BASE="${BASE%/}" # strip trailing slash

FAILURES=0

# request <method> <path> [json-body] [bearer-token]
# Prints "<http-status>\n<body>" on stdout.
request() {
  local method="$1" path="$2" body="${3:-}" token="${4:-}"
  local args=(-sS -X "$method" -w $'\n%{http_code}' --max-time 90)
  [ -n "$body" ] && args+=(-H 'Content-Type: application/json' -d "$body")
  [ -n "$token" ] && args+=(-H "Authorization: Bearer $token")
  curl "${args[@]}" "$BASE$path" 2>/dev/null
}

check() { # check <name> <expected-status> <actual-status> [must-contain] [body]
  local name="$1" expected="$2" actual="$3" needle="${4:-}" body="${5:-}"
  if [ "$actual" = "$expected" ] && { [ -z "$needle" ] || printf '%s' "$body" | grep -q "$needle"; }; then
    echo "PASS  $name (HTTP $actual)"
  else
    echo "FAIL  $name (expected HTTP $expected, got ${actual:-no response})"
    [ -n "$body" ] && echo "      body: $(printf '%s' "$body" | head -c 300)"
    FAILURES=$((FAILURES + 1))
  fi
}

echo "Smoke-testing $BASE"

# 1. Health
RESP="$(request GET /api/health)"
STATUS="$(printf '%s' "$RESP" | tail -n 1)"
BODY="$(printf '%s' "$RESP" | sed '$d')"
check "GET /api/health" 200 "$STATUS" '"status":"ok"' "$BODY"

# 2. Register a unique throwaway user
EMAIL="smoke-$(date +%s)-$$@example.com"
PASSWORD='SmokeTest@123'
RESP="$(request POST /api/auth/register \
  "{\"name\":\"Smoke Test\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")"
STATUS="$(printf '%s' "$RESP" | tail -n 1)"
BODY="$(printf '%s' "$RESP" | sed '$d')"
check "POST /api/auth/register ($EMAIL)" 201 "$STATUS" '"accessToken"' "$BODY"

# 3. Log in with the same credentials
RESP="$(request POST /api/auth/login \
  "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")"
STATUS="$(printf '%s' "$RESP" | tail -n 1)"
BODY="$(printf '%s' "$RESP" | sed '$d')"
check "POST /api/auth/login" 200 "$STATUS" '"accessToken"' "$BODY"
TOKEN="$(printf '%s' "$BODY" | grep -o '"accessToken":"[^"]*"' | head -n 1 | cut -d'"' -f4)"

# 4. List events with the token
if [ -n "$TOKEN" ]; then
  RESP="$(request GET /api/events '' "$TOKEN")"
  STATUS="$(printf '%s' "$RESP" | tail -n 1)"
  BODY="$(printf '%s' "$RESP" | sed '$d')"
  check "GET /api/events (authenticated)" 200 "$STATUS" '"data"' "$BODY"
else
  echo "FAIL  GET /api/events (skipped — no token from login)"
  FAILURES=$((FAILURES + 1))
fi

if [ "$FAILURES" -eq 0 ]; then
  echo "SMOKE TEST PASSED (4/4)"
  exit 0
else
  echo "SMOKE TEST FAILED ($FAILURES step(s) failed)"
  exit 1
fi
