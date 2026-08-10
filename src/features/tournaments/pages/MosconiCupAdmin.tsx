import { useEffect, useState } from 'react';
import { AlertCircle, Check, ChevronDown, ChevronUp, Loader2, Trophy, X } from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { AdminTournamentDto, MatchCommand } from '../../../../shared/tournaments/contracts';
import { Match, MosconiMatchType, MosconiSubMatch } from '../../../../shared/tournaments/types';
import { updateMatch } from '../api/client';
import { MosconiLightboard } from '../components/MosconiLightboard';
import { MosconiLiveStatus } from '../components/MosconiLiveStatus';
import { DigitalScore } from '../components/DigitalScore';

interface MosconiCupAdminProps {
  data: AdminTournamentDto;
  adminToken: string;
  version: number;
  onRefresh: () => void;
}

function getTeamScores(data: AdminTournamentDto) {
  const teamA = data.aggregate.entrants[0];
  const teamB = data.aggregate.entrants[1];
  let scoreA = 0;
  let scoreB = 0;
  for (const m of data.aggregate.matches) {
    if (m.state === 'completed' && m.winnerId) {
      if (m.winnerId === teamA?.id) scoreA++;
      else if (m.winnerId === teamB?.id) scoreB++;
    }
  }
  return { teamA, teamB, scoreA, scoreB };
}

function matchTypeLabel(type: MosconiMatchType, t: any) {
  switch (type) {
    case 'team_battle': return t.tournament.teamBattle || 'Team Battle';
    case 'doubles': return t.tournament.doubles || 'Doubles';
    case 'singles': return t.tournament.singles || 'Singles';
    default: return type;
  }
}

function matchTypeBadgeClasses(type: MosconiMatchType) {
  switch (type) {
    case 'team_battle': return 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300';
    case 'doubles': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300';
    case 'singles': return 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300';
    default: return 'bg-slate-100 text-slate-600';
  }
}

export function MosconiCupAdmin({ data, adminToken, version, onRefresh }: MosconiCupAdminProps) {
  const { t } = useLanguage();
  const [expandedMatchIds, setExpandedMatchIds] = useState<Set<string>>(() => new Set());
  const { teamA, teamB, scoreA, scoreB } = getTeamScores(data);
  const config = data.aggregate.tournament.mosconiConfig;
  const targetScore = config?.targetScore || 5;
  const isComplete = data.aggregate.tournament.status === 'completed';
  const winner = isComplete ? (scoreA > scoreB ? teamA : teamB) : null;

  return (
    <div className="space-y-6">
      <MosconiLightboard
        name={data.aggregate.tournament.name}
        scoreText={`${teamA?.name || 'Team A'} ${scoreA} - ${scoreB} ${teamB?.name || 'Team B'}`}
        live={data.aggregate.matches.some((match) => Boolean(match.startedAt) && match.state !== 'completed')}
      />
      {/* Scoreboard Header */}
      <div className="relative overflow-hidden border border-slate-300 bg-white text-slate-950 shadow-xl dark:border-slate-700 dark:bg-slate-950 dark:text-white">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-100/70 via-transparent to-amber-100/70 dark:from-blue-600/10 dark:to-amber-600/10" />
        <div className="relative px-6 py-8">
          {/* Score display */}
          <div className="flex items-center justify-center gap-6 sm:gap-12">
            <div className="flex-1 text-right">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-300">{teamA?.name || 'Team A'}</p>
              <p className="mt-1 text-5xl font-black tabular-nums sm:text-7xl">{scoreA}</p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-500">vs</span>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-500">{(t.tournament.pointsToWin || 'First to {target}').replace('{target}', targetScore.toString())}</span>
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-300">{teamB?.name || 'Team B'}</p>
              <p className="mt-1 text-5xl font-black tabular-nums sm:text-7xl">{scoreB}</p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mx-auto mt-6 flex h-2 max-w-md overflow-hidden bg-slate-200 dark:bg-slate-800">
            <div className="bg-blue-500 transition-all duration-500" style={{ width: `${(scoreA / targetScore) * 100}%` }} />
            <div className="flex-1" />
            <div className="bg-amber-500 transition-all duration-500" style={{ width: `${(scoreB / targetScore) * 100}%` }} />
          </div>

          {/* Winner banner */}
          {winner && (
            <div className="mt-6 flex items-center justify-center gap-2 text-lg font-bold text-emerald-400">
              <Trophy size={20} />
              {(t.tournament.teamWins || '{team} wins!').replace('{team}', winner.name)}
            </div>
          )}
        </div>
      </div>

      {/* Match list */}
      <div className="space-y-3">
        {data.aggregate.matches.map((match, index) => (
          <MatchRow
            key={match.id}
            match={match}
            index={index}
            teamAName={teamA?.name || 'Team A'}
            teamBName={teamB?.name || 'Team B'}
            adminToken={adminToken}
            version={version}
            onRefresh={onRefresh}
            isComplete={isComplete}
            t={t}
            expanded={expandedMatchIds.has(match.id)}
            setExpanded={(expanded) => setExpandedMatchIds((current) => {
              const next = new Set(current);
              if (expanded) next.add(match.id); else next.delete(match.id);
              return next;
            })}
          />
        ))}
      </div>
    </div>
  );
}

