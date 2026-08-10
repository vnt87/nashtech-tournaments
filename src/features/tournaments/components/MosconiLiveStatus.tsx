import { Clock3, Play, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';

interface MosconiLiveStatusProps {
  startedAt?: string | null;
  completed?: boolean;
  canStart?: boolean;
  onStart?: () => void;
  startLabel?: string;
  liveLabel?: string;
  startedLabel?: string;
  elapsedLabel?: string;
  ariaLive?: 'off' | 'polite' | 'assertive';
}

function formatElapsed(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function MosconiLiveStatus({
  startedAt,
  completed = false,
  canStart = false,
  onStart,
  startLabel = 'Start',
  liveLabel = 'Live',
  startedLabel = 'Started',
  elapsedLabel = 'Elapsed',
  ariaLive = 'off',
}: MosconiLiveStatusProps) {
  const [now, setNow] = useState(() => Date.now());
  const isLive = Boolean(startedAt) && !completed;

  useEffect(() => {
    if (!isLive) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isLive, startedAt]);

  if (!startedAt && canStart && onStart) {
    return (
      <button
        type="button"
        onClick={onStart}
        className="inline-flex min-h-11 items-center gap-2 border border-emerald-300 bg-emerald-50 px-3 py-2 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800 transition hover:bg-emerald-100 focus-visible:outline-emerald-600 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
      >
        <Play size={14} fill="currentColor" />
        {startLabel}
      </button>
    );
  }

  if (!startedAt) return null;

  const startedDate = new Date(startedAt);
  const elapsed = formatElapsed(now - startedDate.getTime());

  return (
    <div
      className={`mosconi-live-status ${isLive ? 'mosconi-live-status--live' : 'mosconi-live-status--complete'}`}
      aria-live={ariaLive}
    >
      <span className="mosconi-live-status__state">
        <Radio size={13} aria-hidden="true" />
        <span>{isLive ? liveLabel : startedLabel}</span>
      </span>
      <span className="mosconi-live-status__time">
        <Clock3 size={13} aria-hidden="true" />
        <time dateTime={startedAt}>{startedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
        {isLive && <span title={elapsedLabel}>{elapsed}</span>}
      </span>
    </div>
  );
}
