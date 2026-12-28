# Subscription Management - staged rollout

Initial selection: 12 months; alternatives: 24 months or Lifetime. Calendar arithmetic uses Asia/Jakarta. Renewing before expiry extends from the previous expiry; Lifetime cannot be accidentally shortened. Plan changes require the trusted Firebase custom claim `skyopsSubscriptionAdmin` (no client can assign this claim). The company Super Admin sees status and plan preview. No authentication or operational data is changed by this staging branch.

Deployment sequence:
1. Confirm whether plan changes are reserved to the SkyOps Master or the Global Aviation Super Admin. The staged policy reserves them to the Master.
2. Review and test the rules fragment using an isolated rules test suite; test valid plans, unauthorized write, unauthenticated get, immutable fields, expiry boundary, malformed timestamps, and lifetime downgrades. Do not publish during an active operation.
3. Create the real 12-month license via trusted administration before enforcing the guard. Confirm that the actual dates are preserved.
4. Add gaSubscriptionLive() to **every** relevant protected operational allow path, retaining only minimal identity access, subscription recovery and public branding. A separate deny match is not sufficient because Firestore ORs matching allow rules. Check compiled size (current rules are close to the 256,000-byte limit), rule-access-call limits, query behavior, and legacy Firebase authentication modes. Recheck Storage, Functions, any other database and public/offline data paths separately.
5. Integrate module entry guards for every direct URL (including legacy/alternate pages); keep login/recovery available and prevent operational screens from opening when expired. Do not reload or discard a draft at expiry. Static GitHub Pages HTML itself remains public, so client guards alone are not an authorization system; server-side data policies and any backend endpoint must enforce expiry.
6. Publish only when active and expired scenarios succeed for all live modules; retain a tested rollback ruleset. No enforced expiration is deployed by this branch.

Tests: node --test subscription-core.test.mjs.
