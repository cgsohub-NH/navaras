import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  Save,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  downloadMyDataExport,
  fetchCollegeOptions,
  fetchMyPlatformOverview,
  fetchPlatformMeta,
  updateMyConsent,
  updateMyPlatformProfile,
  type CollegeOptionDTO,
  type PlatformProfileDTO,
} from '../../lib/platformClient';
import { useToast } from '../../contexts/ToastContext';
import { SEMESTER_OPTIONS } from '../../lib/taskScheduling';

export function ProfileConsentPanel() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [colleges, setColleges] = useState<CollegeOptionDTO[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [profile, setProfile] = useState<PlatformProfileDTO | null>(null);
  const [stats, setStats] = useState({
    projectsCount: 0,
    approvedProjectsCount: 0,
    teamsCount: 0,
    badgesCount: 0,
    certificatesCount: 0,
  });

  // Form fields
  const [displayName, setDisplayName] = useState('');
  const [collegeId, setCollegeId] = useState<string>('');
  const [collegeName, setCollegeName] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [branch, setBranch] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [semester, setSemester] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [skillsCsv, setSkillsCsv] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');

  // Consent fields
  const [consentPrivacyAccepted, setConsentPrivacyAccepted] = useState(false);
  const [consentPublicProfile, setConsentPublicProfile] = useState(true);
  const [consentMentorContact, setConsentMentorContact] = useState(true);
  const [consentAnalytics, setConsentAnalytics] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchMyPlatformOverview(),
      fetchCollegeOptions().catch(() => []),
      fetchPlatformMeta().catch(() => ({ states: [], categories: [] })),
    ])
      .then(([ov, cols, meta]) => {
        setColleges(cols);
        setStates(meta.states);
        setStats(ov.stats);
        if (ov.profile) {
          const p = ov.profile;
          setProfile(p);
          setDisplayName(p.displayName || '');
          setCollegeId(p.collegeId ? String(p.collegeId) : '');
          setCollegeName(p.collegeName || '');
          setState(p.state || '');
          setCity(p.city || '');
          setBranch(p.branch || '');
          setYearOfStudy(p.yearOfStudy || '');
          setSemester(p.semester || '');
          setRollNumber(p.rollNumber || '');
          setPhone(p.phone || '');
          setBio(p.bio || '');
          setSkillsCsv((p.skills || []).join(', '));
          setGithubUrl(p.githubUrl || '');
          setLinkedinUrl(p.linkedinUrl || '');
          setPortfolioUrl(p.portfolioUrl || '');
          setConsentPrivacyAccepted(Boolean(p.consentPrivacyAccepted));
          setConsentPublicProfile(Boolean(p.consentPublicProfile));
          setConsentMentorContact(Boolean(p.consentMentorContact));
          setConsentAnalytics(Boolean(p.consentAnalytics));
        }
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Unable to load platform profile.', 'error');
      })
      .finally(() => setLoading(false));
  }, [showToast]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await updateMyPlatformProfile({
        displayName,
        collegeId: collegeId ? Number(collegeId) : null,
        collegeName: collegeId ? colleges.find((c) => String(c.id) === collegeId)?.name || collegeName : collegeName,
        state,
        city,
        branch,
        yearOfStudy,
        semester,
        rollNumber,
        phone,
        bio,
        skills: skillsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        githubUrl,
        linkedinUrl,
        portfolioUrl,
      });
      setProfile(updated);
      showToast('Student profile saved to database.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveConsent = async () => {
    setSavingConsent(true);
    try {
      const updated = await updateMyConsent({
        consentPrivacyAccepted,
        consentPublicProfile,
        consentMentorContact,
        consentAnalytics,
      });
      setProfile(updated);
      showToast('Privacy and student consent preferences updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update consent.', 'error');
    } finally {
      setSavingConsent(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-[#080B16]/85 px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF9933]/50';

  if (loading) {
    return (
      <div className="rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
        Loading your verified student profile...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Projects', value: stats.projectsCount },
          { label: 'Approved', value: stats.approvedProjectsCount },
          { label: 'Active Teams', value: stats.teamsCount },
          { label: 'Digital Badges', value: stats.badgesCount },
          { label: 'Certificates', value: stats.certificatesCount },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-4"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#080B16] dark:text-white tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Consent Banner */}
      {!profile?.consentPrivacyAccepted && (
        <div className="rounded-2xl border border-[#FF9933]/50 bg-[#FF9933]/12 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#c26300] dark:text-[#FF9933] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#080B16] dark:text-white">
                Action Required: Confirm Student Data Privacy Consent
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                Accept the NAVARAS privacy consent below to participate in national rankings, mentor outreach, and verified certificate issuance.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 dark:border-slate-700/70 pb-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-[#000080] dark:text-[#FF9933]" />
            <div>
              <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">
                National Innovation Profile
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Synced securely to PostgreSQL · Role: <strong className="text-[#000080] dark:text-[#FF9933]">{profile?.roleLabel}</strong>
                {profile?.verified && (
                  <span className="ml-2 inline-flex items-center gap-1 text-[#138808] dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => downloadMyDataExport().catch((err) => showToast(err.message, 'error'))}
            className="btn-navaras btn-navaras-outline px-3.5 py-2 text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export My Data
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
            <input className={inputCls} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Partner College Chapter</label>
            <select
              className={inputCls}
              value={collegeId}
              onChange={(e) => {
                const v = e.target.value;
                setCollegeId(v);
                const found = colleges.find((c) => String(c.id) === v);
                if (found) {
                  setCollegeName(found.name);
                  if (found.state && !state) setState(found.state);
                  if (found.city && !city) setCity(found.city);
                }
              }}
            >
              <option value="">Independent / Other College</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.city ? `(${c.city})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">College Name (if unlisted)</label>
            <input
              className={inputCls}
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              placeholder="e.g. IIT Bombay, VIT Vellore"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">State / UT</label>
            <select className={inputCls} value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Select state</option>
              {states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">City</label>
            <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Pune" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch / Discipline</label>
            <input className={inputCls} value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="Computer Science" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Academic Year</label>
            <input className={inputCls} value={yearOfStudy} onChange={(e) => setYearOfStudy(e.target.value)} placeholder="3rd Year" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Semester</label>
            <select className={inputCls} value={semester} onChange={(e) => setSemester(e.target.value)}>
              <option value="">Select semester</option>
              {SEMESTER_OPTIONS.map((sem) => (
                <option key={sem} value={sem}>{sem}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Roll / Enrollment No.</label>
            <input className={inputCls} value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="23CS1045" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Mobile (Private, consent-gated)</label>
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Skills (comma separated)</label>
            <input
              className={inputCls}
              value={skillsCsv}
              onChange={(e) => setSkillsCsv(e.target.value)}
              placeholder="React, Python, IoT, UI/UX, Machine Learning"
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Short Bio</label>
            <textarea
              className={inputCls}
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell mentors and teammates what you love building..."
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">GitHub URL</label>
            <input className={inputCls} value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="https://github.com/..." />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">LinkedIn URL</label>
            <input className={inputCls} value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/in/..." />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Portfolio URL</label>
            <input className={inputCls} value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="btn-navaras btn-navaras-primary px-5 py-2.5 text-sm disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save National Profile'}
          </button>
        </div>
      </form>

      {/* Data Privacy & Student Consent */}
      <div className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-200/70 dark:border-slate-700/70 pb-3">
          <ShieldCheck className="w-5 h-5 text-[#138808] dark:text-emerald-400" />
          <div>
            <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">
              Data Privacy &amp; Student Consent Controls
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Consent version {profile?.consentVersion || '1.0'}
              {profile?.consentAcceptedAt
                ? ` · Accepted on ${new Date(profile.consentAcceptedAt).toLocaleDateString('en-IN')}`
                : ' · Not yet accepted'}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {[
            {
              checked: consentPrivacyAccepted,
              set: setConsentPrivacyAccepted,
              title: 'Privacy Policy & Terms Consent (Required)',
              desc: 'I consent to NAVARAS securely processing my academic profile for platform participation, verification, and certificate issuance.',
            },
            {
              checked: consentPublicProfile,
              set: setConsentPublicProfile,
              title: 'Public Innovator Profile Visibility',
              desc: 'Allow my name, college, skills, badges, and approved projects to appear on public showcases and leaderboards.',
            },
            {
              checked: consentMentorContact,
              set: setConsentMentorContact,
              title: 'Mentor & College Coordinator Contact',
              desc: 'Allow verified mentors and my assigned College Administrator to view contact details for project guidance.',
            },
            {
              checked: consentAnalytics,
              set: setConsentAnalytics,
              title: 'Aggregated Innovation Analytics',
              desc: 'Include my non-identifiable participation counts in national campus innovation reports.',
            },
          ].map((item) => (
            <label
              key={item.title}
              className="flex items-start gap-3 rounded-xl border border-slate-200/75 dark:border-slate-700/75 bg-white/60 dark:bg-[#080B16]/50 p-3.5 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.set(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-[#138808]"
              />
              <div>
                <p className="text-sm font-semibold text-[#080B16] dark:text-white">{item.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{item.desc}</p>
              </div>
            </label>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={savingConsent}
            onClick={handleSaveConsent}
            className="btn-navaras btn-navaras-green px-5 py-2.5 text-sm disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            {savingConsent ? 'Saving Consent...' : 'Save Privacy Consent'}
          </button>
        </div>
      </div>
    </div>
  );
}
