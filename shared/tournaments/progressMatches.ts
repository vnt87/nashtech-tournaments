import { TournamentAggregate, Match } from './types';
import { MatchCommand, ApiError, ApiErrorCode } from './contracts';
import { validateBestOf } from './validation';

export interface ProgressResult {
  aggregate: TournamentAggregate;
  invalidatedMatchIds: string[];
}

export function validateScoreForCompletion(
  match: Match,
  scoreA: number,
  scoreB: number
): { valid: boolean; code?: ApiErrorCode; message?: string } {
  if (scoreA < 0 || scoreB < 0 || !Number.isInteger(scoreA) || !Number.isInteger(scoreB)) {
    return { valid: false, code: 'INVALID_COMPLETION_SCORE', message: 'Scores must be non-negative integers' };
  }

  const winsNeeded = Math.floor(match.bestOf / 2) + 1;

  if (match.side !== 'round_robin') {
    if (scoreA === scoreB) {
      return { valid: false, code: 'DRAW_NOT_ALLOWED', message: 'Draws are not allowed in elimination matches' };
    }
    if (Math.max(scoreA, scoreB) !== winsNeeded) {
      return {
        valid: false,
        code: 'INVALID_COMPLETION_SCORE',
        message: `Match winner must win exactly ${winsNeeded} games in a best-of-${match.bestOf}`,
      };
    }
    if (Math.min(scoreA, scoreB) >= winsNeeded) {
      return { valid: false, code: 'INVALID_COMPLETION_SCORE', message: 'Loser cannot reach winning game threshold' };
    }
  } else {
    // Round robin
    if (scoreA !== scoreB) {
      if (Math.max(scoreA, scoreB) !== winsNeeded) {
        return {
          valid: false,
          code: 'INVALID_COMPLETION_SCORE',
          message: `Match winner must win exactly ${winsNeeded} games in a best-of-${match.bestOf}`,
        };
      }
    }
  }

  return { valid: true };
}

