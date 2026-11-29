import { describe, expect, it } from 'vitest';
import { createRotationState, recordRotationGoal, recordRotationResult, undoRotationResult, pauseRotationTimer, resumeRotationTimer, expireRotationTimer, remainingTimeMs } from '../src/shared/rotation.js';

describe('winner-stays rotation', () => {
  it('starts with Set 1 against Set 2 and queues the remaining teams', () => {
    expect(createRotationState([1, 2, 3, 4])).toMatchObject({
      activeTeamIds: [1, 2], waitingTeamIds: [3, 4], games: [],
    });
  });

  it('keeps the winner on and brings in the next waiting team', () => {
    const state = recordRotationResult(createRotationState([1, 2, 3, 4]), 'TEAM_A_WIN', '2026-11-28T10:00:00.000Z');
    expect(state.activeTeamIds).toEqual([1, 3]);
    expect(state.waitingTeamIds).toEqual([4, 2]);
    expect(state.games[0]).toMatchObject({ teamAId: 1, teamBId: 2, winnerTeamId: 1 });
  });

  it('sends both teams to the back after a draw and brings in the next two', () => {
    const state = recordRotationResult(createRotationState([1, 2, 3, 4]), 'DRAW');
    expect(state.activeTeamIds).toEqual([3, 4]);
    expect(state.waitingTeamIds).toEqual([1, 2]);
    expect(state.games[0].winnerTeamId).toBeNull();
  });

  it('handles a two-team rotation without losing either team', () => {
    const state = recordRotationResult(createRotationState([1, 2]), 'TEAM_B_WIN');
    expect(state.activeTeamIds).toEqual([2, 1]);
    expect(state.waitingTeamIds).toEqual([]);
  });

  it('undo restores the exact previous lineup and queue', () => {
    const initial = createRotationState([1, 2, 3, 4]);
    const after = recordRotationResult(initial, 'TEAM_A_WIN');
    expect(undoRotationResult(after)).toEqual(initial);
  });

  it('supports multiple rotations and undoing only the latest result', () => {
    const first = recordRotationResult(createRotationState([1, 2, 3, 4]), 'TEAM_A_WIN');
    const second = recordRotationResult(first, 'DRAW');
    expect(second.activeTeamIds).toEqual([4, 2]);
    expect(undoRotationResult(second)).toEqual(first);
  });
});

describe('authoritative match timer domain rules', () => {
  const startedAt = '2026-11-29T10:00:00.000Z';

  it('expires a timed-out game as a draw when the score is level', () => {
    const state = createRotationState([1, 2, 3], { durationSeconds: 60 }, startedAt);
    const expired = expireRotationTimer(state, new Date('2026-11-29T10:01:01.000Z'));
    expect(expired.games).toHaveLength(1);
    expect(expired.games[0]).toMatchObject({ outcome: 'DRAW', teamAId: 1, teamBId: 2 });
    expect(expired.activeTeamIds).toEqual([3, 1]);
  });

  it('uses the persisted score when the timer expires', () => {
    const initial = createRotationState([1, 2, 3], { durationSeconds: 60 }, startedAt);
    const scored = recordRotationGoal(initial, {
      teamId: 1, scorerId: 'player-1', scorerName: 'Player 1', assisterId: null, assisterName: null,
    }, new Date('2026-11-29T10:00:20.000Z'));
    const expired = expireRotationTimer(scored, new Date('2026-11-29T10:01:01.000Z'));
    expect(expired.games[0]).toMatchObject({ outcome: 'TEAM_A_WIN', score: [1, 0] });
    expect(expired.activeTeamIds).toEqual([1, 3]);
  });

  it('does not expire a paused timer, even after the original deadline', () => {
    const initial = createRotationState([1, 2], { durationSeconds: 60 }, startedAt);
    const paused = pauseRotationTimer(initial, new Date('2026-11-29T10:00:20.000Z'));
    expect(remainingTimeMs(paused, new Date('2026-11-29T12:00:00.000Z'))).toBe(40_000);
    expect(expireRotationTimer(paused, new Date('2026-11-29T12:00:00.000Z')).games).toHaveLength(0);
  });

  it('resumes from the saved remaining time rather than restarting the full duration', () => {
    const initial = createRotationState([1, 2], { durationSeconds: 60 }, startedAt);
    const paused = pauseRotationTimer(initial, new Date('2026-11-29T10:00:20.000Z'));
    const resumed = resumeRotationTimer(paused, new Date('2026-11-29T11:00:00.000Z'));
    expect(remainingTimeMs(resumed, new Date('2026-11-29T11:00:00.000Z'))).toBe(40_000);
    expect(expireRotationTimer(resumed, new Date('2026-11-29T11:00:41.000Z')).games).toHaveLength(1);
  });

  it('does not complete a game before its deadline', () => {
    const state = createRotationState([1, 2], { durationSeconds: 60 }, startedAt);
    expect(expireRotationTimer(state, new Date('2026-11-29T10:00:59.000Z'))).toEqual(state);
  });
});
