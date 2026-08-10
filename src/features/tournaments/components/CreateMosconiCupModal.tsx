import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Loader2, Plus, Shuffle, Trash2, Users, X } from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { BOUNDS, CreateMosconiCupMatchInput } from '../../../../shared/tournaments/contracts';
import { MosconiMatchType } from '../../../../shared/tournaments/types';
import { createMosconiCup } from '../api/client';

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const { t } = useLanguage();
  return createPortal((
    <div data-testid="modal-backdrop" className="fixed left-0 top-0 z-[100] flex h-[100dvh] w-screen items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-5xl overflow-y-auto border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <h2 className="text-base font-bold tracking-tight text-slate-950 dark:text-white sm:text-lg">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white" aria-label={t.tournament.close || 'Close'}>
            <X size={18} />
          </button>
        </div>
        <div className="p-4 sm:p-5">{children}</div>
      </div>
    </div>
  ), document.body);
}

interface MatchRow {
  matchType: MosconiMatchType;
  bestOf: number;
}

const DEFAULT_MATCHES: MatchRow[] = [
  { matchType: 'team_battle', bestOf: 5 },
  { matchType: 'doubles', bestOf: 5 },
  { matchType: 'doubles', bestOf: 5 },
  { matchType: 'singles', bestOf: 5 },
  { matchType: 'singles', bestOf: 5 },
];

const PLAYER_SUGGESTIONS = [
  'Nam V',
  'Nam H',
  'Huy Dao',
  'Long Công Tử',
  'Tuấn Nhảy',
  'Khánh Trắng',
  'Thủy Đục',
  'Chung London',
  'Máy Tính',
];

