import { describe, it, expect } from 'vitest';
import { Entrant } from '../../shared/tournaments/types';
import { generateSingleEliminationMatches } from '../../shared/tournaments/generateSingleElimination';
import { generateDoubleEliminationMatches } from '../../shared/tournaments/generateDoubleElimination';
import { generateRoundRobinMatches } from '../../shared/tournaments/generateRoundRobin';
import { calculateRoundRobinStandings } from '../../shared/tournaments/standings';
import { validateScoreForCompletion, applyMatchCommand } from '../../shared/tournaments/progressMatches';
import { reconcileAggregateEntrants } from '../../shared/tournaments/invalidation';

import { generateMosconiCupMatches } from '../../shared/tournaments/generateMosconiCup';

function makeEntrants(count: number): Entrant[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `e-${i + 1}`,
    tournamentId: 't-test',
    seed: i + 1,
    name: `Player ${i + 1}`,
    roster: [],
  }));
}

describe('Tournament Engines — Phase 2 Fixture Matrix', () => {
  describe('Single Elimination Matrix (2..32 entrants)', () => {
    for (let count = 2; count <= 32; count++) {
      it(`correctly generates 100% valid SE fixtures for ${count} entrants`, () => {
        const entrants = makeEntrants(count);
        const matches = generateSingleEliminationMatches('t-test', entrants, 3);

        const byes = matches.filter((m) => m.state === 'bye');
        const playable = matches.filter((m) => m.state !== 'bye');

        expect(playable.length).toBe(count - 1);
        expect(byes.every((b) => b.winnerId !== null)).toBe(true);

        const finalMatch = matches.find((m) => m.round === Math.log2(matches.length + 1) && m.position === 1);
        expect(finalMatch).toBeDefined();
      });
    }
  });

  describe('Double Elimination Matrix (2..32 entrants)', () => {
    for (let count = 2; count <= 32; count++) {
      it(`correctly generates valid DE fixtures for ${count} entrants`, () => {
        const entrants = makeEntrants(count);
        const matches = generateDoubleEliminationMatches('t-test', entrants, 3);

        const gfMatches = matches.filter((m) => m.side === 'grand_final');
        expect(gfMatches.length).toBe(1); // Single grand final (no reset)
      });
    }
  });

  describe('Round Robin Matrix (2..32 entrants)', () => {
    for (let count = 2; count <= 32; count++) {
      it(`generates exactly n(n-1)/2 unique pairings for ${count} entrants`, () => {
        const entrants = makeEntrants(count);
        const matches = generateRoundRobinMatches('t-test', entrants, 3);

        const expectedCount = (count * (count - 1)) / 2;
        expect(matches.length).toBe(expectedCount);

        // Check pair uniqueness
        const pairSet = new Set<string>();
        for (const m of matches) {
          const sortedPair = [m.entrantAId!, m.entrantBId!].sort().join(':');
          expect(pairSet.has(sortedPair)).toBe(false);
          pairSet.add(sortedPair);
        }
        expect(pairSet.size).toBe(expectedCount);
      });
    }
  });

  describe('Round Robin Standings & Multi-way Tiebreakers', () => {
    it('ranks entrants by points (3/1/0) and applies tiebreakers', () => {
      const entrants = makeEntrants(3); // e-1, e-2, e-3
      const matches = generateRoundRobinMatches('t-test', entrants, 3);

      // Match 1: e-2 vs e-3 -> e-2 wins
      const m1 = matches.find((m) => (m.entrantAId === 'e-2' && m.entrantBId === 'e-3') || (m.entrantAId === 'e-3' && m.entrantBId === 'e-2'))!;
      m1.state = 'completed';
      m1.scoreA = m1.entrantAId === 'e-2' ? 2 : 0;
      m1.scoreB = m1.entrantAId === 'e-2' ? 0 : 2;
      m1.winnerId = 'e-2';

      // Match 2: e-1 vs e-3 -> e-1 wins
      const m2 = matches.find((m) => (m.entrantAId === 'e-1' && m.entrantBId === 'e-3') || (m.entrantAId === 'e-3' && m.entrantBId === 'e-1'))!;
      m2.state = 'completed';
      m2.scoreA = m2.entrantAId === 'e-1' ? 2 : 0;
      m2.scoreB = m2.entrantAId === 'e-1' ? 0 : 2;
      m2.winnerId = 'e-1';

      // Match 3: e-1 vs e-2 -> e-1 wins
      const m3 = matches.find((m) => (m.entrantAId === 'e-1' && m.entrantBId === 'e-2') || (m.entrantAId === 'e-2' && m.entrantBId === 'e-1'))!;
      m3.state = 'completed';
      m3.scoreA = m3.entrantAId === 'e-1' ? 2 : 0;
      m3.scoreB = m3.entrantAId === 'e-1' ? 0 : 2;
      m3.winnerId = 'e-1';

      const standings = calculateRoundRobinStandings(entrants, matches);

      expect(standings[0].entrantId).toBe('e-1');
      expect(standings[0].points).toBe(6);
      expect(standings[0].rank).toBe(1);

      expect(standings[1].entrantId).toBe('e-2');
      expect(standings[1].points).toBe(3);
      expect(standings[1].rank).toBe(2);

      expect(standings[2].entrantId).toBe('e-3');
      expect(standings[2].points).toBe(0);
      expect(standings[2].rank).toBe(3);
    });
  });

  describe('Score Validation & Match Progression', () => {
    it('rejects draws in elimination matches', () => {
      const entrants = makeEntrants(2);
      const matches = generateSingleEliminationMatches('t-test', entrants, 3);

      const val = validateScoreForCompletion(matches[0], 1, 1);
      expect(val.valid).toBe(false);
      expect(val.code).toBe('DRAW_NOT_ALLOWED');
    });

    it('requires winning threshold (floor(bestOf/2)+1) for completion', () => {
      const entrants = makeEntrants(2);
      const matches = generateSingleEliminationMatches('t-test', entrants, 3); // best of 3 -> need 2 wins

      const valInvalid = validateScoreForCompletion(matches[0], 1, 0);
      expect(valInvalid.valid).toBe(false);
      expect(valInvalid.code).toBe('INVALID_COMPLETION_SCORE');

      const valValid = validateScoreForCompletion(matches[0], 2, 0);
      expect(valValid.valid).toBe(true);
    });
  });

  describe('Selective Invalidation', () => {
    it('preserves scores when entrant is renamed without ID change', () => {
      const entrants = makeEntrants(2);
      const matches = generateSingleEliminationMatches('t-test', entrants, 3);
      matches[0].state = 'completed';
      matches[0].scoreA = 2;
      matches[0].scoreB = 1;
      matches[0].winnerId = 'e-1';

      const aggregate = {
        tournament: {
          id: 't-test',
          name: 'Cup',
          format: 'single_elimination' as const,
          entrantType: 'individual' as const,
          status: 'completed' as const,
          defaultBestOf: 3,
          version: 1,
          createdAt: '',
          updatedAt: '',
        },
        entrants,
        matches,
      };

      const renamedEntrants = [
        { ...entrants[0], name: 'Alice Renamed' },
        { ...entrants[1], name: 'Bob Renamed' },
      ];

      const preview = reconcileAggregateEntrants(aggregate, renamedEntrants);
      expect(preview.invalidatedMatchIds.length).toBe(0);
      expect(preview.desiredAggregate.matches[0].state).toBe('completed');
      expect(preview.desiredAggregate.matches[0].scoreA).toBe(2);
    });

    it('clears matches when seed swap alters participant pairing', () => {
      const entrants = makeEntrants(4);
      const matches = generateSingleEliminationMatches('t-test', entrants, 3);

      const aggregate = {
        tournament: {
          id: 't-test',
          name: 'Cup',
          format: 'single_elimination' as const,
          entrantType: 'individual' as const,
          status: 'active' as const,
          defaultBestOf: 3,
          version: 1,
          createdAt: '',
          updatedAt: '',
        },
        entrants,
        matches,
      };

      // Complete match 1
      const res = applyMatchCommand(aggregate, matches[0].id, { type: 'completeResult', scoreA: 2, scoreB: 0 });
      if ('error' in res) throw new Error('applyMatchCommand failed');

      // Swap seeds 2 and 4
      const swappedEntrants = [
        { ...entrants[0] },
        { ...entrants[1], seed: 4 },
        { ...entrants[2] },
        { ...entrants[3], seed: 2 },
      ];

      const preview = reconcileAggregateEntrants(res.aggregate, swappedEntrants);
      expect(preview.invalidatedMatchIds.length).toBeGreaterThan(0);
    });
  });

  describe('Mosconi Cup Engine', () => {
    const teamA: Entrant = { id: 'e-1', tournamentId: 't-mosconi', seed: 1, name: 'Team Europe', roster: ['A1', 'A2', 'A3', 'A4', 'A5'] };
    const teamB: Entrant = { id: 'e-2', tournamentId: 't-mosconi', seed: 2, name: 'Team USA', roster: ['B1', 'B2', 'B3', 'B4', 'B5'] };
    const entrants = [teamA, teamB];

    it('generates Mosconi Cup matches correctly', () => {
      const matchConfigs = [
        { matchType: 'team_battle' as const, bestOf: 5, playersA: teamA.roster, playersB: teamB.roster },
        { matchType: 'doubles' as const, bestOf: 5, playersA: ['A1', 'A2'], playersB: ['B1', 'B2'] },
        { matchType: 'singles' as const, bestOf: 5, playersA: ['A3'], playersB: ['B3'] },
      ];

      const matches = generateMosconiCupMatches('t-mosconi', entrants, matchConfigs);
      expect(matches.length).toBe(3);
      expect(matches[0].mosconiMeta?.matchType).toBe('team_battle');
      expect(matches[0].mosconiMeta?.subMatches?.length).toBe(5);
      expect(matches[1].mosconiMeta?.matchType).toBe('doubles');
      expect(matches[2].mosconiMeta?.matchType).toBe('singles');
    });

    it('auto-completes team battle match when 3 sub-matches are won', () => {
      const matchConfigs = [
        { matchType: 'team_battle' as const, bestOf: 5, playersA: teamA.roster, playersB: teamB.roster },
      ];
      const matches = generateMosconiCupMatches('t-mosconi', entrants, matchConfigs);

      let aggregate = {
        tournament: {
          id: 't-mosconi',
          name: 'Mosconi Cup 2026',
          format: 'mosconi_cup' as const,
          entrantType: 'team' as const,
          status: 'active' as const,
          defaultBestOf: 5,
          version: 1,
          createdAt: '',
          updatedAt: '',
          mosconiConfig: { targetScore: 3 },
        },
        entrants,
        matches,
      };

      const subMatches = matches[0].mosconiMeta?.subMatches!;

      let res = applyMatchCommand(aggregate, matches[0].id, { type: 'startMosconiMatch' });
      if ('error' in res) throw new Error('start failed');
      expect(res.aggregate.matches[0].startedAt).toBeTruthy();
      
      // Complete sub-match 1 (Team A wins)
      res = applyMatchCommand(res.aggregate, matches[0].id, { type: 'completeMosconiSubMatch', subMatchId: subMatches[0].id, winner: 'a' });
      if ('error' in res) throw new Error('submatch failed');
      expect(res.aggregate.matches[0].state).toBe('draft');

      // Complete sub-match 2 (Team A wins)
      res = applyMatchCommand(res.aggregate, matches[0].id, { type: 'completeMosconiSubMatch', subMatchId: subMatches[1].id, winner: 'a' });
      if ('error' in res) throw new Error('submatch failed');
      expect(res.aggregate.matches[0].state).toBe('draft');

      // Complete sub-match 3 (Team A wins -> 3 wins total)
      res = applyMatchCommand(res.aggregate, matches[0].id, { type: 'completeMosconiSubMatch', subMatchId: subMatches[2].id, winner: 'a' });
      if ('error' in res) throw new Error('submatch failed');
      expect(res.aggregate.matches[0].state).toBe('completed');
      expect(res.aggregate.matches[0].winnerId).toBe(teamA.id);
    });

    it('completes tournament when team reaches target score', () => {
      const matchConfigs = [
        { matchType: 'singles' as const, bestOf: 3, playersA: ['A1'], playersB: ['B1'] },
        { matchType: 'singles' as const, bestOf: 3, playersA: ['A2'], playersB: ['B2'] },
      ];
      const matches = generateMosconiCupMatches('t-mosconi', entrants, matchConfigs);

      let aggregate = {
        tournament: {
          id: 't-mosconi',
          name: 'Mosconi Cup 2026',
          format: 'mosconi_cup' as const,
          entrantType: 'team' as const,
          status: 'active' as const,
          defaultBestOf: 3,
          version: 1,
          createdAt: '',
          updatedAt: '',
          mosconiConfig: { targetScore: 2 },
        },
        entrants,
        matches,
      };

      // Match 1: Team A wins 2-0
      let res = applyMatchCommand(aggregate, matches[0].id, { type: 'startMosconiMatch' });
      if ('error' in res) throw new Error('start failed');
      res = applyMatchCommand(res.aggregate, matches[0].id, { type: 'completeResult', scoreA: 2, scoreB: 0 });
      if ('error' in res) throw new Error('match 1 failed');
      expect(res.aggregate.tournament.status).toBe('active');

      // Match 2: Team A wins 2-0 -> Team A reaches targetScore (2 points)
      res = applyMatchCommand(res.aggregate, matches[1].id, { type: 'startMosconiMatch' });
      if ('error' in res) throw new Error('start failed');
      res = applyMatchCommand(res.aggregate, matches[1].id, { type: 'completeResult', scoreA: 2, scoreB: 0 });
      if ('error' in res) throw new Error('match 2 failed');
      expect(res.aggregate.tournament.status).toBe('completed');
    });

    it('rejects generateMosconiCupMatches with less than 2 entrants or even subMatchCount', () => {
      expect(() => generateMosconiCupMatches('t-1', [], [])).toThrow('Mosconi Cup requires at least 2 entrants');
      expect(() => generateMosconiCupMatches('t-1', [entrants[0]], [])).toThrow('Mosconi Cup requires at least 2 entrants');
      expect(() =>
        generateMosconiCupMatches('t-1', entrants, [
          { matchType: 'team_battle', bestOf: 5, playersA: ['A1', 'A2'], playersB: ['B1', 'B2'] },
        ])
      ).toThrow('Team battle subMatchCount must be an odd positive number');
    });

    it('prevents updateMosconiPlayers on completed match and deep-copies mosconiMeta', () => {
      const matchConfigs = [{ matchType: 'singles' as const, bestOf: 3, playersA: ['A1'], playersB: ['B1'] }];
      const matches = generateMosconiCupMatches('t-m', entrants, matchConfigs);

      const aggregate = {
        tournament: {
          id: 't-m',
          name: 'Mosconi',
          format: 'mosconi_cup' as const,
          entrantType: 'team' as const,
          status: 'active' as const,
          defaultBestOf: 3,
          version: 1,
          createdAt: '',
          updatedAt: '',
        },
        entrants,
        matches,
      };

      const started = applyMatchCommand(aggregate, matches[0].id, { type: 'startMosconiMatch' });
      if ('error' in started) throw new Error('start failed');

      // Apply updateMosconiPlayers
      const res = applyMatchCommand(started.aggregate, matches[0].id, {
        type: 'updateMosconiPlayers',
        playersA: ['A1_new'],
        playersB: ['B1_new'],
      });
      if ('error' in res) throw new Error('update failed');
      // Original aggregate must NOT be mutated
      expect(aggregate.matches[0].mosconiMeta?.playersA[0]).toBe('A1');

      // Complete result
      const completedRes = applyMatchCommand(res.aggregate, matches[0].id, { type: 'completeResult', scoreA: 2, scoreB: 0 });
      if ('error' in completedRes) throw new Error('completion failed');

      // Try updating players on completed match -> must fail
      const updateCompleted = applyMatchCommand(completedRes.aggregate, matches[0].id, {
        type: 'updateMosconiPlayers',
        playersA: ['A1_fail'],
        playersB: ['B1_fail'],
      });
      expect('error' in updateCompleted).toBe(true);
      if ('error' in updateCompleted) {
        expect(updateCompleted.error.code).toBe('MATCH_NOT_READY');
      }
    });

    it('recomputes parent match state to ready when clearMosconiSubMatch clears all sub-match scores', () => {
      const matchConfigs = [{ matchType: 'team_battle' as const, bestOf: 5, playersA: ['A1', 'A2', 'A3'], playersB: ['B1', 'B2', 'B3'] }];
      const matches = generateMosconiCupMatches('t-sub', entrants, matchConfigs);
      const aggregate = {
        tournament: {
          id: 't-sub',
          name: 'Mosconi',
          format: 'mosconi_cup' as const,
          entrantType: 'team' as const,
          status: 'active' as const,
          defaultBestOf: 3,
          version: 1,
          createdAt: '',
          updatedAt: '',
        },
        entrants,
        matches,
      };
      const subMatches = matches[0].mosconiMeta?.subMatches!;

      let started = applyMatchCommand(aggregate, matches[0].id, { type: 'startMosconiMatch' });
      if ('error' in started) throw new Error('start failed');

      // Complete one submatch -> state becomes draft
      let res = applyMatchCommand(started.aggregate, matches[0].id, { type: 'completeMosconiSubMatch', subMatchId: subMatches[0].id, winner: 'a' });
      if ('error' in res) throw new Error('submatch failed');
      expect(res.aggregate.matches[0].state).toBe('draft');

      // Clear that submatch -> scores become 0-0 -> state becomes ready
      res = applyMatchCommand(res.aggregate, matches[0].id, { type: 'clearMosconiSubMatch', subMatchId: subMatches[0].id });
      if ('error' in res) throw new Error('clear submatch failed');
      expect(res.aggregate.matches[0].state).toBe('ready');
      expect(res.aggregate.matches[0].scoreA).toBe(0);
      expect(res.aggregate.matches[0].scoreB).toBe(0);
    });

    it('requires a Mosconi phase to be started before score edits and preserves activation when cleared', () => {
      const matchConfigs = [{ matchType: 'singles' as const, bestOf: 3, playersA: ['A1'], playersB: ['B1'] }];
      const matches = generateMosconiCupMatches('t-live', entrants, matchConfigs);
      const aggregate = {
        tournament: { id: 't-live', name: 'Live Mosconi', format: 'mosconi_cup' as const, entrantType: 'team' as const, status: 'active' as const, defaultBestOf: 3, version: 1, createdAt: '', updatedAt: '' },
        entrants,
        matches,
      };

      const blocked = applyMatchCommand(aggregate, matches[0].id, { type: 'completeResult', scoreA: 2, scoreB: 0 });
      expect('error' in blocked && blocked.error.code).toBe('MATCH_NOT_READY');

      const draftBlocked = applyMatchCommand(aggregate, matches[0].id, { type: 'saveDraftScore', scoreA: 1, scoreB: 0 });
      expect('error' in draftBlocked && draftBlocked.error.code).toBe('MATCH_NOT_READY');

      const started = applyMatchCommand(aggregate, matches[0].id, { type: 'startMosconiMatch' });
      if ('error' in started) throw new Error('start failed');
      expect(started.aggregate.matches[0].startedAt).toBeTruthy();
      const startedAgain = applyMatchCommand(started.aggregate, matches[0].id, { type: 'startMosconiMatch' });
      if ('error' in startedAgain) throw new Error('repeat start failed');
      expect(startedAgain.aggregate.matches[0].startedAt).toBe(started.aggregate.matches[0].startedAt);

      const completed = applyMatchCommand(startedAgain.aggregate, matches[0].id, { type: 'completeResult', scoreA: 2, scoreB: 0 });
      if ('error' in completed) throw new Error('completion failed');
      const cleared = applyMatchCommand(completed.aggregate, matches[0].id, { type: 'clearResult' });
      if ('error' in cleared) throw new Error('clear failed');
      expect(cleared.aggregate.matches[0].startedAt).toBe(started.aggregate.matches[0].startedAt);
      expect(cleared.aggregate.matches[0].state).toBe('ready');
    });

    it('supports starting a regular match for shared detail-page timing', () => {
      const generated = generateMosconiCupMatches('t-regular-start', entrants, [{ matchType: 'singles' as const, bestOf: 3, playersA: ['A1'], playersB: ['B1'] }]);
      const regularMatch = {
        ...generated[0],
        side: 'winners' as const,
        mosconiMeta: undefined,
      };
      const aggregate = {
        tournament: { id: 't-regular-start', name: 'Regular', format: 'single_elimination' as const, entrantType: 'individual' as const, status: 'active' as const, defaultBestOf: 3, version: 1, createdAt: '', updatedAt: '' },
        entrants: [teamA, teamB],
        matches: [regularMatch],
      };

      const result = applyMatchCommand(aggregate, regularMatch.id, { type: 'startMatch' });
      if ('error' in result) throw new Error('regular match start failed');
      expect(result.aggregate.matches[0].startedAt).toBeTruthy();
    });
  });
});
