import { useEffect, useState } from 'react';
import { Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { computeTaskWindowState, formatCountdownDuration, type TaskScheduleLike } from '../../lib/taskScheduling';

interface LiveCountdownProps {
  task: TaskScheduleLike;
  /** Offset in ms: serverNowMs - clientNowMs so countdown never trusts the device clock */
  serverOffsetMs?: number;
  compact?: boolean;
}

export function LiveCountdown({ task, serverOffsetMs = 0, compact = false }: LiveCountdownProps) {
  const [nowMs, setNowMs] = useState(() => Date.now() + serverOffsetMs);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now() + serverOffsetMs);
    }, 1000);
    return () => window.clearInterval(id);
  }, [serverOffsetMs]);

  const win = computeTaskWindowState(task, nowMs);

  if (win.state === 'draft') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
        <Clock className="w-3.5 h-3.5" /> Draft
      </span>
    );
  }
  if (win.state === 'paused') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
        <Clock className="w-3.5 h-3.5" /> Paused
      </span>
    );
  }
  if (win.state === 'scheduled') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-medium text-sky-300">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        {compact ? `In ${formatCountdownDuration(win.secondsUntilStart)}` : `Opens in ${formatCountdownDuration(win.secondsUntilStart)}`}
      </span>
    );
  }
  if (win.state === 'late_window') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-semibold text-[#FF9933]">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        {compact
          ? `Late · ${formatCountdownDuration(win.secondsUntilLateClose)}`
          : `Grace window closes in ${formatCountdownDuration(win.secondsUntilLateClose)}`}
      </span>
    );
  }
  if (win.state === 'expired') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-400">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Expired
      </span>
    );
  }

  const urgent = win.secondsUntilDeadline > 0 && win.secondsUntilDeadline <= 3600 * 3;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-medium ${
        urgent ? 'text-[#FF9933]' : 'text-[#10B981]'
      }`}
    >
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      {compact
        ? formatCountdownDuration(win.secondsUntilDeadline)
        : `Closes in ${formatCountdownDuration(win.secondsUntilDeadline)}`}
    </span>
  );
}