export function applyMatchCommand(
  aggregate: TournamentAggregate,
  matchId: string,
  command: MatchCommand
): { aggregate: TournamentAggregate; invalidatedMatchIds: string[] } | ApiError {
  const matchMap = new Map<string, Match>(
    aggregate.matches.map((m) => [
      m.id,
      {
        ...m,
        mosconiMeta: m.mosconiMeta
          ? {
              ...m.mosconiMeta,
              playersA: [...m.mosconiMeta.playersA],
              playersB: [...m.mosconiMeta.playersB],
              subMatches: m.mosconiMeta.subMatches
                ? m.mosconiMeta.subMatches.map((s) => ({ ...s }))
                : undefined,
            }
          : undefined,
      },
    ])
  );
  const targetMatch = matchMap.get(matchId);

  if (!targetMatch) {
    return { error: { code: 'TOURNAMENT_NOT_FOUND', message: `Match ${matchId} not found` } };
  }

  const invalidatedMatchIds: string[] = [];

  switch (command.type) {
    case 'startMatch': {
      if (targetMatch.state === 'completed') {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot start a completed match' } };
      }
      if (!targetMatch.entrantAId || !targetMatch.entrantBId) {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot start a match before both entrants are resolved' } };
      }
      if (!targetMatch.startedAt) targetMatch.startedAt = new Date().toISOString();
      break;
    }
    case 'startMosconiMatch': {
      if (!targetMatch.mosconiMeta) {
        return { error: { code: 'INVALID_INPUT', message: 'Only Mosconi phases can be started' } };
      }
      if (targetMatch.state === 'completed') {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot start a completed match' } };
      }
      if (!targetMatch.entrantAId || !targetMatch.entrantBId) {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot start a match before both entrants are resolved' } };
      }
      if (!targetMatch.startedAt) {
        targetMatch.startedAt = new Date().toISOString();
      }
      break;
    }
    case 'saveDraftScore': {
      if (targetMatch.mosconiMeta && !targetMatch.startedAt) {
        return { error: { code: 'MATCH_NOT_READY', message: 'Start this Mosconi phase before entering a score' } };
      }
      if (targetMatch.state !== 'ready' && targetMatch.state !== 'draft') {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot save draft score for this match' } };
      }
      const winsNeeded = Math.floor(targetMatch.bestOf / 2) + 1;
      if (command.scoreA !== null) {
        if (command.scoreA < 0 || !Number.isInteger(command.scoreA) || command.scoreA > winsNeeded) {
          return { error: { code: 'INVALID_INPUT', message: 'Draft score must be a non-negative integer within winning threshold' } };
        }
      }
      if (command.scoreB !== null) {
        if (command.scoreB < 0 || !Number.isInteger(command.scoreB) || command.scoreB > winsNeeded) {
          return { error: { code: 'INVALID_INPUT', message: 'Draft score must be a non-negative integer within winning threshold' } };
        }
      }
      targetMatch.scoreA = command.scoreA;
      targetMatch.scoreB = command.scoreB;
      targetMatch.state = 'draft';
      break;
    }
    case 'updatePrivateNote': {
      targetMatch.privateNote = command.note;
      break;
    }
    case 'overrideBestOf': {
      const bestOfVal = validateBestOf(command.bestOf);
      if (!bestOfVal.valid) {
        return { error: { code: bestOfVal.code!, message: bestOfVal.message! } };
      }

      const oldBestOf = targetMatch.bestOf;
      const newBestOf = command.bestOf;
      targetMatch.bestOf = newBestOf;

      if (oldBestOf !== newBestOf && targetMatch.state === 'completed') {
        // Changing best-of on completed match clears completion
        targetMatch.state = targetMatch.entrantAId && targetMatch.entrantBId ? 'ready' : 'blocked';
        targetMatch.scoreA = null;
        targetMatch.scoreB = null;
        targetMatch.winnerId = null;
        invalidatedMatchIds.push(targetMatch.id);
      } else if (targetMatch.state === 'draft') {
        const winsNeeded = Math.floor(newBestOf / 2) + 1;
        if (
          (targetMatch.scoreA !== null && targetMatch.scoreA > winsNeeded) ||
          (targetMatch.scoreB !== null && targetMatch.scoreB > winsNeeded)
        ) {
          targetMatch.scoreA = null;
          targetMatch.scoreB = null;
        }
      }
      break;
    }
    case 'clearResult': {
      if (targetMatch.state === 'completed') {
        targetMatch.state = targetMatch.entrantAId && targetMatch.entrantBId ? 'ready' : 'blocked';
        targetMatch.scoreA = null;
        targetMatch.scoreB = null;
        targetMatch.winnerId = null;
        invalidatedMatchIds.push(targetMatch.id);
      }
      break;
    }
    case 'completeResult': {
      if (targetMatch.mosconiMeta && !targetMatch.startedAt) {
        return { error: { code: 'MATCH_NOT_READY', message: 'Start this Mosconi phase before entering a score' } };
      }
      if (targetMatch.state === 'blocked' || !targetMatch.entrantAId || !targetMatch.entrantBId) {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot complete a match before both entrants are resolved' } };
      }

      const val = validateScoreForCompletion(targetMatch, command.scoreA, command.scoreB);
      if (!val.valid) {
        return { error: { code: val.code!, message: val.message! } };
      }

      let winnerId: string | null = null;
      if (command.scoreA > command.scoreB) {
        winnerId = targetMatch.entrantAId;
      } else if (command.scoreB > command.scoreA) {
        winnerId = targetMatch.entrantBId;
      } else {
        winnerId = null;
      }

      targetMatch.scoreA = command.scoreA;
      targetMatch.scoreB = command.scoreB;
      targetMatch.winnerId = winnerId;
      targetMatch.state = 'completed';
      break;
    }
    case 'completeMosconiSubMatch': {
      if (!targetMatch.mosconiMeta || targetMatch.mosconiMeta.matchType !== 'team_battle') {
        return { error: { code: 'INVALID_INPUT', message: 'This match does not have sub-matches' } };
      }
      if (targetMatch.state === 'completed') {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot modify a completed match' } };
      }
      if (!targetMatch.startedAt) {
        return { error: { code: 'MATCH_NOT_READY', message: 'Start this Mosconi phase before entering a score' } };
      }
      const subMatches = targetMatch.mosconiMeta.subMatches || [];
      const subMatch = subMatches.find((s) => s.id === command.subMatchId);
      if (!subMatch) {
        return { error: { code: 'TOURNAMENT_NOT_FOUND', message: `Sub-match ${command.subMatchId} not found` } };
      }
      subMatch.winner = command.winner;
      subMatch.state = 'completed';

      // Check if team battle auto-completes
      const winsA = subMatches.filter((s) => s.winner === 'a').length;
      const winsB = subMatches.filter((s) => s.winner === 'b').length;
      const needed = Math.floor(subMatches.length / 2) + 1;
      targetMatch.scoreA = winsA;
      targetMatch.scoreB = winsB;

      if (winsA >= needed || winsB >= needed) {
        targetMatch.state = 'completed';
        targetMatch.winnerId = winsA >= needed ? targetMatch.entrantAId : targetMatch.entrantBId;
      } else {
        targetMatch.state = 'draft';
      }
      break;
    }
    case 'clearMosconiSubMatch': {
      if (!targetMatch.mosconiMeta || targetMatch.mosconiMeta.matchType !== 'team_battle') {
        return { error: { code: 'INVALID_INPUT', message: 'This match does not have sub-matches' } };
      }
      const clearSubMatches = targetMatch.mosconiMeta.subMatches || [];
      const clearSub = clearSubMatches.find((s) => s.id === command.subMatchId);
      if (!clearSub) {
        return { error: { code: 'TOURNAMENT_NOT_FOUND', message: `Sub-match ${command.subMatchId} not found` } };
      }
      if (!targetMatch.startedAt) {
        return { error: { code: 'MATCH_NOT_READY', message: 'Start this Mosconi phase before editing a score' } };
      }

      // If the parent was completed, we need to re-open it
      const wasCompleted = targetMatch.state === 'completed';
      clearSub.winner = null;
      clearSub.state = 'ready';

      const clearedWinsA = clearSubMatches.filter((s) => s.winner === 'a').length;
      const clearedWinsB = clearSubMatches.filter((s) => s.winner === 'b').length;
      targetMatch.scoreA = clearedWinsA;
      targetMatch.scoreB = clearedWinsB;
      targetMatch.state = clearedWinsA === 0 && clearedWinsB === 0 ? 'ready' : 'draft';

      if (wasCompleted) {
        targetMatch.winnerId = null;
        invalidatedMatchIds.push(targetMatch.id);
      }
      break;
    }
    case 'updateMosconiPlayers': {
      if (!targetMatch.mosconiMeta) {
        return { error: { code: 'INVALID_INPUT', message: 'This match does not have Mosconi metadata' } };
      }
      if (targetMatch.state === 'completed') {
        return { error: { code: 'MATCH_NOT_READY', message: 'Cannot modify a completed match' } };
      }
      targetMatch.mosconiMeta.playersA = command.playersA;
      targetMatch.mosconiMeta.playersB = command.playersB;

      // Update sub-match player names if it's a team battle
      if (targetMatch.mosconiMeta.matchType === 'team_battle' && targetMatch.mosconiMeta.subMatches) {
        for (let i = 0; i < targetMatch.mosconiMeta.subMatches.length; i++) {
          if (command.playersA[i] !== undefined) {
            targetMatch.mosconiMeta.subMatches[i].playerA = command.playersA[i];
          }
          if (command.playersB[i] !== undefined) {
            targetMatch.mosconiMeta.subMatches[i].playerB = command.playersB[i];
          }
        }
      }
      break;
    }
  }

  // Propagate downstream winner/loser outputs in the match DAG
  // (Not used for mosconi_cup — no bracket DAG)
  if (aggregate.tournament.format !== 'mosconi_cup') {
    propagateMatchOutputs(matchMap, targetMatch.id, invalidatedMatchIds);
  }

  const updatedMatches = Array.from(matchMap.values());

  // Determine tournament status
  let status: 'active' | 'completed' = 'active';
  if (aggregate.tournament.format === 'mosconi_cup' && aggregate.tournament.mosconiConfig) {
    // Mosconi Cup: first to target score wins
    const targetScore = aggregate.tournament.mosconiConfig.targetScore;
    const teamAId = aggregate.entrants[0]?.id;
    const teamBId = aggregate.entrants[1]?.id;
    let teamAPoints = 0;
    let teamBPoints = 0;
    for (const m of updatedMatches) {
      if (m.state === 'completed' && m.winnerId) {
        if (m.winnerId === teamAId) teamAPoints++;
        else if (m.winnerId === teamBId) teamBPoints++;
      }
    }
    if (teamAPoints >= targetScore || teamBPoints >= targetScore) {
      status = 'completed';
    }
  } else {
    const allCompleted = updatedMatches.every((m) => m.state === 'completed' || m.state === 'bye');
    status = allCompleted ? 'completed' : 'active';
  }

  return {
    aggregate: {
      ...aggregate,
      tournament: {
        ...aggregate.tournament,
        status,
      },
      matches: updatedMatches,
    },
    invalidatedMatchIds,
  };
}

