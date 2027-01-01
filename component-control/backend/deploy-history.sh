#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
P=e-project-aviation
R=asia-southeast2
S=ga-component-status
TAG=aircraft-history-v7
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
node --test policy.test.mjs
gcloud run services describe "$S" --project "$P" --region "$R" --format=json > "$TMP/before.json"
python3 - "$TMP/before.json" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]))
assert d["metadata"]["name"]=="ga-component-status"
traffic=[x for x in d["status"]["traffic"] if x.get("percent",0)>0]
assert len(traffic)==1 and traffic[0]["percent"]==100, "Existing service has split traffic; stop for review."
print("CURRENT REVISION:",traffic[0]["revisionName"])
print("SERVICE ACCOUNT:",d["spec"]["template"]["spec"]["serviceAccountName"])
assert d["spec"]["template"]["spec"]["serviceAccountName"]=="ga-component-status@e-project-aviation.iam.gserviceaccount.com"
PY
gcloud run deploy "$S" --source . --project "$P" --region "$R" --no-traffic --tag "$TAG" --quiet
gcloud run services describe "$S" --project "$P" --region "$R" --format=json > "$TMP/candidate.json"
read -r CANDIDATE URL < <(python3 - "$TMP/candidate.json" "$TAG" <<'PY'
import sys,json
s=json.load(open(sys.argv[1]))
e=next(x for x in s["status"]["traffic"] if x.get("tag")==sys.argv[2])
assert e.get("percent",0)==0
print(e["revisionName"],e["url"])
PY
)
curl -fsS --retry 3 "$URL/health" > "$TMP/health.json"
python3 - "$TMP/health.json" <<'PY'
import sys,json
d=json.load(open(sys.argv[1]))
assert d=={"version":"20270101-aircraft-history-v2","database":"component-status"},d
print("HEALTH PASS",d)
PY
for route in records aircraft-history; do
  status="$(curl -sS -o "$TMP/reply.json" -w '%{http_code}' "$URL/$route")"
  test "$status" = 401
  python3 - "$TMP/reply.json" <<'PY'
import json,sys
assert json.load(open(sys.argv[1]))["error"]=="Crew Room sign-in required"
PY
done
status="$(curl -sS -o "$TMP/reply.json" -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' "$URL/mutation")"
test "$status" = 401
echo "UNAUTHENTICATED READ AND WRITE DENIAL PASS"
gcloud run services describe "$S" --project "$P" --region "$R" --format=json > "$TMP/current.json"
python3 - "$TMP/before.json" "$TMP/current.json" <<'PY'
import sys,json
def current(p):
 return sorted((x["revisionName"],x["percent"]) for x in json.load(open(p))["status"]["traffic"] if x.get("percent",0)>0)
assert current(sys.argv[1])==current(sys.argv[2]),"Production traffic changed during deployment."
PY
gcloud run services update-traffic "$S" --project "$P" --region "$R" --to-revisions "$CANDIDATE=100" --quiet
gcloud run services describe "$S" --project "$P" --region "$R" --format=json > "$TMP/final.json"
python3 - "$TMP/final.json" "$CANDIDATE" <<'PY'
import sys,json
d=json.load(open(sys.argv[1]))
traffic=[x for x in d["status"]["traffic"] if x.get("percent",0)>0]
assert len(traffic)==1 and traffic[0]["percent"]==100 and traffic[0]["revisionName"]==sys.argv[2]
print("ACTIVE REVISION:",sys.argv[2])
PY
curl -fsS --retry 3 https://ga-component-status-1088018913837.asia-southeast2.run.app/health
printf '\nAIRCRAFT HISTORY BACKEND DEPLOYED AND VERIFIED\n'