function MatchRow({ match, index, teamAName, teamBName, adminToken, version, onRefresh, isComplete, t, expanded, setExpanded }: {
  match: Match;
  index: number;
  teamAName: string;
  teamBName: string;
  adminToken: string;
  version: number;
  onRefresh: () => void;
  isComplete: boolean;
  t: any;
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [scoreA, setScoreA] = useState(match.scoreA ?? 0);
  const [scoreB, setScoreB] = useState(match.scoreB ?? 0);

  const meta = match.mosconiMeta;
  if (!meta) return null;

  const isTeamBattle = meta.matchType === 'team_battle';
  const isMatchCompleted = match.state === 'completed';
  const isLive = Boolean(match.startedAt) && !isMatchCompleted;
  const canScore = !isComplete && !isMatchCompleted && Boolean(match.startedAt);

  useEffect(() => {
    setScoreA(match.scoreA ?? 0);
    setScoreB(match.scoreB ?? 0);
  }, [match.scoreA, match.scoreB]);

  const sendCommand = async (command: MatchCommand) => {
    setLoading(true);
    setError('');
    const res = await updateMatch(adminToken, match.id, { expectedVersion: version, command });
    setLoading(false);
    if ('error' in res) {
      setError(res.error.message);
      if (res.error.code === 'STALE_VERSION') {
        onRefresh();
      }
    } else {
      onRefresh();
    }
  };

  const winsNeeded = isTeamBattle ? 0 : Math.floor(match.bestOf / 2) + 1;

  const changeScore = async (side: 'A' | 'B', delta: number) => {
    if (!canScore || loading) return;
    const nextA = side === 'A' ? Math.max(0, Math.min(winsNeeded, scoreA + delta)) : scoreA;
    const nextB = side === 'B' ? Math.max(0, Math.min(winsNeeded, scoreB + delta)) : scoreB;
    if (nextA === scoreA && nextB === scoreB) return;
    setLoading(true);
    const res = await updateMatch(adminToken, match.id, {
      expectedVersion: version,
      command: { type: 'saveDraftScore', scoreA: nextA, scoreB: nextB },
    });
    setLoading(false);
    if ('error' in res) {
      setError(res.error.message);
      if (res.error.code === 'STALE_VERSION') onRefresh();
    } else {
      setScoreA(nextA);
      setScoreB(nextB);
      onRefresh();
    }
  };

  return (
    <div className={`border transition ${match.startedAt && !isMatchCompleted ? 'border-red-300 bg-red-50/40 shadow-sm dark:border-red-900/70 dark:bg-red-950/20' : isMatchCompleted ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}>
      {/* Match header */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center text-xs font-bold text-slate-400">{index + 1}</span>
        <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${matchTypeBadgeClasses(meta.matchType)}`}>
          {matchTypeLabel(meta.matchType, t)}
        </span>

        {!isTeamBattle && (
          <span className="text-[10px] font-medium text-slate-500">Bo{match.bestOf}</span>
        )}

        <div className="flex-1" />

        <MosconiLiveStatus
          startedAt={match.startedAt}
          completed={isMatchCompleted}
          canStart={!isComplete && !isMatchCompleted && Boolean(match.entrantAId && match.entrantBId)}
          onStart={() => sendCommand({ type: 'startMosconiMatch' })}
          startLabel={t.tournament.startPhase || 'Start'}
          liveLabel={t.tournament.live || 'Live'}
          startedLabel={t.tournament.started || 'Started'}
          elapsedLabel={t.tournament.elapsed || 'Elapsed'}
        />

        {/* Score display */}
        {(match.scoreA !== null || match.scoreB !== null) && (
          <div className="flex items-center gap-2 text-sm font-bold tabular-nums">
            <span className={match.winnerId === match.entrantAId ? 'text-blue-600' : 'text-slate-400'}>{match.scoreA ?? 0}</span>
            <span className="text-slate-300">-</span>
            <span className={match.winnerId === match.entrantBId ? 'text-amber-600' : 'text-slate-400'}>{match.scoreB ?? 0}</span>
          </div>
        )}

        {isMatchCompleted && (
          <Check size={16} className="text-emerald-500" />
        )}

        {/* Expand button for team battle */}
        {isTeamBattle && (
          <button type="button" onClick={() => setExpanded(!expanded)} aria-label={t.tournament.matchListLabel || 'Match Schedule'} aria-expanded={expanded} className="min-h-11 min-w-11 rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        )}
      </div>

      {/* Player assignments */}
      {!isTeamBattle && (
        <div className={`flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800 ${match.startedAt && !isMatchCompleted ? 'text-sm font-bold' : 'text-slate-500'}`}>
          <span className="max-w-full break-words text-blue-600">{meta.playersA.join(' & ')}</span>
          <span>vs</span>
          <span className="max-w-full break-words text-amber-600">{meta.playersB.join(' & ')}</span>
        </div>
      )}

      {!isTeamBattle && !match.startedAt && !isMatchCompleted && (
        <p className="border-t border-slate-100 px-4 py-2 text-[10px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {t.tournament.startPhaseHint || 'Start this phase to enable score entry.'}
        </p>
      )}

      {/* Incremental scoring for individual Mosconi phases */}
      {!isTeamBattle && (
        <div className={`mosconi-inline-scoreboard border-t border-slate-100 px-4 py-4 dark:border-slate-800 ${isLive ? 'mosconi-inline-scoreboard--live' : 'mosconi-inline-scoreboard--subtle'}`}>
          {isLive ? (
            <>
              <div className="mosconi-inline-scoreboard__players">
                <div className="mosconi-inline-scoreboard__player mosconi-inline-scoreboard__player--a">
                  <span>{meta.playersA.join(' & ')}</span>
                  <DigitalScore value={scoreA} label={teamAName} accent="home" />
                  {canScore && <div className="scoreboard-controls"><button type="button" onClick={() => changeScore('A', -1)} disabled={loading || scoreA === 0} aria-label={`${t.tournament.decreaseScore} ${teamAName}`}><ChevronDown size={22} /></button><button type="button" onClick={() => changeScore('A', 1)} disabled={loading || scoreA >= winsNeeded} aria-label={`${t.tournament.increaseScore} ${teamAName}`}><ChevronUp size={22} /></button></div>}
                </div>
                <div className="mosconi-inline-scoreboard__versus" aria-hidden="true">VS</div>
                <div className="mosconi-inline-scoreboard__player mosconi-inline-scoreboard__player--b">
                  <span>{meta.playersB.join(' & ')}</span>
                  <DigitalScore value={scoreB} label={teamBName} accent="away" />
                  {canScore && <div className="scoreboard-controls"><button type="button" onClick={() => changeScore('B', -1)} disabled={loading || scoreB === 0} aria-label={`${t.tournament.decreaseScore} ${teamBName}`}><ChevronDown size={22} /></button><button type="button" onClick={() => changeScore('B', 1)} disabled={loading || scoreB >= winsNeeded} aria-label={`${t.tournament.increaseScore} ${teamBName}`}><ChevronUp size={22} /></button></div>}
                </div>
              </div>
              {canScore && (
                <div className="mt-4 flex justify-center">
                  <button type="button" disabled={loading || (scoreA !== winsNeeded && scoreB !== winsNeeded)} onClick={() => sendCommand({ type: 'completeResult', scoreA, scoreB })} className="score-button score-button--confirm">
                    {t.tournament.saveResult}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="mosconi-inline-scoreboard__summary">
              <span>{meta.playersA.join(' & ')}</span>
              <strong>{scoreA} - {scoreB}</strong>
              <span>{meta.playersB.join(' & ')}</span>
            </div>
          )}
        </div>
      )}

      {/* Clear result button for completed non-team-battle matches */}
      {!isTeamBattle && isMatchCompleted && !isComplete && (
        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2 dark:border-slate-800">
          <button
            type="button"
            onClick={() => sendCommand({ type: 'clearResult' })}
            disabled={loading}
            className="text-[10px] font-medium text-red-600 hover:text-red-500 disabled:opacity-50"
          >
            {t.tournament.clearResult || 'Clear Score'}
          </button>
        </div>
      )}

      {/* Team battle expanded sub-matches */}
      {isTeamBattle && expanded && (
        <div className="border-t border-slate-100 dark:border-slate-800">
          {(meta.subMatches || []).map((sub, subIdx) => (
            <SubMatchRow
              key={sub.id}
              sub={sub}
              subIdx={subIdx}
              matchId={match.id}
              teamAName={teamAName}
              teamBName={teamBName}
              adminToken={adminToken}
              version={version}
              onRefresh={onRefresh}
              onError={setError}
              canScore={canScore}
            />
          ))}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle size={14} />{error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center border-t border-slate-100 py-2 dark:border-slate-800">
          <Loader2 size={14} className="animate-spin text-slate-400" />
        </div>
      )}
    </div>
  );
}

function SubMatchRow({ sub, subIdx, matchId, teamAName, teamBName, adminToken, version, onRefresh, onError, canScore }: {
  sub: MosconiSubMatch;
  subIdx: number;
  matchId: string;
  teamAName: string;
  teamBName: string;
  adminToken: string;
  version: number;
  onRefresh: () => void;
  onError: (msg: string) => void;
  canScore: boolean;
}) {
  const [loading, setLoading] = useState(false);

  const handleWinner = async (winner: 'a' | 'b') => {
    setLoading(true);
    onError('');
    const res = await updateMatch(adminToken, matchId, {
      expectedVersion: version,
      command: { type: 'completeMosconiSubMatch', subMatchId: sub.id, winner },
    });
    setLoading(false);
    if ('error' in res) {
      onError(res.error.message);
      if (res.error.code === 'STALE_VERSION') {
        onRefresh();
      }
    } else {
      onRefresh();
    }
  };

  const handleClear = async () => {
    setLoading(true);
    onError('');
    const res = await updateMatch(adminToken, matchId, {
      expectedVersion: version,
      command: { type: 'clearMosconiSubMatch', subMatchId: sub.id },
    });
    setLoading(false);
    if ('error' in res) {
      onError(res.error.message);
      if (res.error.code === 'STALE_VERSION') {
        onRefresh();
      }
    } else {
      onRefresh();
    }
  };

  const isSubCompleted = sub.state === 'completed';

  return (
    <div className="flex items-center gap-3 border-b border-slate-50 px-4 py-2 last:border-0 dark:border-slate-800/50">
      <span className="w-5 text-center text-[10px] font-bold text-slate-400">{subIdx + 1}</span>

      <div className="flex flex-1 items-center gap-2 text-xs">
        <span className={`font-medium ${sub.winner === 'a' ? 'text-blue-600 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>{sub.playerA || '?'}</span>
        <span className="text-slate-300">vs</span>
        <span className={`font-medium ${sub.winner === 'b' ? 'text-amber-600 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>{sub.playerB || '?'}</span>
      </div>

      {isSubCompleted && (
        <span className={`text-[10px] font-bold ${sub.winner === 'a' ? 'text-blue-600' : 'text-amber-600'}`}>
          {sub.winner === 'a' ? teamAName : teamBName}
        </span>
      )}

      {canScore && !isSubCompleted && (
        <div className="flex gap-1">
          <button type="button" onClick={() => handleWinner('a')} disabled={loading} className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-800 dark:bg-blue-950/30">
            {teamAName}
          </button>
          <button type="button" onClick={() => handleWinner('b')} disabled={loading} className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/30">
            {teamBName}
          </button>
        </div>
      )}

      {canScore && isSubCompleted && (
        <button type="button" onClick={handleClear} disabled={loading} className="text-[10px] text-red-500 hover:text-red-400 disabled:opacity-50">
          <X size={12} />
        </button>
      )}

      {loading && <Loader2 size={12} className="animate-spin text-slate-400" />}
    </div>
  );
}

export default MosconiCupAdmin;
