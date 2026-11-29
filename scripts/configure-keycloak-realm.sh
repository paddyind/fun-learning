#!/usr/bin/env bash
# Apply fun-learning's sign-up settings to an EXISTING Keycloak realm.
#
# identity-platform imports realms/fun-learning-realm.json only when the realm
# doesn't exist yet, so changes to that file never reach a running realm. This
# script applies the same settings through the Admin API:
#
#   - username sign-up (registrationEmailAsUsername=false): kids don't need email
#   - no email verification (verifyEmail=false)
#   - password policy: length(8) and notUsername
#   - user profile: email and lastName optional; firstName stays required
#
# Usage: ./scripts/configure-keycloak-realm.sh
# Env: KEYCLOAK_URL (default http://localhost:3510), KEYCLOAK_ADMIN /
# KEYCLOAK_ADMIN_PASSWORD (default admin/admin). Safe to re-run.
set -euo pipefail

KC_URL="${KEYCLOAK_URL:-http://localhost:3510}"
REALM=fun-learning

TOKEN="$(
  curl -sf -X POST "$KC_URL/realms/master/protocol/openid-connect/token" \
    --data-urlencode client_id=admin-cli \
    --data-urlencode "username=${KEYCLOAK_ADMIN:-admin}" \
    --data-urlencode "password=${KEYCLOAK_ADMIN_PASSWORD:-admin}" \
    --data-urlencode grant_type=password |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])'
)" || { echo "Could not get an admin token from $KC_URL — is identity-platform running?" >&2; exit 1; }

TOKEN="$TOKEN" KC_URL="$KC_URL" REALM="$REALM" python3 - <<'PY'
import json, os, urllib.request

kc, realm, token = os.environ["KC_URL"], os.environ["REALM"], os.environ["TOKEN"]

def call(method, path, body=None):
    req = urllib.request.Request(
        f"{kc}/admin/realms/{realm}{path}",
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req) as res:
        raw = res.read()
        return json.loads(raw) if raw else None

# Partial realm representation: PUT only updates the fields it includes.
call("PUT", "", {
    "registrationEmailAsUsername": False,
    "verifyEmail": False,
    "passwordPolicy": "length(8) and notUsername",
})
print("realm: username sign-up, no email verification, password length(8) and notUsername")

profile = call("GET", "/users/profile")
for attr in profile["attributes"]:
    if attr["name"] in ("email", "lastName"):
        attr.pop("required", None)
call("PUT", "/users/profile", profile)
required = [a["name"] for a in profile["attributes"] if a.get("required")]
print("user profile: required attributes ->", ", ".join(required) or "(none)")
PY
echo "Done."
