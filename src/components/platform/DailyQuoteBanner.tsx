import { useMemo, useState } from 'react';
import { Quote, RefreshCw } from 'lucide-react';

const DAILY_QUOTES: { text: string; author: string }[] = [
  { text: 'Build something real today, even if it is small. Consistency compounds faster than talent.', author: 'NAVARAS Builder Note' },
  { text: 'The best way to predict the future is to invent it.', author: 'Alan Kay' },
  { text: 'Curiosity turns coursework into prototypes; collaboration turns prototypes into impact.', author: 'NAVARAS Campus Creed' },
  { text: 'Do not wait for permission to solve a problem right in front of you.', author: 'NAVARAS Daily Focus' },
  { text: 'Dream, dream, dream. Dreams transform into thoughts and thoughts result in action.', author: 'Dr. A. P. J. Abdul Kalam' },
  { text: 'Every expert engineer started with a messy first draft and the courage to ship it.', author: 'NAVARAS Daily Focus' },
  { text: 'Small daily improvements over time create remarkable breakthroughs.', author: 'NAVARAS Growth Principle' },
  { text: 'Innovation is seeing what everybody has seen and thinking what nobody has thought.', author: 'Albert Szent-Györgyi' },
  { text: 'Learn deeply, build openly, compete fairly, and lift your teammates as you climb.', author: 'NAVARAS Community' },
  { text: 'Your ideas matter most when they leave the notebook and reach real users.', author: 'NAVARAS Innovation Lab' },
];

function getIstDayIndex(): number {
  const istStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const parts = istStr.split('-').map(Number);
  const seed = (parts[0] || 2026) * 372 + (parts[1] || 1) * 31 + (parts[2] || 1);
  return Math.abs(seed) % DAILY_QUOTES.length;
}

export function DailyQuoteBanner() {
  const baseIdx = useMemo(() => getIstDayIndex(), []);
  const [offset, setOffset] = useState(0);
  const current = DAILY_QUOTES[(baseIdx + offset) % DAILY_QUOTES.length];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-r from-[#091229] via-[#0D1630] to-[#0A1728] p-5 sm:p-6 shadow-lg">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-cyan-400/12 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-[#FF9933]/12 blur-2xl"
      />
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#FF9933]/15 border border-[#FF9933]/35 flex items-center justify-center shrink-0">
            <Quote className="w-5 h-5 text-[#FF9933]" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-cyan-300 mb-1">
              Daily Motivation
            </p>
            <p className="text-sm sm:text-base font-medium text-white leading-relaxed">
              “{current.text}”
            </p>
            <p className="text-xs text-slate-400 mt-1">— {current.author}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOffset((o) => o + 1)}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:border-cyan-400/60 hover:text-cyan-200 px-3.5 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 self-start sm:self-center transition-colors"
          aria-label="Show another motivational quote"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Next Quote
        </button>
      </div>
    </div>
  );
}
