# Central Master status — 27 Dec 2026

## Live
Crew-Room and ten operational application main branches use the same existing `gaConsecutiveSettings/branding` document for the operational logo. The existing rules allow public branding reads and validate Superadmin-only writes. Crew Room's own logo and PWA icon are unchanged. All ten live header/logo images matched the Crew Room preview exactly; Flight Release PDF preview matched too. No stored PDF or operational record was rewritten.

## Not active
Central crew, private signatures and aircraft master remain staged. The Firebase Rules Playground passed relevant old/new read checks, but after publication the actual server rules were still the original 158,330-character baseline. Two structural refactors reduced 282 global functions to 137 and 32, respectively, preserving all 363 prior allow statements and every prior function body; shared functions were cloned only into applicable local scopes.

Do not merge this staging branch directly over main: its old centralized logo path and old module patch manifest are superseded by production. Rebase only the crew, private signature and aircraft register work, retain the live branding source, and use verified authenticated deployment plus role tests. Do not change the existing operational access rules or broaden signature reading.