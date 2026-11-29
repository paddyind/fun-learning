#!/usr/bin/env bash
# Register the home host's URL with fun-learning's Keycloak client, so phones
# and other devices on the LAN can sign in and sign out.
#
# Adds (never removes) on client fun-learning-app in realm fun-learning:
#   redirectUris               <base>/api/auth/callback/keycloak
#   webOrigins                 <base>
#   post.logout.redirect.uris  <base>/*
#
# Usage (on the home host, with identity-platform running):
#   ./scripts/register-home-host.sh http://homepc.local:3000
#
# Env: KEYCLOAK_URL (default http://localhost:3510 — the admin API is called
# from this machine, so localhost is fine even when KC_PUBLIC_URL is a LAN
# name), KEYCLOAK_ADMIN / KEYCLOAK_ADMIN_PASSWORD (default admin/admin).
# Safe to re-run.
set -euo pipefail

BASE="${1:-}"
if [[ -z "$BASE" ]]; then
  echo "Usage: $0 <app-base-url>   e.g. $0 http://homepc.local:3000" >&2
  exit 1
fi
BASE="${BASE%/}"
REALM=fun-learning
CLIENT_ID=fun-learning-app
KC_URL="${KEYCLOAK_URL:-http://localhost:3510}"

TOKEN="$(
  curl -sf -X POST "$KC_URL/realms/master/protocol/openid-connect/token" \
    --data-urlencode client_id=admin-cli \
    --data-urlencode "username=${KEYCLOAK_ADMIN:-admin}" \
    --data-urlencode "password=${KEYCLOAK_ADMIN_PASSWORD:-admin}" \
    --data-urlencode grant_type=password |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])'
)" || { echo "Could not get an admin token from $KC_URL — is identity-platform running?" >&2; exit 1; }

UUID="$(
  curl -sf -H "Authorization: Bearer $TOKEN" "$KC_URL/admin/realms/$REALM/clients?clientId=$CLIENT_ID" |
    python3 -c 'import json,sys; d=json.load(sys.stdin); print(d[0]["id"] if d else "")'
)"
[[ -n "$UUID" ]] || { echo "Client $CLIENT_ID not found in realm $REALM" >&2; exit 1; }

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
curl -sf -H "Authorization: Bearer $TOKEN" "$KC_URL/admin/realms/$REALM/clients/$UUID" >"$TMP"

TMP_PATH="$TMP" BASE="$BASE" python3 - <<'PY'
import json, os
path, base = os.environ["TMP_PATH"], os.environ["BASE"]
c = json.load(open(path))
def add(lst, v):
    if v not in lst:
        lst.append(v)
    return lst
c["redirectUris"] = add(list(c.get("redirectUris") or []), f"{base}/api/auth/callback/keycloak")
c["webOrigins"] = add(list(c.get("webOrigins") or []), base)
attrs = c.setdefault("attributes", {})
logout = [u for u in (attrs.get("post.logout.redirect.uris") or "").split("##") if u]
attrs["post.logout.redirect.uris"] = "##".join(add(logout, f"{base}/*"))
json.dump(c, open(path, "w"))
print("redirectUris:", c["redirectUris"])
print("webOrigins:", c["webOrigins"])
print("post.logout.redirect.uris:", attrs["post.logout.redirect.uris"])
PY

curl -sf -X PUT -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d @"$TMP" "$KC_URL/admin/realms/$REALM/clients/$UUID" >/dev/null
echo "Done: $BASE registered on $CLIENT_ID."