function propagateMatchOutputs(matchMap: Map<string, Match>, startMatchId: string, invalidated: string[]) {
  const queue = [startMatchId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const currentMatch = matchMap.get(currentId)!;

    // Find descendant matches that take output from currentMatch
    for (const match of matchMap.values()) {
      let changed = false;

      // Source A
      if (match.sourceA.type === 'match_winner' && match.sourceA.matchId === currentId) {
        const newEntrantA = currentMatch.winnerId;
        if (match.entrantAId !== newEntrantA) {
          match.entrantAId = newEntrantA;
          changed = true;
        }
      } else if (match.sourceA.type === 'match_loser' && match.sourceA.matchId === currentId) {
        const newEntrantA = getMatchLoserId(currentMatch);
        if (match.entrantAId !== newEntrantA) {
          match.entrantAId = newEntrantA;
          changed = true;
        }
      }

      // Source B
      if (match.sourceB.type === 'match_winner' && match.sourceB.matchId === currentId) {
        const newEntrantB = currentMatch.winnerId;
        if (match.entrantBId !== newEntrantB) {
          match.entrantBId = newEntrantB;
          changed = true;
        }
      } else if (match.sourceB.type === 'match_loser' && match.sourceB.matchId === currentId) {
        const newEntrantB = getMatchLoserId(currentMatch);
        if (match.entrantBId !== newEntrantB) {
          match.entrantBId = newEntrantB;
          changed = true;
        }
      }

      if (changed) {
        if (match.state === 'completed') {
          match.state = match.entrantAId && match.entrantBId ? 'ready' : 'blocked';
          match.scoreA = null;
          match.scoreB = null;
          match.winnerId = null;
          invalidated.push(match.id);
        } else {
          match.state = match.entrantAId && match.entrantBId ? 'ready' : 'blocked';
        }
        queue.push(match.id);
      }
    }
  }
}

function getMatchLoserId(match: Match): string | null {
  if (match.state !== 'completed' || !match.winnerId) return null;
  if (!match.entrantAId || !match.entrantBId) return null;
  return match.winnerId === match.entrantAId ? match.entrantBId : match.entrantAId;
}
