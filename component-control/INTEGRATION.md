# Component Status integration — staged source

Production target after tested deployment: https://newglobalaviation2026.github.io/Crew-Room/component-control/

- No demo records or local operational records. Existing same-origin Firebase Auth identity and subscription gate.
- Shared DMR permission source: `gaDmrSettings/access`, live permission changes apply to both modules; no settings write here. Admin/Superadmin and approved positions view only unless their position is Engineer. Only permitted Engineer can create components, and update/delete their own component records.
- Aircraft utilization is a shared register: permitted Engineer can create and monotonically update hours and landings, registration cannot change after creation, and aircraft deletion is disabled. This avoids orphaning records. Other positions have read-only access.
- Isolated data collections: gaComponentAircraft, gaComponentRecords. Additive rules reuse existing DMR access and audit helpers. Merge within the current LIVE rules only; compare full original byte-for-byte, check overlaps, validate positive and negative cases before publish. No changes to other collections or rule blocks.
- Navigation target: Crew Room > Maintenance > Component Status. Use existing admin menu editor, Parent Menu Maintenance, URL above; access positions should follow Daily Maintenance Report. Module enforces the live shared permission settings even for direct URL access.
- Ensure the new rules are published before enabling the production menu. In-console draft simulation denied unauthenticated reads, but full publish currently returns generic Firebase error. Do not activate the link until rules deployment is confirmed and live read/write checked.
- Verify actual maintenance data against applicable approved records; this app is not an airworthiness release.
