#!/usr/bin/env bash
# Global Aviation WIF bootstrap: READ-ONLY Cloud Functions verification.
# Run manually in an authenticated Google Cloud Shell as project IAM administrator.
# This script does not deploy, change Firebase Rules, or read/write operational data.
set -euo pipefail
PROJECT=e-project-aviation
NUMBER=1088018913837
POOL=ga-crewroom-ci
PROVIDER=ga-crewroom-preflight
SA=ga-github-preflight
EMAIL="$SA@$PROJECT.iam.gserviceaccount.com"
REPO_ID=1492277572
OWNER_ID=366780572
BRANCH=staging/subscription-release-plan-20261228
WF="newglobalaviation2026/Crew-Room/.github/workflows/ga-cloud-identity-preflight.yml@refs/heads/$BRANCH"

command -v gcloud >/dev/null
ACTUAL="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
[[ "$ACTUAL" == "$NUMBER" ]] || { echo 'Project number mismatch; stopping.' >&2; exit 1; }

# Never overwrite an existing identity or provider. If this script stops midway,
# inspect existing resources before continuing; do not blindly rerun or delete them.
if gcloud iam service-accounts describe "$EMAIL" --project="$PROJECT" >/dev/null 2>&1; then
  echo 'Service account already exists; stop and inspect it.' >&2
  exit 1
fi
if gcloud iam workload-identity-pools describe "$POOL" --project="$PROJECT" --location=global >/dev/null 2>&1; then
  echo 'Identity pool already exists; stop and inspect it.' >&2
  exit 1
fi

gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com --project="$PROJECT"
gcloud iam service-accounts create "$SA" --project="$PROJECT" --display-name='Global Aviation GitHub read-only preflight'
gcloud iam workload-identity-pools create "$POOL" --project="$PROJECT" --location=global --display-name='GA Crew Room CI preflight'
gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
  --project="$PROJECT" --location=global --workload-identity-pool="$POOL" \
  --issuer-uri='https://token.actions.githubusercontent.com/' \
  --attribute-mapping='google.subject=assertion.sub,attribute.repository_id=assertion.repository_id' \
  --attribute-condition="assertion.repository_owner_id == '$OWNER_ID' && assertion.repository_id == '$REPO_ID' && assertion.ref == 'refs/heads/$BRANCH' && assertion.workflow_ref == '$WF'"
gcloud iam service-accounts add-iam-policy-binding "$EMAIL" \
  --project="$PROJECT" --role='roles/iam.workloadIdentityUser' \
  --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/attribute.repository_id/$REPO_ID"
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$EMAIL" \
  --role='roles/cloudfunctions.viewer' --condition=None

echo 'READ-ONLY WIF CREATED (no deployment permission):'
echo "Provider: projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER"
echo "Service account: $EMAIL"
echo 'Rerun the Global Aviation Cloud identity preflight GitHub Actions workflow after IAM propagation.'
