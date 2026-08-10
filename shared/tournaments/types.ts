export type TournamentFormat = 'single_elimination' | 'double_elimination' | 'round_robin' | 'mosconi_cup';
export type EntrantType = 'individual' | 'team';
export type TournamentStatus = 'draft' | 'active' | 'completed';
export type MatchState = 'blocked' | 'ready' | 'draft' | 'completed' | 'bye';
export type BracketSide = 'winners' | 'losers' | 'grand_final' | 'round_robin' | 'mosconi_cup';

export type MatchSource =
  | { type: 'seed'; seed: number }
  | { type: 'match_winner'; matchId: string }
  | { type: 'match_loser'; matchId: string };

export type MosconiMatchType = 'team_battle' | 'doubles' | 'singles';

export interface MosconiSubMatch {
  id: string;
  playerA: string;
  playerB: string;
  winner: 'a' | 'b' | null;
  state: 'ready' | 'completed';
}

export interface MosconiMatchMeta {
  matchType: MosconiMatchType;
  playersA: string[];
  playersB: string[];
  subMatches?: MosconiSubMatch[];
}

export interface MosconiCupConfig {
  targetScore: number;
}

export interface Tournament {
  id: string;
  name: string;
  format: TournamentFormat;
  entrantType: EntrantType;
  status: TournamentStatus;
  defaultBestOf: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  mosconiConfig?: MosconiCupConfig;
}

export interface Entrant {
  id: string;
  tournamentId: string;
  seed: number;
  name: string;
  roster: string[];
}

export interface Match {
  id: string;
  tournamentId: string;
  side: BracketSide;
  round: number;
  position: number;
  sourceA: MatchSource;
  sourceB: MatchSource;
  entrantAId: string | null;
  entrantBId: string | null;
  bestOf: number;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  state: MatchState;
  privateNote: string | null;
  /** Persisted activation time for Mosconi phases; absent on legacy matches. */
  startedAt?: string | null;
  mosconiMeta?: MosconiMatchMeta;
}

export interface TournamentAggregate {
  tournament: Tournament;
  entrants: Entrant[];
  matches: Match[];
}

export interface StandingsRow {
  entrantId: string;
  rank: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scoreFor: number;
  scoreAgainst: number;
  scoreDifference: number;
  points: number;
}
