# Component Control integration — staged source

Module URL after deployment: https://newglobalaviation2026.github.io/Crew-Room/component-control/

- No demo records or client-local operational records are created.
- Existing same-origin Firebase Auth app identity `skyops-crew-sso`; active Crew Room profile and current subscription required.
- Logo listener uses the existing central branding document. Existing Crew Room worker provides network-first navigation; module checks release.json on resume, deferring reload while editing.
- Isolated collections: gaComponentAircraft, gaComponentRecords. Server-side rules fragment must be merged into the current LIVE e-project-aviation rules, not used as a replacement. Check overlapping wildcards, compile and test authorized/unauthorized/expired sessions before deploying. No existing collection writes or schema migrations.
- Proposed access: active Crew Room user may view; Engineer, Chief Engineer, Chief Inspector, Maintenance Manager, Admin and Superadmin may add/edit; Superadmin only may delete component record or correct utilization downward. Aircraft deletion disabled.
- After rules verified, merge the source branch and verify deployment. Use Crew Room Admin > Add Menu; name Component Control; URL above; assign normal active positions and optional icon. Do not add a hardcoded bypass of the existing menu registry.
- Production data and component limitations must be supplied by qualified maintenance staff using verified records. The UI is not a maintenance release certification. Threshold defaults: 50 decimal hours or 30 calendar days.
