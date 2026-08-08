import { describe, it, expect } from 'vitest';
import { TournamentAggregate } from '../../shared/tournaments/types';
import { validateCreateTournamentInput, validateCreateMosconiCupInput } from '../../shared/tournaments/validation';
import { toPublicDto } from '../../shared/tournaments/serializers';

describe('Tournament Domain Contracts & Validation', () => {
  it('rejects empty tournament names', () => {
    const res = validateCreateTournamentInput({
      name: '   ',
      format: 'single_elimination',
      entrantType: 'individual',
      defaultBestOf: 3,
      managementPassphrase: 'secret',
      entrants: [
        { name: 'Player 1', seed: 1, roster: [] },
        { name: 'Player 2', seed: 2, roster: [] },
      ],
    });
    expect(res.valid).toBe(false);
    expect(res.code).toBe('TOURNAMENT_NAME_REQUIRED');
  });

  it('rejects invalid best-of numbers', () => {
    const res = validateCreateTournamentInput({
      name: 'Valid Cup',
      format: 'single_elimination',
      entrantType: 'individual',
      defaultBestOf: 4, // Must be odd 1-15
      managementPassphrase: 'secret',
      entrants: [
        { name: 'Player 1', seed: 1, roster: [] },
        { name: 'Player 2', seed: 2, roster: [] },
      ],
    });
    expect(res.valid).toBe(false);
    expect(res.code).toBe('INVALID_BEST_OF');
  });

  it('rejects entrant count out of bounds (<2 or >32)', () => {
    const resUnder = validateCreateTournamentInput({
      name: 'Valid Cup',
      format: 'single_elimination',
      entrantType: 'individual',
      defaultBestOf: 3,
      managementPassphrase: 'secret_passphrase',
      entrants: [{ name: 'Player 1', seed: 1, roster: [] }],
    });
    expect(resUnder.valid).toBe(false);
    expect(resUnder.code).toBe('ENTRANT_COUNT_OUT_OF_RANGE');

    const resOver = validateCreateTournamentInput({
      name: 'Valid Cup',
      format: 'single_elimination',
      entrantType: 'individual',
      defaultBestOf: 3,
      managementPassphrase: 'secret_passphrase',
      entrants: Array.from({ length: 33 }, (_, i) => ({ name: `Player ${i + 1}`, seed: i + 1, roster: [] })),
    });
    expect(resOver.valid).toBe(false);
    expect(resOver.code).toBe('ENTRANT_COUNT_OUT_OF_RANGE');
  });

  it('requires team roster for team entrant types', () => {
    const res = validateCreateTournamentInput({
      name: 'Team Cup',
      format: 'single_elimination',
      entrantType: 'team',
      defaultBestOf: 3,
      managementPassphrase: 'secret_passphrase',
      entrants: [
        { name: 'Team Alpha', seed: 1, roster: [] }, // Empty roster!
        { name: 'Team Beta', seed: 2, roster: ['Bob'] },
      ],
    });
    expect(res.valid).toBe(false);
    expect(res.code).toBe('TEAM_ROSTER_REQUIRED');
  });

  it('requires a management passphrase of at least 3 characters', () => {
    const base = {
      name: 'Passphrase Cup', format: 'single_elimination' as const, entrantType: 'individual' as const,
      defaultBestOf: 3, entrants: [{ name: 'A', seed: 1, roster: [] }, { name: 'B', seed: 2, roster: [] }],
    };
    expect(validateCreateTournamentInput({ ...base, managementPassphrase: '   ' }).code).toBe('INVALID_PASSPHRASE');
    expect(validateCreateTournamentInput({ ...base, managementPassphrase: 'ab' }).code).toBe('INVALID_PASSPHRASE');
    expect(validateCreateTournamentInput({ ...base, managementPassphrase: 'abc' }).valid).toBe(true);
  });

  it('proves toPublicDto recursively removes private notes and tokens', () => {
    const mockAggregate: TournamentAggregate = {
      tournament: {
        id: 't-123',
        name: 'Secret Cup',
        format: 'single_elimination',
        entrantType: 'individual',
        status: 'active',
        defaultBestOf: 3,
        version: 2,
        createdAt: '2026-08-06T00:00:00Z',
        updatedAt: '2026-08-06T01:00:00Z',
      },
      entrants: [
        { id: 'e-1', tournamentId: 't-123', seed: 1, name: 'Alice', roster: [] },
        { id: 'e-2', tournamentId: 't-123', seed: 2, name: 'Bob', roster: [] },
      ],
      matches: [
        {
          id: 'm-1',
          tournamentId: 't-123',
          side: 'winners',
          round: 1,
          position: 1,
          sourceA: { type: 'seed', seed: 1 },
          sourceB: { type: 'seed', seed: 2 },
          entrantAId: 'e-1',
          entrantBId: 'e-2',
          bestOf: 3,
          scoreA: 2,
          scoreB: 0,
          winnerId: 'e-1',
          state: 'completed',
          privateNote: 'Organizer secret note: Alice had a great start!',
        },
      ],
    };

    const publicDto = toPublicDto(mockAggregate);
    const jsonString = JSON.stringify(publicDto);

    expect(jsonString).not.toContain('privateNote');
    expect(jsonString).not.toContain('Organizer secret note');
    expect(jsonString).not.toContain('adminToken');
    expect(jsonString).not.toContain('admin_token_hash');
    expect(publicDto.matches[0]).not.toHaveProperty('privateNote');
  });

  it('validates CreateMosconiCupInput for target score and player roster requirements', () => {
    const validBase = {
      format: 'mosconi_cup' as const,
      name: 'Mosconi Test',
      targetScore: 2,
      teamA: { name: 'Team A', players: ['A1', 'A2', 'A3', 'A4', 'A5'] },
      teamB: { name: 'Team B', players: ['B1', 'B2', 'B3', 'B4', 'B5'] },
      matches: [
        { matchType: 'singles' as const, bestOf: 3, playersA: ['A1'], playersB: ['B1'] },
        { matchType: 'singles' as const, bestOf: 3, playersA: ['A2'], playersB: ['B2'] },
      ],
      managementPassphrase: 'pass',
    };

    expect(validateCreateMosconiCupInput(validBase).valid).toBe(true);

    // Reject targetScore > matches length
    const overTarget = { ...validBase, targetScore: 3 };
    expect(validateCreateMosconiCupInput(overTarget).valid).toBe(false);
    expect(validateCreateMosconiCupInput(overTarget).message).toContain('Target score cannot exceed total number of matches');

    // Reject empty match players
    const emptyPlayers = {
      ...validBase,
      matches: [{ matchType: 'singles' as const, bestOf: 3, playersA: [''], playersB: ['B1'] }],
    };
    expect(validateCreateMosconiCupInput(emptyPlayers).valid).toBe(false);
  });
});
