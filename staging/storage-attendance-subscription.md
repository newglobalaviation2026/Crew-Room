# Global Aviation Cloud Storage subscription patch (STAGING ONLY)
Do not deploy this file as a complete ruleset. Apply only to a fresh backup of the actual production storage rules after reviewing any changes since 28 Dec 2026.

The existing Attendance `member()` predicate is the common authorization check for attendance-media directory, logs and news. Keep the existing tenant, role, owner, MIME-type, size, get/create conditions. Introduce one server-time subscription lookup and add it to member() after the current authentication and role conditions:

```rules
function gaSubscriptionActive() {
  let license = firestore.get(/databases/(default)/documents/skyopsSubscription/license).data;
  return license.periodStart is timestamp &&
    license.periodStart <= request.time &&
    ((license.plan == 'lifetime' && license.expiresAt == null) ||
      (license.plan in ['12_months','24_months','trial_7','trial_14','trial_30'] &&
       license.expiresAt is timestamp &&
       license.expiresAt > license.periodStart &&
       request.time < license.expiresAt));
}
function member() {
  return request.auth != null &&
    request.auth.token.attendanceTenant == 'global-aviation-attendance' &&
    request.auth.token.attendanceRole in ['admin','user','news_admin'] &&
    gaSubscriptionActive();
}
```

Do not replace the HR manager/owner rules. Storage Rules can access at most two Firestore documents per evaluation. Existing HR authorization can already use multiple lookups; adding a subscription lookup without redesign or emulator tests could cause permission denied for valid users. Preserve existing HR behavior until a verified solution is available.

Release checklist (not yet passed):
- Test emulator or isolated project with active, expiring, exact expiry, expired, lifetime, missing and malformed license documents; do not modify the live license.
- Verify admin directory read/write, employee own photo, unrelated employee deny, news admin access, MIME/size limits, HR owner/manager paths.
- Verify authenticated SDK downloads, and inventory any pre-existing signed or token-bearing download URLs without exposing tokens. Previously downloaded PDFs and files cannot be remotely revoked.
- Verify every existing production rule not in scope stays unchanged. Do not deploy the full old repo storage.rules.
- Use official Firebase documentation: https://firebase.google.com/docs/storage/security/rules-conditions
