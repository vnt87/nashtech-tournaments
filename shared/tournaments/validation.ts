import { BOUNDS, CreateTournamentInput, CreateEntrantInput, ApiErrorCode, CreateMosconiCupInput } from './contracts';
import { EntrantType } from './types';

export interface ValidationResult {
  valid: boolean;
  code?: ApiErrorCode;
  message?: string;
  fields?: Record<string, string>;
}

export function validateTournamentName(name: string): ValidationResult {
  const trimmed = (name || '').trim();
  if (!trimmed) {
    return { valid: false, code: 'TOURNAMENT_NAME_REQUIRED', message: 'Tournament name is required' };
  }
  if (trimmed.length > BOUNDS.MAX_TOURNAMENT_NAME_LENGTH) {
    return {
      valid: false,
      code: 'INVALID_INPUT',
      message: `Tournament name cannot exceed ${BOUNDS.MAX_TOURNAMENT_NAME_LENGTH} characters`,
    };
  }
  return { valid: true };
}

export function validateManagementPassphrase(passphrase: string): ValidationResult {
  if (typeof passphrase !== 'string') {
    return {
      valid: false,
      code: 'INVALID_PASSPHRASE',
      message: 'Management passphrase must be a string',
    };
  }
  const trimmed = passphrase.trim();
  if (trimmed.length < BOUNDS.MIN_MANAGEMENT_PASSPHRASE_LENGTH) {
    return {
      valid: false,
      code: 'INVALID_PASSPHRASE',
      message: `Management passphrase must be at least ${BOUNDS.MIN_MANAGEMENT_PASSPHRASE_LENGTH} characters`,
    };
  }
  if (trimmed.length > BOUNDS.MAX_MANAGEMENT_PASSPHRASE_LENGTH) {
    return {
      valid: false,
      code: 'INVALID_PASSPHRASE',
      message: `Management passphrase cannot exceed ${BOUNDS.MAX_MANAGEMENT_PASSPHRASE_LENGTH} characters`,
    };
  }
  return { valid: true };
}

export function validateBestOf(bestOf: number): ValidationResult {
  if (!BOUNDS.ALLOWED_BEST_OF.includes(bestOf as any)) {
    return {
      valid: false,
      code: 'INVALID_BEST_OF',
      message: `Best-of must be an odd number from 1 to 15`,
    };
  }
  return { valid: true };
}

export function validateEntrantInput(entrant: CreateEntrantInput, entrantType: EntrantType): ValidationResult {
  const name = (entrant.name || '').trim();
  if (!name) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Entrant name cannot be empty' };
  }
  if (name.length > BOUNDS.MAX_NAME_LENGTH) {
    return { valid: false, code: 'INVALID_INPUT', message: `Entrant name cannot exceed ${BOUNDS.MAX_NAME_LENGTH} characters` };
  }

  if (entrantType === 'team') {
    if (!entrant.roster || entrant.roster.length === 0) {
      return { valid: false, code: 'TEAM_ROSTER_REQUIRED', message: 'Teams must have at least one roster member' };
    }
    for (const member of entrant.roster) {
      const memberName = (member || '').trim();
      if (!memberName) {
        return { valid: false, code: 'INVALID_INPUT', message: 'Roster member name cannot be empty' };
      }
      if (memberName.length > BOUNDS.MAX_NAME_LENGTH) {
        return { valid: false, code: 'INVALID_INPUT', message: `Roster member name cannot exceed ${BOUNDS.MAX_NAME_LENGTH} characters` };
      }
    }
  }

  return { valid: true };
}

export function validateEntrantsList(entrants: CreateEntrantInput[], entrantType: EntrantType): ValidationResult {
  if (!entrants || entrants.length < BOUNDS.MIN_ENTRANTS || entrants.length > BOUNDS.MAX_ENTRANTS) {
    return {
      valid: false,
      code: 'ENTRANT_COUNT_OUT_OF_RANGE',
      message: `Tournament must have between ${BOUNDS.MIN_ENTRANTS} and ${BOUNDS.MAX_ENTRANTS} entrants`,
    };
  }

  const seenSeeds = new Set<number>();
  for (let i = 0; i < entrants.length; i++) {
    const entrant = entrants[i];
    const entrantVal = validateEntrantInput(entrant, entrantType);
    if (!entrantVal.valid) {
      return {
        ...entrantVal,
        fields: { entrantIndex: i.toString(), ...(entrantVal.fields || {}) },
      };
    }

    const seed = entrant.seed;
    if (seed === undefined || seed === null || !Number.isInteger(seed) || seed < 1 || seed > entrants.length) {
      return {
        valid: false,
        code: 'INVALID_INPUT',
        message: `Entrant seed must be an integer between 1 and ${entrants.length}`,
        fields: { entrantIndex: i.toString() },
      };
    }

    if (seenSeeds.has(seed)) {
      return {
        valid: false,
        code: 'INVALID_INPUT',
        message: `Duplicate seed ${seed} detected`,
        fields: { entrantIndex: i.toString() },
      };
    }
    seenSeeds.add(seed);
  }

  return { valid: true };
}

