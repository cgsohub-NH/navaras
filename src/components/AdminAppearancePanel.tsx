import { useEffect, useState, type FormEvent } from 'react';
import { Palette, RotateCcw, Save, Sparkles, Type } from 'lucide-react';
import { DEFAULT_APPEARANCE, type AppearanceConfigDTO } from '../db/permissions';
import { updateAppearanceConfig } from '../lib/apiClient';
import { useAppearance } from '../contexts/AppearanceContext';
import { useToast } from '../contexts/ToastContext';
import { AnimatedIndianFlag } from './AnimatedIndianFlag';
import { TricolorWaveBg } from './TricolorWaveBg';

const FONT_OPTIONS = [
  'Space Grotesk',
  'Sora',
  'Manrope',
  'Inter',
  'Plus Jakarta Sans',
  'DM Sans',
];

const HERO_PRESETS: { value: AppearanceConfigDTO['heroBackground']; label: string; desc: string }[] = [
  { value: 'tricolor-wave', label: 'Tricolor Wave', desc: 'Flowing saffron, white & green ambience' },
  { value: 'aurora-navy', label: 'Aurora Navy', desc: 'Deep navy glow with purple & cyan highlights' },
  { value: 'midnight-grid', label: 'Midnight Grid', desc: 'Architectural dark canvas with crisp lines' },
];