export function CreateMosconiCupModal({ onClose, onCreated }: { onClose: () => void; onCreated: (result: { adminUrl: string; publicUrl: string }) => void }) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [teamAName, setTeamAName] = useState('Team A');
  const [teamBName, setTeamBName] = useState('Team B');
  const [teamAPlayers, setTeamAPlayers] = useState<string[]>(['', '', '', '', '']);
  const [teamBPlayers, setTeamBPlayers] = useState<string[]>(['', '', '', '', '']);
  const [matches, setMatches] = useState<MatchRow[]>(() => DEFAULT_MATCHES.map((m) => ({ ...m })));
  const [managementPassphrase, setManagementPassphrase] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const targetScore = Math.floor(matches.length / 2) + 1;

  const updatePlayer = (team: 'a' | 'b', index: number, value: string) => {
    if (team === 'a') {
      const next = [...teamAPlayers];
      next[index] = value;
      setTeamAPlayers(next);
    } else {
      const next = [...teamBPlayers];
      next[index] = value;
      setTeamBPlayers(next);
    }
  };

  const randomizePlayers = () => {
    const pool = [...PLAYER_SUGGESTIONS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const nextA: string[] = [];
    const nextB: string[] = [];

    for (let i = 0; i < 5; i++) {
      nextA.push(pool[i] ?? '');
    }
    for (let i = 0; i < 5; i++) {
      nextB.push(pool[i + 5] ?? '');
    }

    setTeamAPlayers(nextA);
    setTeamBPlayers(nextB);
  };

  const updateMatch = (index: number, patch: Partial<MatchRow>) => {
    setMatches((prev) => prev.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  };

  const addMatch = () => {
    setMatches((prev) => [...prev, { matchType: 'singles', bestOf: 5 }]);
  };

  const removeMatch = (index: number) => {
    setMatches((prev) => prev.filter((_, i) => i !== index));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (managementPassphrase.trim().length < BOUNDS.MIN_MANAGEMENT_PASSPHRASE_LENGTH) {
      setError((t.tournament.passphraseTooShort || 'Management passphrase must be at least {min} characters').replace('{min}', BOUNDS.MIN_MANAGEMENT_PASSPHRASE_LENGTH.toString()));
      return;
    }

    // Build match configs — auto-populate team_battle / doubles / singles players
    const matchConfigs: CreateMosconiCupMatchInput[] = matches.map((m) => {
      if (m.matchType === 'team_battle') {
        return {
          matchType: m.matchType,
          bestOf: 5,
          playersA: teamAPlayers,
          playersB: teamBPlayers,
        };
      }
      const defaultA = m.matchType === 'doubles'
        ? [teamAPlayers[0] || '', teamAPlayers[1] || '']
        : [teamAPlayers[0] || ''];
      const defaultB = m.matchType === 'doubles'
        ? [teamBPlayers[0] || '', teamBPlayers[1] || '']
        : [teamBPlayers[0] || ''];

      return {
        matchType: m.matchType,
        bestOf: m.bestOf,
        playersA: defaultA,
        playersB: defaultB,
      };
    });

    setSubmitting(true);
    const res = await createMosconiCup({
      format: 'mosconi_cup',
      name,
      targetScore,
      teamA: { name: teamAName, players: teamAPlayers },
      teamB: { name: teamBName, players: teamBPlayers },
      matches: matchConfigs,
      managementPassphrase,
    });
    setSubmitting(false);

    if ('error' in res) setError(res.error.message);
    else onCreated({ adminUrl: res.data.adminUrl, publicUrl: res.data.publicUrl });
  };

  const matchTypeLabel = (type: MosconiMatchType) => {
    switch (type) {
      case 'team_battle': return t.tournament.teamBattle || 'Team Battle';
      case 'doubles': return t.tournament.doubles || 'Doubles';
      case 'singles': return t.tournament.singles || 'Singles';
    }
  };

  return (
    <Modal title={t.tournament.mosconiCupCreateTitle || 'Create Mosconi Cup'} onClose={onClose}>
      <datalist id="mosconi-player-suggestions">
        {PLAYER_SUGGESTIONS.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      <form onSubmit={submit} className="space-y-6">
        {error && <div className="flex items-center gap-2 border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"><AlertCircle size={18} />{error}</div>}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left column: Tournament info + teams */}
          <div className="space-y-5">
            {/* Name */}
            <div className="space-y-2">
              <label htmlFor="mosconi-name" className="text-xs font-semibold">{t.tournament.nameLabel} <span className="text-red-600">*</span></label>
              <input id="mosconi-name" required value={name} onChange={(e) => setName(e.target.value)} maxLength={BOUNDS.MAX_TOURNAMENT_NAME_LENGTH} placeholder={t.tournament.namePlaceholder} className="w-full border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </div>

            {/* Teams Header + Randomize button */}
            <div className="flex items-center justify-between pt-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{t.tournament.teamsLabel || 'Teams & Rosters'}</h3>
              <button type="button" onClick={randomizePlayers} className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-500 dark:text-blue-400">
                <Shuffle size={14} />{t.tournament.randomize || 'Randomize'}
              </button>
            </div>

            {/* Team A */}
            <div className="space-y-3 border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900 dark:bg-blue-950/20">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-blue-600" />
                <input value={teamAName} onChange={(e) => setTeamAName(e.target.value)} placeholder={t.tournament.teamNamePlaceholder} className="flex-1 border-0 bg-transparent text-sm font-bold text-blue-900 outline-none placeholder:text-blue-400 dark:text-blue-100 dark:placeholder:text-blue-500" />
              </div>
              <div className="grid gap-2 sm:grid-cols-5">
                {teamAPlayers.map((player, i) => (
                  <input key={i} required list="mosconi-player-suggestions" value={player} onChange={(e) => updatePlayer('a', i, e.target.value)} placeholder={`P${i + 1}`} className="w-full border border-blue-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-blue-600 dark:border-blue-800 dark:bg-slate-800 dark:text-white" />
                ))}
              </div>
            </div>

            {/* Team B */}
            <div className="space-y-3 border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-amber-600" />
                <input value={teamBName} onChange={(e) => setTeamBName(e.target.value)} placeholder={t.tournament.teamNamePlaceholder} className="flex-1 border-0 bg-transparent text-sm font-bold text-amber-900 outline-none placeholder:text-amber-400 dark:text-amber-100 dark:placeholder:text-amber-500" />
              </div>
              <div className="grid gap-2 sm:grid-cols-5">
                {teamBPlayers.map((player, i) => (
                  <input key={i} required list="mosconi-player-suggestions" value={player} onChange={(e) => updatePlayer('b', i, e.target.value)} placeholder={`P${i + 1}`} className="w-full border border-amber-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-amber-600 dark:border-amber-800 dark:bg-slate-800 dark:text-white" />
                ))}
              </div>
            </div>

            {/* Passphrase */}
            <div className="space-y-2">
              <label htmlFor="mosconi-passphrase" className="flex items-center gap-2 text-xs font-semibold">{t.tournament.managementPassphraseLabel} <span className="text-red-600">*</span></label>
              <input id="mosconi-passphrase" required minLength={BOUNDS.MIN_MANAGEMENT_PASSPHRASE_LENGTH} type="password" value={managementPassphrase} onChange={(e) => setManagementPassphrase(e.target.value)} placeholder={t.tournament.managementPassphrasePlaceholder} className="w-full border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
              <p className="text-xs text-slate-500">{t.tournament.managementPassphraseHint}</p>
            </div>
          </div>

          {/* Right column: Match schedule */}
          <div className="min-w-0 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{t.tournament.matchListLabel || 'Match Schedule'}</h3>
              <button type="button" onClick={addMatch} className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-500">
                <Plus size={14} />{t.tournament.addMatch || 'Add Match'}
              </button>
            </div>

            <div className="space-y-2">
              {matches.map((match, index) => (
                <div key={index} className="flex flex-wrap items-center gap-2 border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center text-[10px] font-bold text-slate-400">{index + 1}</span>

                  <select value={match.matchType} onChange={(e) => updateMatch(index, { matchType: e.target.value as MosconiMatchType })} className="flex-1 border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-700 dark:text-white">
                    <option value="team_battle">{matchTypeLabel('team_battle')}</option>
                    <option value="doubles">{matchTypeLabel('doubles')}</option>
                    <option value="singles">{matchTypeLabel('singles')}</option>
                  </select>

                  {match.matchType !== 'team_battle' && (
                    <select value={match.bestOf} onChange={(e) => updateMatch(index, { bestOf: Number(e.target.value) })} className="w-20 border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-700 dark:text-white">
                      {BOUNDS.ALLOWED_BEST_OF.map((b) => (
                        <option key={b} value={b}>Bo{b}</option>
                      ))}
                    </select>
                  )}

                  {match.matchType === 'team_battle' && (
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">5×Bo1</span>
                  )}

                  <button type="button" onClick={() => removeMatch(index)} disabled={matches.length <= 1} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/30">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <p className="text-[10px] leading-relaxed text-slate-400">
              {t.tournament.mosconiMatchHint || 'Team Battle: all 5 players play 1v1 (Bo1). Doubles/Singles: configurable best-of series.'}
            </p>
          </div>
        </div>

        {/* Submit */}
        <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button disabled={submitting} className="flex w-full items-center justify-center gap-2 bg-blue-700 py-3 text-sm font-bold text-white disabled:opacity-50 hover:bg-blue-600">
            {submitting && <Loader2 size={18} className="animate-spin" />}
            {submitting ? t.tournament.creating : t.tournament.createButton}
          </button>
          <p className="text-center text-xs text-slate-500">{t.tournament.createModalHint}</p>
        </div>
      </form>
    </Modal>
  );
}
