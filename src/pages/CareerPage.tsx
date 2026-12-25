import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  ExternalLink,
  FileCheck2,
  Plus,
  Printer,
  Save,
  X,
} from 'lucide-react';
import {
  createCareerGig,
  fetchCareerHub,
  fetchMyResume,
  saveMyResume,
  type CareerGigDTO,
  type ResumeDTO,
} from '../lib/ecosystemClient';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { PageRoute } from '../types';

export function CareerPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'jobs' | 'freelance' | 'resume'>('jobs');
  const [gigs, setGigs] = useState<CareerGigDTO[]>([]);
  const [jobs, setJobs] = useState<{ id: number; title: string; opportunityType: string; location: string; compensation: string; applicationUrl: string; deadline: string; description: string }[]>([]);
  const [postOpen, setPostOpen] = useState(false);

  const [gigTitle, setGigTitle] = useState('');
  const [gigClient, setGigClient] = useState('');
  const [gigType, setGigType] = useState<'freelance' | 'interview_guide' | 'guidance'>('freelance');
  const [gigBudget, setGigBudget] = useState('');
  const [gigSkills, setGigSkills] = useState('');
  const [gigDesc, setGigDesc] = useState('');
  const [gigUrl, setGigUrl] = useState('');

  // Resume Builder state
  const [resume, setResume] = useState<ResumeDTO>({
    fullName: '',
    headline: '',
    summary: '',
    email: '',
    phone: '',
    location: '',
    skills: [],
    education: [{ school: '', degree: '', year: '' }],
    experience: [{ role: '', company: '', period: '', highlights: '' }],
    projects: [{ name: '', link: '', summary: '' }],
  });
  const [skillsText, setSkillsText] = useState('');
  const [savingResume, setSavingResume] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchCareerHub('all');
      setGigs(data.gigs);
      setJobs(data.jobs);
      if (user) {
        const saved = await fetchMyResume().catch(() => null);
        if (saved) {
          setResume({
            fullName: saved.fullName || profile?.displayName || '',
            headline: saved.headline || '',
            summary: saved.summary || '',
            email: saved.email || user.email || '',
            phone: saved.phone || '',
            location: saved.location || '',
            skills: saved.skills || [],
            education: saved.education?.length ? saved.education : [{ school: '', degree: '', year: '' }],
            experience: saved.experience?.length ? saved.experience : [{ role: '', company: '', period: '', highlights: '' }],
            projects: saved.projects?.length ? saved.projects : [{ name: '', link: '', summary: '' }],
          });
          setSkillsText((saved.skills || []).join(', '));
        } else {
          setResume((r) => ({ ...r, fullName: profile?.displayName || '', email: user.email || '' }));
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load career hub.', 'error');
    }
  }, [user, profile?.displayName, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePostGig = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createCareerGig({
        title: gigTitle,
        companyOrClient: gigClient,
        gigType,
        budgetLabel: gigBudget,
        skills: gigSkills.split(',').map((s) => s.trim()).filter(Boolean),
        description: gigDesc,
        applyUrl: gigUrl,
      });
      showToast('Career opportunity posted!', 'success');
      setPostOpen(false);
      setGigTitle('');
      setGigDesc('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post.', 'error');
    }
  };

  const handleSaveResume = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('/auth');
      return;
    }
    setSavingResume(true);
    try {
      await saveMyResume({
        ...resume,
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      showToast('Resume saved securely to your account!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save resume.', 'error');
    } finally {
      setSavingResume(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#080B16] px-3.5 py-2 text-xs text-[#080B16] dark:text-white';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#000080] dark:text-[#FF9933]">Pillar 02 · Career &amp; Jobs</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#080B16] dark:text-white mt-1">
            Jobs, Internships, Freelancing &amp; Resume Builder
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Explore verified partner roles, pick up paid freelance projects, master technical interviews, and build a print-ready resume saved in the cloud.
          </p>
        </div>
        <button
          onClick={() => {
            if (!user) {
              showToast('Sign in to post gigs or career guides.', 'info');
              onNavigate('/auth');
              return;
            }
            setPostOpen(true);
          }}
          className="btn-navaras btn-navaras-primary px-5 py-3 text-sm"
        >
          <Plus className="w-4 h-4" />
          Post Gig / Guide
        </button>
      </div>

      <div className="inline-flex flex-wrap rounded-xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-1 gap-1">
        {[
          { id: 'jobs', label: `Jobs & Internships (${jobs.length})` },
          { id: 'freelance', label: `Freelancing & Prep (${gigs.length})` },
          { id: 'resume', label: 'Resume Builder' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${
              tab === t.id ? 'bg-[#080B16] text-white dark:bg-[#FF9933] dark:text-[#080B16]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {postOpen && (
        <form onSubmit={handlePostGig} className="rounded-2xl navaras-flag-card border border-[#FF9933]/50 p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Post Freelance Gig or Career Guide</h3>
            <button type="button" onClick={() => setPostOpen(false)}><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input className={inputCls} value={gigTitle} onChange={(e) => setGigTitle(e.target.value)} required placeholder="Listing Title" />
            <input className={inputCls} value={gigClient} onChange={(e) => setGigClient(e.target.value)} placeholder="Company / Client" />
            <select className={inputCls} value={gigType} onChange={(e) => setGigType(e.target.value as typeof gigType)}>
              <option value="freelance">Freelance Project</option>
              <option value="interview_guide">Interview Preparation</option>
              <option value="guidance">Career Guidance</option>
            </select>
            <input className={inputCls} value={gigBudget} onChange={(e) => setGigBudget(e.target.value)} placeholder="Budget / Compensation" />
            <input className={inputCls} value={gigSkills} onChange={(e) => setGigSkills(e.target.value)} placeholder="Skills (comma separated)" />
            <input className={inputCls} value={gigUrl} onChange={(e) => setGigUrl(e.target.value)} placeholder="Apply / Resource URL (https://)" />
            <textarea rows={2} className={`${inputCls} md:col-span-3`} value={gigDesc} onChange={(e) => setGigDesc(e.target.value)} required placeholder="Full scope and expectations..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPostOpen(false)} className="btn-navaras btn-navaras-outline px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="btn-navaras btn-navaras-primary px-5 py-2 text-xs">Publish Listing</button>
          </div>
        </form>
      )}

      {tab === 'jobs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl navaras-flag-card p-10 text-center text-sm text-slate-600 dark:text-slate-300 space-y-3">
              <Briefcase className="w-8 h-8 mx-auto text-slate-400" />
              <p>Partner jobs and internships published in the Business Hub appear here automatically.</p>
              <button onClick={() => onNavigate('/business')} className="btn-navaras btn-navaras-primary px-4 py-2 text-xs">Explore Business Hub</button>
            </div>
          ) : (
            jobs.map((j) => (
              <div key={j.id} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 space-y-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#138808] dark:bg-emerald-500/20 dark:text-emerald-300 text-[10px] font-bold uppercase">
                  {j.opportunityType}
                </span>
                <h3 className="font-display text-lg font-bold text-[#080B16] dark:text-white">{j.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{j.description}</p>
                <p className="text-xs text-slate-500">{j.location} · {j.compensation || 'Competitive'} {j.deadline ? `· Due ${j.deadline}` : ''}</p>
                {j.applicationUrl && (
                  <a href={j.applicationUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-[#000080] dark:text-[#FF9933] hover:underline">
                    Apply Now <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'freelance' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {gigs.map((g) => (
            <div key={g.id} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-5 flex flex-col gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">{g.gigType.replace('_', ' ')}</span>
                <h3 className="font-display text-base font-bold text-[#080B16] dark:text-white mt-0.5">{g.title}</h3>
                <p className="text-xs text-slate-500">{g.companyOrClient} · {g.budgetLabel || 'Open'}</p>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{g.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.skills.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded-md bg-slate-100/90 dark:bg-white/10 text-[10px] font-semibold">{s}</span>
                ))}
              </div>
              {g.applyUrl && (
                <a href={g.applyUrl} target="_blank" rel="noreferrer" className="mt-auto inline-flex items-center gap-1 text-xs font-bold text-[#000080] dark:text-[#FF9933] hover:underline">
                  Open Resource / Apply <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveResume} className="rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#138808]" /> Resume Editor
              </h3>
              <button type="button" onClick={() => window.print()} className="btn-navaras btn-navaras-outline px-3 py-1.5 text-xs">
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input className={inputCls} value={resume.fullName} onChange={(e) => setResume({ ...resume, fullName: e.target.value })} placeholder="Full Name" />
              <input className={inputCls} value={resume.headline} onChange={(e) => setResume({ ...resume, headline: e.target.value })} placeholder="Headline (e.g. Full-Stack Developer)" />
              <input className={inputCls} value={resume.email} onChange={(e) => setResume({ ...resume, email: e.target.value })} placeholder="Email" />
              <input className={inputCls} value={resume.phone} onChange={(e) => setResume({ ...resume, phone: e.target.value })} placeholder="Phone" />
              <input className={`${inputCls} sm:col-span-2`} value={resume.location} onChange={(e) => setResume({ ...resume, location: e.target.value })} placeholder="City, State" />
              <textarea rows={2} className={`${inputCls} sm:col-span-2`} value={resume.summary} onChange={(e) => setResume({ ...resume, summary: e.target.value })} placeholder="Professional summary..." />
              <input className={`${inputCls} sm:col-span-2`} value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Skills (comma separated)" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Education</p>
              {resume.education.map((ed, i) => (
                <div key={i} className="grid grid-cols-3 gap-2">
                  <input className={inputCls} placeholder="Institution" value={ed.school} onChange={(e) => {
                    const next = [...resume.education];
                    next[i] = { ...ed, school: e.target.value };
                    setResume({ ...resume, education: next });
                  }} />
                  <input className={inputCls} placeholder="Degree" value={ed.degree} onChange={(e) => {
                    const next = [...resume.education];
                    next[i] = { ...ed, degree: e.target.value };
                    setResume({ ...resume, education: next });
                  }} />
                  <input className={inputCls} placeholder="Year" value={ed.year} onChange={(e) => {
                    const next = [...resume.education];
                    next[i] = { ...ed, year: e.target.value };
                    setResume({ ...resume, education: next });
                  }} />
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Experience</p>
              {resume.experience.map((ex, i) => (
                <div key={i} className="grid grid-cols-3 gap-2">
                  <input className={inputCls} placeholder="Role" value={ex.role} onChange={(e) => {
                    const next = [...resume.experience];
                    next[i] = { ...ex, role: e.target.value };
                    setResume({ ...resume, experience: next });
                  }} />
                  <input className={inputCls} placeholder="Organization" value={ex.company} onChange={(e) => {
                    const next = [...resume.experience];
                    next[i] = { ...ex, company: e.target.value };
                    setResume({ ...resume, experience: next });
                  }} />
                  <input className={inputCls} placeholder="Period" value={ex.period} onChange={(e) => {
                    const next = [...resume.experience];
                    next[i] = { ...ex, period: e.target.value };
                    setResume({ ...resume, experience: next });
                  }} />
                </div>
              ))}
            </div>

            <button type="submit" disabled={savingResume} className="btn-navaras btn-navaras-green px-5 py-2.5 text-xs">
              <Save className="w-3.5 h-3.5" /> {savingResume ? 'Saving...' : 'Save Resume to Cloud'}
            </button>
          </form>

          {/* Live Print-Ready Preview */}
          <div className="rounded-2xl bg-white text-[#080B16] border border-slate-200 p-8 shadow-xl space-y-5">
            <div className="border-b-2 border-[#000080] pb-3">
              <h2 className="font-display text-2xl font-extrabold">{resume.fullName || 'Your Name'}</h2>
              <p className="text-sm font-semibold text-[#FF8C1A]">{resume.headline || 'Professional Headline'}</p>
              <p className="text-xs text-slate-600 mt-1">
                {[resume.email, resume.phone, resume.location].filter(Boolean).join(' · ') || 'email@example.com · City, India'}
              </p>
            </div>
            {resume.summary && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#000080] mb-1">Summary</h4>
                <p className="text-xs leading-relaxed text-slate-700">{resume.summary}</p>
              </div>
            )}
            {skillsText && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#000080] mb-1.5">Skills</h4>
                <div className="flex flex-wrap gap-1.5">
                  {skillsText.split(',').map((s) => s.trim()).filter(Boolean).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-semibold text-slate-800">{s}</span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#000080] mb-1.5">Education</h4>
              {resume.education.filter((e) => e.school || e.degree).map((e, i) => (
                <div key={i} className="flex justify-between text-xs mb-1">
                  <span><strong>{e.degree}</strong> {e.school ? `— ${e.school}` : ''}</span>
                  <span className="text-slate-500">{e.year}</span>
                </div>
              ))}
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#000080] mb-1.5">Experience</h4>
              {resume.experience.filter((e) => e.role || e.company).map((e, i) => (
                <div key={i} className="flex justify-between text-xs mb-1">
                  <span><strong>{e.role}</strong> {e.company ? `— ${e.company}` : ''}</span>
                  <span className="text-slate-500">{e.period}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
