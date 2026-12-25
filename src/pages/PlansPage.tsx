import { useEffect, useState } from 'react';
import { Check, Info, Sparkles } from 'lucide-react';
import { fetchMonetizationPlans, type MonetizationPlanDTO } from '../lib/ecosystemClient';
import type { PageRoute } from '../types';

export function PlansPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const [plans, setPlans] = useState<MonetizationPlanDTO[]>([]);

  useEffect(() => {
    fetchMonetizationPlans().then(setPlans).catch(() => undefined);
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-xl">
        <p className="text-xs font-bold uppercase tracking-widest text-[#FF9933]">Monetization Architecture</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white mt-1">
          Memberships, Promotions &amp; Institutional Licenses
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
          Configurable plans designed for future payment gateway activation—covering learner passes, featured listings, business promotion, sponsored competitions, and college licenses.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#000080]/10 dark:bg-[#FF9933]/15 px-3.5 py-2 text-xs font-semibold text-[#000080] dark:text-[#FF9933]">
          <Info className="w-4 h-4 shrink-0" />
          Online payment checkout is currently configurable by Administrators in the Admin Console.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {plans.map((p) => (
          <div key={p.id} className={`rounded-2xl navaras-flag-card border p-6 flex flex-col gap-4 ${p.code === 'PRO_INNOVATOR' ? 'border-[#FF9933] shadow-xl' : 'border-white/75 dark:border-slate-700/70'}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{p.category}</span>
                {p.code === 'PRO_INNOVATOR' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF9933]/20 text-[#9a4d00] dark:text-[#FF9933] text-[10px] font-bold">
                    <Sparkles className="w-3 h-3" /> Popular
                  </span>
                )}
              </div>
              <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white mt-1">{p.name}</h3>
              <p className="font-display text-3xl font-extrabold text-[#080B16] dark:text-white mt-2 tabular-nums">
                {p.priceInr === 0 ? 'Free' : `₹${p.priceInr.toLocaleString('en-IN')}`}
                {p.priceInr > 0 && <span className="text-xs font-medium text-slate-500"> /{p.billingCycle}</span>}
              </p>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{p.description}</p>
            <ul className="space-y-2 text-xs">
              {p.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#138808] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <button
              onClick={() => onNavigate(p.priceInr === 0 ? '/auth' : '/contact')}
              className="mt-auto btn-navaras btn-navaras-primary w-full py-2.5 text-xs"
            >
              {p.priceInr === 0 ? 'Get Started Free' : p.paymentEnabled ? 'Proceed to Checkout' : 'Request Activation'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
