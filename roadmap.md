# Requested upgrades
- [x] Fix and verify only the 29 selected security findings; leave all other findings unchanged.
- [x] Verify live Rewards migration and run rollback-only database integration tests.
- [x] Deploy the four Rewards functions and verify required runtime configuration.
- [x] Schedule the authenticated daily Rewards streak check at 07:00 UTC.
- [x] Smoke-test Rewards endpoints and CORS without changing frontend files.
- [x] Apply database-only AgroCrest Rewards tables, atomic RPCs, scoped RLS, generated types and SQL rule tests.
- [x] Add post-onboarding mortality records for managers and dedicated pages with a dismissible left menu and analytics home.
- [x] Allow image uploads on farm manager notes.
- [x] Add quick-fix button and modal for layer egg production records missing a crate price.
- [x] Add admin manager detail view with per-batch visibility toggles enforced at database level (general + enabled batches visible, disabled batches hidden).
- [x] Add mandatory end-of-month manager reports (text, photos, voice note) with blocking popup, styled SMTP reminder email, 5-day auto-pause + admin alert + resume, admin viewer/player, and admin email template tester.
- [x] Fix malformed order email headers; verify published shop images load.
- [x] Add admin Farm Managers creation/invitations and time-scoped read-only manager dashboard with own notes.
- [x] Verify metrics, MIME formatting regression, deployed access policies and published shop images.
- [ ] Verify real manager creation/sign-in/notes and inbox delivery (admin session approval declined; needs signed-in admin).
- [x] Add admin Market products, variants, stock, order status and delivery settings.
- [x] Replace homepage feature cards with recent products and a public shopping flow.
- [x] BursaPay checkout (test key) with server verification, stock settlement, pay-on-delivery rules, 3-photo product pages, booking/status emails, payment mode & status in admin orders.
- [ ] Switch to BursaPay live key when the owner has it (waits on owner).
- [x] Verify admin product creation/photo upload, public shopping, unpaid guest order submission, totals, admin readback/cancellation and phone layout; pricing tests passed. Paid checkout and stock settlement await BursaPay documentation.
- [x] Customer credit limits, payment tracking and individual styled SMTP reminders.
- [x] Private batch document vault.
- [x] Batch water consumption monitoring.
- [x] Multi-batch production calendar.
- [x] What-if batch profit simulator.
- [x] Batch traceability QR codes.
- [x] Verify calculations, server credit enforcement, reminder validation, authenticated screens, water/document save-and-read-back and mobile calendar.

Verification limits: no real reminder sent to a customer; inbox delivery and an assigned-partner session have not been tested.