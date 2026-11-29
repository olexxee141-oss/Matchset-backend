-- MatchSet community guest participants.
-- Guests are not community memberships and have no roles, credentials, or tournament access.
-- Existing match JSON remains valid; participantType is added only to new match snapshots.

CREATE TABLE community_guests (
  id uuid PRIMARY KEY,
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 2 AND 40),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX community_guests_active_lookup_idx
  ON community_guests (community_id, display_name)
  WHERE status = 'ACTIVE';

-- Deliberately no unique name constraint: duplicate guest names are allowed.
-- Guest IDs are stable and distinct from community_members IDs.
