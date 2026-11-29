-- MatchSet standalone Quick Arrangement matchday state.
-- Existing saved arrangements remain readable and editable until a matchday starts.
ALTER TABLE match_sessions
  ADD COLUMN IF NOT EXISTS matchday_teams jsonb,
  ADD COLUMN IF NOT EXISTS matchday_state jsonb,
  ADD COLUMN IF NOT EXISTS matchday_result_token_hash text;

CREATE INDEX IF NOT EXISTS match_sessions_active_matchday_idx
  ON match_sessions (updated_at DESC)
  WHERE matchday_state IS NOT NULL;
