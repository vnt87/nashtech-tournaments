import { Check, ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { PublicTournamentDto } from '../../../../shared/tournaments/contracts';
import { Match, MosconiMatchType } from '../../../../shared/tournaments/types';
import { MosconiLightboard } from '../components/MosconiLightboard';
import { MosconiLiveStatus } from '../components/MosconiLiveStatus';

interface MosconiCupPublicProps {
  data: PublicTournamentDto;
}

function getTeamScores(data: PublicTournamentDto) {
  const teamA = data.entrants[0];
  const teamB = data.entrants[1];
  let scoreA = 0;
  let scoreB = 0;
  for (const m of data.matches) {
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

export function MosconiCupPublic({ data }: MosconiCupPublicProps) {
  const { t } = useLanguage();
  const { teamA, teamB, scoreA, scoreB } = getTeamScores(data);
  const config = (data as any).mosconiConfig || (data as any).tournament?.mosconiConfig;
  const targetScore = config?.targetScore || 5;
  const isComplete = data.status === 'completed';
  const winner = isComplete ? (scoreA > scoreB ? teamA : teamB) : null;

  return (
    <div className="space-y-6">
      <MosconiLightboard
        name={data.name}
        scoreText={`${teamA?.name || 'Team A'} ${scoreA} - ${scoreB} ${teamB?.name || 'Team B'}`}
        live={data.matches.some((match) => Boolean(match.startedAt) && match.state !== 'completed')}
      />
      {/* Scoreboard Header */}
      <div className="relative overflow-hidden border border-slate-300 bg-white text-slate-950 shadow-xl dark:border-slate-700 dark:bg-slate-950 dark:text-white">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-100/70 via-transparent to-amber-100/70 dark:from-blue-600/10 dark:to-amber-600/10" />
        <div className="relative px-6 py-8">
          <div className="flex items-center justify-center gap-6 sm:gap-12">
            <div className="flex-1 text-right">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-300">{teamA?.name || 'Team A'}</p>
              <p className="mt-1 text-5xl font-black tabular-nums sm:text-7xl">{scoreA}</p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">vs</span>
              <span className="text-[10px] font-medium text-slate-500">{(t.tournament.pointsToWin || 'First to {target}').replace('{target}', targetScore.toString())}</span>
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-300">{teamB?.name || 'Team B'}</p>
              <p className="mt-1 text-5xl font-black tabular-nums sm:text-7xl">{scoreB}</p>
            </div>
          </div>

          <div className="mx-auto mt-6 flex h-2 max-w-md overflow-hidden bg-slate-200 dark:bg-slate-800">
            <div className="bg-blue-500 transition-all duration-500" style={{ width: `${(scoreA / targetScore) * 100}%` }} />
            <div className="flex-1" />
            <div className="bg-amber-500 transition-all duration-500" style={{ width: `${(scoreB / targetScore) * 100}%` }} />
          </div>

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
        {data.matches.map((match, index) => (
          <PublicMatchRow key={match.id} match={match as Match} index={index} teamAName={teamA?.name || 'Team A'} teamBName={teamB?.name || 'Team B'} t={t} />
        ))}
      </div>
    </div>
  );
}

function PublicMatchRow({ match, index, teamAName, teamBName, t }: {
  match: Match;
  index: number;
  teamAName: string;
  teamBName: string;
  t: any;
}) {
  const [expanded, setExpanded] = useState(false);
  const meta = match.mosconiMeta;
  if (!meta) return null;

  const isTeamBattle = meta.matchType === 'team_battle';
  const isMatchCompleted = match.state === 'completed';

  return (
    <div className={`border transition ${match.startedAt && !isMatchCompleted ? 'border-red-300 bg-red-50/40 shadow-sm dark:border-red-900/70 dark:bg-red-950/20' : isMatchCompleted ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}>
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
          liveLabel={t.tournament.live || 'Live'}
          startedLabel={t.tournament.started || 'Started'}
          elapsedLabel={t.tournament.elapsed || 'Elapsed'}
        />

        {(match.scoreA !== null || match.scoreB !== null) && (
          <div className="flex items-center gap-2 text-sm font-bold tabular-nums">
            <span className={match.winnerId === match.entrantAId ? 'text-blue-600' : 'text-slate-400'}>{match.scoreA ?? 0}</span>
            <span className="text-slate-300">-</span>
            <span className={match.winnerId === match.entrantBId ? 'text-amber-600' : 'text-slate-400'}>{match.scoreB ?? 0}</span>
          </div>
        )}

        {isMatchCompleted && <Check size={16} className="text-emerald-500" />}

        {isTeamBattle && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-label={t.tournament.matchListLabel || 'Match Schedule'}
            aria-expanded={expanded}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        )}
      </div>

      {!isTeamBattle && (
        <div className={`flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800 ${match.startedAt && !isMatchCompleted ? 'text-sm font-bold' : 'text-slate-500'}`}>
          <span className="max-w-full break-words text-blue-600">{meta.playersA.join(' & ')}</span>
          <span>vs</span>
          <span className="max-w-full break-words text-amber-600">{meta.playersB.join(' & ')}</span>
        </div>
      )}

      {isTeamBattle && expanded && (
        <div className="border-t border-slate-100 dark:border-slate-800">
          {(meta.subMatches || []).map((sub, subIdx) => (
            <div key={sub.id} className="flex items-center gap-3 border-b border-slate-50 px-4 py-2 last:border-0 dark:border-slate-800/50">
              <span className="w-5 text-center text-[10px] font-bold text-slate-400">{subIdx + 1}</span>
              <div className="flex flex-1 items-center gap-2 text-xs">
                <span className={`font-medium ${sub.winner === 'a' ? 'text-blue-600 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>{sub.playerA || '?'}</span>
                <span className="text-slate-300">vs</span>
                <span className={`font-medium ${sub.winner === 'b' ? 'text-amber-600 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>{sub.playerB || '?'}</span>
              </div>
              {sub.state === 'completed' && (
                <span className={`text-[10px] font-bold ${sub.winner === 'a' ? 'text-blue-600' : 'text-amber-600'}`}>
                  {sub.winner === 'a' ? teamAName : teamBName}
                </span>
              )}
              {sub.state !== 'completed' && (
                <span className="text-[10px] text-slate-400">—</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MosconiCupPublic;
