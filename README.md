# MatchSet backend

## Authentication

Passkey authentication uses discoverable WebAuthn credentials. Account creation does not require an email address. Recovery requires the one-time recovery code and an email address supplied at recovery time. The recipient address is passed directly to the email provider and is not persisted by MatchSet.

Configure `WEBAUTHN_RP_NAME`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`, `APP_BASE_URL`, `AUTH_EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and `AUTH_EMAIL_FROM`. Production must use HTTPS and the exact frontend origin. Do not use preview deployment origins as production RP origins.

## Database migrations

Apply migrations in order on a disposable Neon branch first:
1. `docs/migrations/001_admin_tournament_grouping.sql`
2. `docs/migrations/002_winner_stays_rotation.sql`
3. `docs/migrations/003_shared_identity.sql`
4. `docs/migrations/004_auth_flow_security.sql`
5. `docs/migrations/005_member_code.sql` (already applied to production; do not reapply)
6. `docs/migrations/006_community_guests.sql` (validate on a disposable branch before production)
7. `docs/migrations/007_standalone_matchday.sql` (validate on a disposable branch before production)
8. `docs/migrations/008_matchday_timer_worker_indexes.sql` (validate on a disposable branch before production)

No migration is run automatically by the application. Production application requires backup, explicit review, and rollback plan. See [identity rollout and rollback plan](docs/migrations/identity-rollout.md).

## Local development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run typecheck
npm test
npm run build
```

## Match participants and guests

Community matches may include:
- **Members**: active `community_members` records, referenced by their membership UUID.
- **Saved guests**: reusable community-scoped `community_guests` records. They are not memberships and cannot receive roles, sign in, or enter tournament groups.
- **One-match guests**: names supplied when creating a single match. They receive generated participant UUIDs and are not saved to the community guest list.

All three participant types are snapshotted into match teams with stable IDs and an explicit `participantType`. Duplicate display names are allowed. Goal and assist events reference participant IDs, never names. Guest results are exposed separately as `guestLeaderboard`; guests are excluded from the registered-member leaderboard. Archiving a saved guest prevents future selection but does not rewrite historical match snapshots.

Guest creation, archiving, and match creation are owner-token protected. No guest contact details are collected.

## Standalone Quick Arrangement matchday

Saved arrangements can start a winner-stays matchday using the same `src/shared/rotation.ts` domain rules as community matches. The session creator starts and controls the matchday with a separate result token; viewers can read the live state. Starting locks the arrangement so team membership and player attribution cannot be rewritten after goals/results exist.

Standalone participants receive session-scoped UUIDs and `SESSION_PLAYER` type. These identities do not create community memberships and are not included in community leaderboards. Existing arrangements remain unchanged until a matchday is started. The Render API process runs a backend-owned timer worker for both standalone and community matches. It locks due rows with `FOR UPDATE SKIP LOCKED`, resolves expiry from persisted start/duration/paused state, and safely retries after process restarts. Timer-control and goal requests also reconcile expiry under the same row lock, so client `TICK` requests are only a nudge and are not the source of truth.