export function AdminAppearancePanel() {
  const { appearance, applyAppearanceToDom, refreshAppearance, hasPermission } = useAppearance();
  const { showToast } = useToast();
  const canEdit = hasPermission('manage_appearance');

  const [draft, setDraft] = useState<AppearanceConfigDTO>(appearance);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(appearance);
  }, [appearance]);

  // Apply temporary live preview inside DOM whenever admin edits values
  const updateField = <K extends keyof AppearanceConfigDTO>(key: K, value: AppearanceConfigDTO[K]) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      applyAppearanceToDom(next);
      return next;
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      await updateAppearanceConfig(draft);
      await refreshAppearance();
      showToast('Appearance & branding settings saved to PostgreSQL.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save appearance settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraft(DEFAULT_APPEARANCE);
    applyAppearanceToDom(DEFAULT_APPEARANCE);
    showToast('Loaded default NAVARAS tricolor branding. Click Save to persist.', 'info');
  };

  const inputCls =
    'w-full rounded-lg border border-slate-700/80 bg-[#080B16] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#FF9933] focus:outline-none disabled:opacity-60';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white tracking-tight flex items-center gap-2">
            <Palette className="w-5 h-5 text-[#FF9933]" />
            Appearance &amp; Branding Settings
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Live-preview and persist colors, typography, tagline, logo, and Indian tricolor animation settings globally.
          </p>
        </div>
        {!canEdit && (
          <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
            Read-only — requires Appearance &amp; Branding permission
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Form Controls */}
        <form onSubmit={handleSave} className="xl:col-span-7 space-y-5 rounded-2xl border border-slate-800 bg-[#0C1224] p-6">
          {/* Colors */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Brand Color System</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {(
                [
                  { key: 'primaryColor', label: 'Primary Color' },
                  { key: 'secondaryColor', label: 'Secondary Color' },
                  { key: 'accentColor', label: 'Accent Color' },
                  { key: 'backgroundColor', label: 'Canvas Dark BG' },
                ] as const
              ).map(({ key, label }) => (
                <div key={key} className="rounded-xl border border-slate-800 bg-[#080B16] p-3 space-y-2">
                  <label className="block text-[11px] font-medium text-slate-400">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={!canEdit}
                      value={draft[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      className="h-7 w-7 rounded border border-slate-700 bg-transparent cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={draft[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      className="w-full min-w-0 bg-transparent text-xs font-mono text-white focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Typography */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5" /> Typography
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Heading Font</label>
                <select
                  disabled={!canEdit}
                  value={draft.headingFont}
                  onChange={(e) => updateField('headingFont', e.target.value)}
                  className={inputCls}
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Body Font</label>
                <select
                  disabled={!canEdit}
                  value={draft.bodyFont}
                  onChange={(e) => updateField('bodyFont', e.target.value)}
                  className={inputCls}
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Identity & Assets */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Identity &amp; Assets</h3>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Global Brand Slogan / Tagline</label>
              <input
                disabled={!canEdit}
                maxLength={180}
                value={draft.tagline}
                onChange={(e) => updateField('tagline', e.target.value)}
                placeholder="NAVARAS – ONE CAMPUS. MANY MINDS. ONE INNOVATIVE INDIA."
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Logo URL (optional)</label>
                <input
                  disabled={!canEdit}
                  value={draft.logoUrl}
                  onChange={(e) => updateField('logoUrl', e.target.value)}
                  placeholder="https://... or leave blank for monogram"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Favicon URL</label>
                <input
                  disabled={!canEdit}
                  value={draft.faviconUrl}
                  onChange={(e) => updateField('faviconUrl', e.target.value)}
                  placeholder="/favicon.svg"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Hero & Animation Controls */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#138808]" /> Hero &amp; Indian Tricolor Motion
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {HERO_PRESETS.map((preset) => {
                const active = draft.heroBackground === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => updateField('heroBackground', preset.value)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#FF9933] bg-[#FF9933]/10'
                        : 'border-slate-800 bg-[#080B16] hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold text-white">{preset.label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{preset.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <label className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#080B16] px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={draft.showTricolorAnimation}
                  onChange={(e) => updateField('showTricolorAnimation', e.target.checked)}
                  className="h-4 w-4 accent-[#FF9933]"
                />
                <span className="text-xs font-medium text-slate-200">Tricolor Animation</span>
              </label>

              <div>
                <select
                  disabled={!canEdit}
                  aria-label="Animation intensity"
                  value={draft.animationIntensity}
                  onChange={(e) =>
                    updateField('animationIntensity', e.target.value as AppearanceConfigDTO['animationIntensity'])
                  }
                  className={inputCls}
                >
                  <option value="subtle">Subtle Motion</option>
                  <option value="balanced">Balanced Motion</option>
                  <option value="vivid">Vivid Motion</option>
                </select>
              </div>

              <div>
                <select
                  disabled={!canEdit}
                  aria-label="Default theme"
                  value={draft.defaultTheme}
                  onChange={(e) =>
                    updateField('defaultTheme', e.target.value as AppearanceConfigDTO['defaultTheme'])
                  }
                  className={inputCls}
                >
                  <option value="dark">Default: Dark Theme</option>
                  <option value="light">Default: Light Theme</option>
                </select>
              </div>
            </div>
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-800">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-[#080B16] transition-opacity disabled:opacity-60"
                style={{ backgroundColor: draft.primaryColor }}
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving Settings...' : 'Save Appearance Settings'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800/70"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Defaults
              </button>
            </div>
          )}
        </form>

        {/* Live Preview */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-4 sticky top-20">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Live Brand Preview</h3>
              <span className="font-mono text-[11px] text-slate-500">
                {draft.headingFont} / {draft.bodyFont}
              </span>
            </div>

            <div
              className="relative overflow-hidden rounded-xl border border-slate-800 p-6 min-h-[300px] flex flex-col justify-between"
              style={{ backgroundColor: draft.backgroundColor }}
            >
              <TricolorWaveBg
                visible={draft.heroBackground === 'tricolor-wave' && draft.showTricolorAnimation}
                intensity={draft.animationIntensity}
                showParticles={false}
              />
              {draft.heroBackground === 'aurora-navy' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-30"
                  style={{
                    background: `radial-gradient(ellipse at 20% 20%, ${draft.secondaryColor}, transparent 60%), radial-gradient(ellipse at 80% 80%, ${draft.accentColor}, transparent 60%)`,
                  }}
                />
              )}

              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {draft.logoUrl ? (
                    <img src={draft.logoUrl} alt="Logo preview" className="h-7 w-7 rounded-md object-cover" />
                  ) : (
                    <div
                      className="h-7 w-7 rounded-md flex items-center justify-center font-bold text-xs text-white"
                      style={{
                        background: `linear-gradient(135deg, ${draft.primaryColor}, ${draft.secondaryColor})`,
                      }}
                    >
                      N
                    </div>
                  )}
                  <span
                    className="font-bold tracking-tight text-sm text-white"
                    style={{ fontFamily: `"${draft.headingFont}", sans-serif` }}
                  >
                    NAVARAS
                  </span>
                </div>
                <span className="text-[11px] font-medium" style={{ color: draft.accentColor }}>
                  {draft.defaultTheme === 'dark' ? 'Dark Default' : 'Light Default'}
                </span>
              </div>

              <div className="relative z-10 my-5 flex flex-col items-center">
                <AnimatedIndianFlag
                  width={180}
                  intensity={draft.animationIntensity}
                  animate={draft.showTricolorAnimation}
                />
              </div>

              <div className="relative z-10 space-y-3">
                <p
                  className="text-lg font-bold leading-tight text-white"
                  style={{ fontFamily: `"${draft.headingFont}", sans-serif` }}
                >
                  Where Ideas Connect, Innovation Begins.
                </p>
                <p
                  className="text-xs text-slate-300 leading-relaxed"
                  style={{ fontFamily: `"${draft.bodyFont}", sans-serif` }}
                >
                  {draft.tagline}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#080B16]"
                    style={{ backgroundColor: draft.primaryColor }}
                  >
                    Primary CTA
                  </span>
                  <span
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: draft.secondaryColor }}
                  >
                    Secondary
                  </span>
                  <span
                    className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                    style={{ borderColor: draft.accentColor, color: draft.accentColor }}
                  >
                    Accent
                  </span>
                </div>
              </div>
            </div>

            <div className="h-1 w-full rounded-full overflow-hidden flex">
              <div className="flex-1 bg-[#FF9933]" />
              <div className="flex-1 bg-white" />
              <div className="flex-1 bg-[#138808]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
