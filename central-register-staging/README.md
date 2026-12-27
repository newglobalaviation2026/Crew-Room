# GA Central Register V2 — staging only

This independent service does not modify the production Crew Room UI, Firebase Rules, existing operational records, or existing logo path. Never deploy this branch as GitHub Pages.

## Deployment gate (not yet satisfied)
- Owner approval for Cloud Functions and billing; verify project exactly e-project-aviation.
- Verify the existing Firestore rules deny ALL direct SDK reads/writes to gaCentralV2CrewDetails, gaCentralV2Aircraft and especially gaCentralV2Signatures. Check overlapping recursive wildcard matches and test all roles; if not denied, stop.
- Use dedicated runtime service account with only the minimum supported Firestore data access and Firebase Auth user lookup; no keys, no Owner/Editor role. Firestore IAM does not provide collection-level isolation, so this trusted runtime is limited in code to named collections. If unacceptable, use an independently secured named database instead, after explicit approval.
- Authenticate deployment through authorized Firebase CLI or approved workload identity. The configured source has its own codebase; never deploy Firestore rules or another codebase. Confirm region and function URL. Install dependencies, generate lockfile, audit, run tests and emulator/integration tests before deploy.
- Deployment from this directory only: `firebase deploy --project e-project-aviation --config firebase.central.json --only functions:ga-central-v2`. Do not execute before all gates are satisfied. Provide GA_CENTRAL_SERVICE_ACCOUNT using the Firebase CLI parameter prompt. Do not publish service account credentials.
- Verify signed-out, pending, disabled, normal user, admin, superadmin, revoked token, and cross-account signature access against live test accounts. Use only synthetic test data in an approved test account. Verify production rules release hash unchanged and existing report flows unaffected.

## Integration sequence
1. Crew Room Superadmin UI edits license, aircraft metadata and personal signature, keyed by Crew Room Auth UID. Crew roster reads live active profiles, no account edits. Existing branding remains gaConsecutiveSettings/branding.
2. Flight Release, Passenger Manifest, Weather Report, Reporting Crew List/Sign On, Daily Maintenance Report, Cabin Service Duty Report, Consecutive Pilot, Crew Mandatory Record, Flight Following, Cabin Inventory, Flight Document Archive, OFP and Load Sheet modules: inspect current source for module-specific validation before integration. Use central crew and aircraft for relevant dropdowns, preserve saved historic data, avoid modifying local records automatically. Company Document and other modules only use registers if applicable.
3. Signature: each module retains existing report-sign authorization. Do not copy central images to legacy collections with broader read rights. Do not sign a report using only a central register response, bypass the report rule, or alter past signatures. Each actual sign flow must be reviewed/tested before activation; this is a separate release gate.
4. No automatic migration, no deletion, no changes to operational records. Any existing local crew/aircraft import must be reviewed for deduplication and UID mapping first.
5. Keep live feature off until backend and individual module tests pass. The adapter has no runtime integrations yet.

## Tests performed
`node --test functions/core.test.mjs` — 7 synthetic unit tests passed (not a Firebase integration test). Dependencies and actual runtime deployment have not been tested.
