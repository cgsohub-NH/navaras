import { useCallback, useEffect, useState } from 'react';
import { Award, Save, Sparkles } from 'lucide-react';
import {
  fetchXpConfig,
  saveLevelThresholds,
  updateXpRule,
  type LevelThresholdDTO,
  type XpRuleDTO,
} from '../../lib/ecosystemMasterClient';
import { useToast } from '../../contexts/ToastContext';

export function AdminXpRulesPanel() {
  const { showToast } = useToast();
  const [rules, setRules] = useState<XpRuleDTO[]>([]);
  const [levels, setLevels] = useState<LevelThresholdDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchXpConfig();
      setRules(res.rules);
      setLevels(res.levels);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load XP configuration.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveRule = async (rule: XpRuleDTO) => {
    try {
      await updateXpRule(rule.ruleKey, {
        xpValue: rule.xpValue,
        dailyLimit: rule.dailyLimit,
        requiresApproval: rule.requiresApproval,
        isEnabled: rule.isEnabled,
      });
      showToast(`Saved rule "${rule.label}".`, 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save rule.', 'error');
    }
  };

  const handleSaveLevels = async () => {
    try {
      const res = await saveLevelThresholds(levels);
      setLevels(res.levels);
      showToast('Level thresholds updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save levels.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-10 text-center text-sm text-slate-400">
        Loading XP rules and levels...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> Gamification Controls
        </p>
        <h1 className="text-2xl font-bold text-white">XP Rules &amp; Level Thresholds</h1>
        <p className="text-xs text-slate-400 mt-1">
          Configure verified XP award values, approval gates, and level progression. XP is strictly an experience metric — never converted to cash.
        </p>
      </div>

      {/* XP Rules */}
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
        <div className="px-5 py-3">
          <h2 className="text-sm font-bold text-white">XP Activity Rules ({rules.length})</h2>
        </div>
        {rules.map((r, idx) => (
          <div key={r.ruleKey} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="min-w-[200px] flex-1">
              <p className="font-semibold text-white">{r.label}</p>
              <p className="text-[11px] text-slate-400">{r.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-slate-300">
                XP
                <input
                  type="number"
                  min={0}
                  value={r.xpValue}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx] = { ...r, xpValue: Number(e.target.value) };
                    setRules(next);
                  }}
                  className="w-20 rounded-lg border border-slate-700 bg-[#080B16] px-2 py-1 text-white"
                />
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={r.requiresApproval}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx] = { ...r, requiresApproval: e.target.checked };
                    setRules(next);
                  }}
                  className="accent-cyan-400"
                />
                Approval Req.
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={r.isEnabled}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx] = { ...r, isEnabled: e.target.checked };
                    setRules(next);
                  }}
                  className="accent-emerald-400"
                />
                Enabled
              </label>
              <button
                onClick={() => handleSaveRule(r)}
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 font-bold text-[#05101A]"
              >
                <Save className="w-3 h-3" /> Save
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Levels */}
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#FF9933]" /> Platform Levels ({levels.length})
          </h2>
          <button
            onClick={handleSaveLevels}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF9933] px-4 py-2 text-xs font-bold text-[#080B16]"
          >
            <Save className="w-3.5 h-3.5" /> Save All Levels
          </button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {levels.map((lv, idx) => (
            <div key={lv.levelNumber} className="rounded-xl border border-slate-800 bg-[#080B16] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold" style={{ color: lv.accentColor }}>
                  LEVEL {lv.levelNumber}
                </span>
                <input
                  type="color"
                  value={lv.accentColor}
                  onChange={(e) => {
                    const next = [...levels];
                    next[idx] = { ...lv, accentColor: e.target.value };
                    setLevels(next);
                  }}
                  className="h-5 w-7 rounded bg-transparent border-0"
                />
              </div>
              <input
                value={lv.levelName}
                onChange={(e) => {
                  const next = [...levels];
                  next[idx] = { ...lv, levelName: e.target.value };
                  setLevels(next);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#0C1224] px-2.5 py-1.5 text-white font-semibold"
              />
              <label className="flex items-center justify-between text-slate-400">
                Min XP
                <input
                  type="number"
                  min={0}
                  value={lv.minXp}
                  onChange={(e) => {
                    const next = [...levels];
                    next[idx] = { ...lv, minXp: Number(e.target.value) };
                    setLevels(next);
                  }}
                  className="w-24 rounded-lg border border-slate-700 bg-[#0C1224] px-2 py-1 text-white"
                />
              </label>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
