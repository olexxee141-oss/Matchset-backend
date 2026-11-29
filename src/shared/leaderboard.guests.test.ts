import { describe, expect, it } from 'vitest';
import { buildCommunityLeaderboard } from './leaderboard.js';

describe('community guest leaderboard separation', () => {
  const matches = [{
    teams: [
      { id: 1, players: [
        { id: 'member-1', name: 'Alex', participantType: 'MEMBER' as const },
        { id: 'guest-1', name: 'Alex', participantType: 'GUEST' as const },
      ] },
      { id: 2, players: [
        { id: 'member-2', name: 'Sam', participantType: 'MEMBER' as const },
        { id: 'guest-2', name: 'Sam', participantType: 'GUEST' as const },
      ] },
    ],
    winning_team_id: 1,
  }];

  it('keeps guests out of the registered-member leaderboard by default', () => {
    const rows = buildCommunityLeaderboard(matches);
    expect(rows.map((row) => row.memberId).sort()).toEqual(['member-1', 'member-2']);
  });

  it('can calculate guest stats separately without merging duplicate names', () => {
    const rows = buildCommunityLeaderboard(matches, { includeGuests: true });
    expect(rows.map((row) => row.memberId).sort()).toEqual(['guest-1', 'guest-2', 'member-1', 'member-2']);
    expect(rows.find((row) => row.memberId === 'guest-1')?.wins).toBe(1);
  });

  it('keeps legacy participants in the member leaderboard', () => {
    const legacy = [{ teams: [{ id: 1, players: [{ id: 'legacy-id', name: 'Legacy' }] }, { id: 2, players: [{ id: 'other-id', name: 'Other' }] }], winning_team_id: 1 }];
    expect(buildCommunityLeaderboard(legacy).map((row) => row.memberId)).toContain('legacy-id');
  });
});