export function validateCreateTournamentInput(input: CreateTournamentInput): ValidationResult {
  const nameVal = validateTournamentName(input.name);
  if (!nameVal.valid) return nameVal;

  const bestOfVal = validateBestOf(input.defaultBestOf);
  if (!bestOfVal.valid) return bestOfVal;

  if (input.managementPassphrase) {
    const passphraseVal = validateManagementPassphrase(input.managementPassphrase);
    if (!passphraseVal.valid) return passphraseVal;
  }

  return validateEntrantsList(input.entrants, input.entrantType);
}

export function validateCreateMosconiCupInput(input: CreateMosconiCupInput): ValidationResult {
  const nameVal = validateTournamentName(input.name);
  if (!nameVal.valid) return nameVal;

  if (input.managementPassphrase) {
    const passphraseVal = validateManagementPassphrase(input.managementPassphrase);
    if (!passphraseVal.valid) return passphraseVal;
  }

  // Target score
  if (!input.targetScore || !Number.isInteger(input.targetScore) || input.targetScore < 1 || input.targetScore > 20) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Target score must be an integer between 1 and 20' };
  }

  // Team A validation
  if (!input.teamA || !input.teamA.name?.trim()) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Team A name is required' };
  }
  if (!input.teamA.players || input.teamA.players.length !== 5) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Team A must have exactly 5 players' };
  }
  for (let i = 0; i < input.teamA.players.length; i++) {
    if (!input.teamA.players[i]?.trim()) {
      return { valid: false, code: 'INVALID_INPUT', message: `Team A player ${i + 1} name cannot be empty` };
    }
  }

  // Team B validation
  if (!input.teamB || !input.teamB.name?.trim()) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Team B name is required' };
  }
  if (!input.teamB.players || input.teamB.players.length !== 5) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Team B must have exactly 5 players' };
  }
  for (let i = 0; i < input.teamB.players.length; i++) {
    if (!input.teamB.players[i]?.trim()) {
      return { valid: false, code: 'INVALID_INPUT', message: `Team B player ${i + 1} name cannot be empty` };
    }
  }

  // Matches validation
  if (!input.matches || input.matches.length === 0) {
    return { valid: false, code: 'INVALID_INPUT', message: 'At least one match is required' };
  }

  if (input.targetScore > input.matches.length) {
    return { valid: false, code: 'INVALID_INPUT', message: 'Target score cannot exceed total number of matches' };
  }

  const validMatchTypes = ['team_battle', 'doubles', 'singles'];
  for (let i = 0; i < input.matches.length; i++) {
    const match = input.matches[i];
    if (!validMatchTypes.includes(match.matchType)) {
      return { valid: false, code: 'INVALID_INPUT', message: `Match ${i + 1} has invalid type: ${match.matchType}` };
    }

    if (!match.playersA || match.playersA.length === 0 || match.playersA.some((p) => !p?.trim())) {
      return { valid: false, code: 'INVALID_INPUT', message: `Match ${i + 1} player roster for Team A cannot be empty` };
    }
    if (!match.playersB || match.playersB.length === 0 || match.playersB.some((p) => !p?.trim())) {
      return { valid: false, code: 'INVALID_INPUT', message: `Match ${i + 1} player roster for Team B cannot be empty` };
    }

    if (match.matchType === 'singles' && (match.playersA.length !== 1 || match.playersB.length !== 1)) {
      return { valid: false, code: 'INVALID_INPUT', message: `Match ${i + 1} singles match must have 1 player per team` };
    }
    if (match.matchType === 'doubles' && (match.playersA.length !== 2 || match.playersB.length !== 2)) {
      return { valid: false, code: 'INVALID_INPUT', message: `Match ${i + 1} doubles match must have 2 players per team` };
    }
    if (match.matchType === 'team_battle' && (match.playersA.length !== 5 || match.playersB.length !== 5)) {
      return { valid: false, code: 'INVALID_INPUT', message: `Match ${i + 1} team battle must have 5 players per team` };
    }

    if (match.matchType !== 'team_battle') {
      const bestOfVal = validateBestOf(match.bestOf);
      if (!bestOfVal.valid) {
        return { valid: false, code: 'INVALID_INPUT', message: `Match ${i + 1}: ${bestOfVal.message}` };
      }
    }
  }

  return { valid: true };
}
