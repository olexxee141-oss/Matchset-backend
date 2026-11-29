-- Indexes used by the backend-owned matchday timer worker.
-- Only active, unpaused timers are candidates for expiry processing.
CREATE INDEX IF NOT EXISTS community_matches_due_timer_idx
  ON community_matches (((rotation_state->>'timerStartedAt')::timestamptz))
  WHERE rotation_state->>'status' = 'ACTIVE'
    AND rotation_state->>'timerPausedAt' IS NULL
    AND rotation_state->>'timerStartedAt' IS NOT NULL;

CREATE INDEX IF NOT EXISTS match_sessions_due_timer_idx
  ON match_sessions (((matchday_state->>'timerStartedAt')::timestamptz))
  WHERE matchday_state->>'status' = 'ACTIVE'
    AND matchday_state->>'timerPausedAt' IS NULL
    AND matchday_state->>'timerStartedAt' IS NOT NULL;
