import { Entrant, Match, MosconiSubMatch, MosconiMatchMeta } from './types';
import { CreateMosconiCupMatchInput } from './contracts';
import { generateStableId } from './utils';

export function generateMosconiCupMatches(
  tournamentId: string,
  entrants: Entrant[],
  matchConfigs: CreateMosconiCupMatchInput[]
): Match[] {
  if (!entrants || entrants.length < 2) {
    throw new Error('Mosconi Cup requires at least 2 entrants');
  }

  const teamA = entrants[0];
  const teamB = entrants[1];

  const matches: Match[] = [];

  for (let i = 0; i < matchConfigs.length; i++) {
    const config = matchConfigs[i];
    const position = i + 1;
    const matchId = generateStableId('match', tournamentId, 'mosconi_cup', 1, position);

    const mosconiMeta: MosconiMatchMeta = {
      matchType: config.matchType,
      playersA: config.playersA,
      playersB: config.playersB,
    };

    let bestOf = config.bestOf;

    if (config.matchType === 'team_battle') {
      const subMatchCount = Math.min(config.playersA.length, config.playersB.length);
      if (subMatchCount <= 0 || subMatchCount % 2 === 0) {
        throw new Error('Team battle subMatchCount must be an odd positive number');
      }
      const subMatches: MosconiSubMatch[] = [];
      for (let j = 0; j < subMatchCount; j++) {
        subMatches.push({
          id: generateStableId('sub', matchId, j + 1),
          playerA: config.playersA[j] || '',
          playerB: config.playersB[j] || '',
          winner: null,
          state: 'ready',
        });
      }
      mosconiMeta.subMatches = subMatches;
      // Team battle best-of is derived from the number of sub-matches
      bestOf = subMatchCount;
    }

    const match: Match = {
      id: matchId,
      tournamentId,
      side: 'mosconi_cup',
      round: 1,
      position,
      sourceA: { type: 'seed', seed: 1 },
      sourceB: { type: 'seed', seed: 2 },
      entrantAId: teamA.id,
      entrantBId: teamB.id,
      bestOf,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      state: 'ready',
      privateNote: null,
      mosconiMeta,
    };

    matches.push(match);
  }

  return matches;
}
