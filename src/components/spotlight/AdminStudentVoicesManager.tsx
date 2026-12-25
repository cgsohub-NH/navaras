import { useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Maximize2,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteStudentStory,
  saveStudentStory,
} from '../../lib/navarasService';
import { compressImageDataUrl } from '../../lib/imageUtils';
import type { StudentStory, StudentStoryCategory, UserProfile } from '../../types';
import { StudentSpotlightCard } from './StudentSpotlightCard';
import { StudentSpotlightModal } from './StudentSpotlightModal';
import { getStoryCategoryLabel } from './spotlightUtils';

interface AdminStudentVoicesManagerProps {
  stories: StudentStory[];
  students: UserProfile[];
  adminUid: string;
  adminName: string;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onReload: () => void;
  onRefreshParent: () => void;
}

const CATEGORY_OPTIONS: { value: StudentStoryCategory; label: string }[] = [
  { value: 'featured', label: 'Featured Spotlight' },
  { value: 'stories', label: 'Student Stories' },
  { value: 'innovators', label: 'Top Innovators' },
  { value: 'builders', label: 'Active Builders' },
  { value: 'achievements', label: 'Achievements' },
];

export function AdminStudentVoicesManager({
  stories,
  students,
  adminUid,
  adminName,
  onNotify,
  onReload,
  onRefreshParent,
}: AdminStudentVoicesManagerProps) {
  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3 py-2 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/50';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1';

  const [editId, setEditId] = useState<string | null>(null);
  const [linkedUserUid, setLinkedUserUid] = useState('');
  const [studentName, setStudentName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [branch, setBranch] = useState('');
  const [academicYear, setAcademicYear] = useState('3rd Year');
  const [designation, setDesignation] = useState('');
  const [category, setCategory] = useState<StudentStoryCategory>('stories');
  const [memberStatus, setMemberStatus] = useState('Verified NAVARAS Member');
  const [achievement, setAchievement] = useState('');
  const [storyText, setStoryText] = useState('');
  const [about, setAbout] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [projectsText, setProjectsText] = useState('');
  const [awardsText, setAwardsText] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState('');
  const [published, setPublished] = useState(true);
  const [verified, setVerified] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [displayOrder, setDisplayOrder] = useState(1);
  const [saving, setSaving] = useState(false);
  const [previewStory, setPreviewStory] = useState<StudentStory | null>(null);

  const resetForm = () => {
    setEditId(null);
    setLinkedUserUid('');
    setStudentName('');
    setCollegeName('');
    setBranch('');
    setAcademicYear('3rd Year');
    setDesignation('');
    setCategory('stories');
    setMemberStatus('Verified NAVARAS Member');
    setAchievement('');
    setStoryText('');
    setAbout('');
    setSkillsText('');
    setProjectsText('');
    setAwardsText('');
    setGithubUrl('');
    setLinkedinUrl('');
    setPortfolioUrl('');
    setInstagramUrl('');
    setAvatarDataUrl('');
    setPublished(true);
    setVerified(true);
    setFeatured(false);
    setDisplayOrder(stories.length + 1);
  };

  const loadForEdit = (s: StudentStory) => {
    setEditId(s.id);
    setLinkedUserUid(s.linkedUserUid || '');
    setStudentName(s.studentName);
    setCollegeName(s.collegeName || '');
    setBranch(s.branch);
    setAcademicYear(s.academicYear);
    setDesignation(s.designation || '');
    setCategory(s.category || 'stories');
    setMemberStatus(s.memberStatus || 'Verified NAVARAS Member');
    setAchievement(s.achievement || '');
    setStoryText(s.story);
    setAbout(s.about || '');
    setSkillsText((s.skills || []).join(', '));
    setProjectsText((s.projects || []).join('\n'));
    setAwardsText((s.awards || []).join('\n'));
    setGithubUrl(s.githubUrl || '');
    setLinkedinUrl(s.linkedinUrl || '');
    setPortfolioUrl(s.portfolioUrl || '');
    setInstagramUrl(s.instagramUrl || '');
    setAvatarDataUrl(s.avatarDataUrl || '');
    setPublished(Boolean(s.published));
    setVerified(s.verified !== false);
    setFeatured(Boolean(s.featured));
    setDisplayOrder(s.displayOrder);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLinkStudent = (uid: string) => {
    setLinkedUserUid(uid);
    if (!uid) return;
    const found = students.find((st) => st.uid === uid);
    if (!found) return;
    if (!studentName.trim()) setStudentName(found.displayName || '');
    if (!branch.trim()) setBranch(found.branch || '');
    if (!academicYear.trim() || academicYear === '3rd Year') {
      if (found.yearOfStudy) setAcademicYear(found.yearOfStudy);
    }
    if (!collegeName.trim() && found.college) setCollegeName(found.college);
    if (!about.trim() && found.bio) setAbout(found.bio);
    if (!skillsText.trim() && found.skills?.length) setSkillsText(found.skills.join(', '));
    if (!githubUrl.trim() && found.github) setGithubUrl(found.github);
    if (!linkedinUrl.trim() && found.linkedin) setLinkedinUrl(found.linkedin);
    if (!avatarDataUrl && found.photoDataUrl && found.photoDataUrl.length <= 20000) {
      setAvatarDataUrl(found.photoDataUrl);
    }
  };

  const handleAvatar = async (file?: File) => {
    if (!file) return;
    try {
      const compressed = await compressImageDataUrl(file, {
        maxWidth: 320,
        maxHeight: 320,
        maxChars: 19000,
      });
      setAvatarDataUrl(compressed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to process image.', 'error');
    }
  };

  const buildDraftStory = (): StudentStory => ({
    id: editId || 'preview-draft',
    studentName: studentName.trim() || 'Student Name',
    collegeName: collegeName.trim() || undefined,
    branch: branch.trim() || 'Branch',
    academicYear: academicYear.trim() || 'Year',
    designation: designation.trim() || undefined,
    category,
    memberStatus: memberStatus.trim() || undefined,
    achievement: achievement.trim() || undefined,
    story: storyText.trim() || 'Enter a genuine student testimonial to preview how it appears.',
    about: about.trim() || undefined,
    skills: skillsText.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12),
    projects: projectsText.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 8),
    awards: awardsText.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 8),
    linkedUserUid: linkedUserUid.trim() || undefined,
    githubUrl: githubUrl.trim() || undefined,
    linkedinUrl: linkedinUrl.trim() || undefined,
    portfolioUrl: portfolioUrl.trim() || undefined,
    instagramUrl: instagramUrl.trim() || undefined,
    avatarDataUrl: avatarDataUrl || undefined,
    published,
    verified,
    featured,
    displayOrder: Number(displayOrder) || 0,
    createdByUid: adminUid,
  });

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const draft = buildDraftStory();
      await saveStudentStory(
        {
          ...(editId ? { id: editId } : {}),
          studentName: draft.studentName,
          collegeName: draft.collegeName,
          branch: draft.branch,
          academicYear: draft.academicYear,
          designation: draft.designation,
          category: draft.category,
          memberStatus: draft.memberStatus,
          achievement: draft.achievement,
          story: storyText,
          about: draft.about,
          skills: draft.skills,
          projects: draft.projects,
          awards: draft.awards,
          linkedUserUid: draft.linkedUserUid,
          githubUrl: draft.githubUrl,
          linkedinUrl: draft.linkedinUrl,
          portfolioUrl: draft.portfolioUrl,
          instagramUrl: draft.instagramUrl,
          avatarDataUrl: draft.avatarDataUrl,
          published,
          verified,
          featured,
          displayOrder: draft.displayOrder,
        },
        adminUid,
        adminName
      );
      onNotify(editId ? 'Student spotlight updated.' : 'Student spotlight saved!', 'success');
      resetForm();
      onReload();
      onRefreshParent();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const friendly = msg && !msg.startsWith('{') && !msg.toLowerCase().includes('permission');
      onNotify(friendly ? msg : 'Failed to save student spotlight.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickUpdate = async (story: StudentStory, patch: Partial<StudentStory>, okMsg: string) => {
    try {
      await saveStudentStory(
        {
          ...story,
          ...patch,
        },
        adminUid,
        adminName
      );
      onNotify(okMsg, 'success');
      onReload();
      onRefreshParent();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const friendly = msg && !msg.startsWith('{') && !msg.toLowerCase().includes('permission');
      onNotify(friendly ? msg : 'Failed to update story.', 'error');
    }
  };

  const handleReorder = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= stories.length) return;
    const current = stories[index];
    const swap = stories[target];
    const nextCurrentOrder = swap.displayOrder === current.displayOrder ? target : swap.displayOrder;
    const nextSwapOrder = swap.displayOrder === current.displayOrder ? index : current.displayOrder;
    try {
      await Promise.all([
        saveStudentStory({ ...current, displayOrder: nextCurrentOrder }, adminUid, adminName),
        saveStudentStory({ ...swap, displayOrder: nextSwapOrder }, adminUid, adminName),
      ]);
      onReload();
      onRefreshParent();
    } catch {
      onNotify('Could not reorder stories.', 'error');
    }
  };

  const draft = buildDraftStory();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#080B16] dark:text-white">
            Manage Student Voices &amp; Spotlights
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Only approved, verified, and published profiles appear on the Home page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewStory(draft)}
          className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Preview Full Modal
        </button>
      </div>

      {/* Editor Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-3">
            <label className={labelCls}>
              Link Registered Student Account (optional — automatically shows live Rank Medal &amp; XP)
            </label>
            <select
              value={linkedUserUid}
              onChange={(e) => handleLinkStudent(e.target.value)}
              className={inputCls}
            >
              <option value="">No linked account (manual spotlight profile)</option>
              {students.map((st) => (
                <option key={st.uid} value={st.uid}>
                  {st.displayName} {st.branch ? `— ${st.branch}` : ''} {st.college ? `(${st.college})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Full Name *</label>
            <input required minLength={2} maxLength={100} value={studentName} onChange={(e) => setStudentName(e.target.value)} className={inputCls} placeholder="Student full name" />
          </div>
          <div>
            <label className={labelCls}>College Name</label>
            <input maxLength={140} value={collegeName} onChange={(e) => setCollegeName(e.target.value)} className={inputCls} placeholder="e.g., NIT Trichy" />
          </div>
          <div>
            <label className={labelCls}>Academic Branch *</label>
            <input required minLength={2} maxLength={120} value={branch} onChange={(e) => setBranch(e.target.value)} className={inputCls} placeholder="e.g., Computer Science" />
          </div>

          <div>
            <label className={labelCls}>Academic Year *</label>
            <input required minLength={2} maxLength={40} value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={inputCls} placeholder="e.g., Final Year" />
          </div>
          <div>
            <label className={labelCls}>Position / Designation</label>
            <input maxLength={120} value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputCls} placeholder="e.g., Robotics Lead" />
          </div>
          <div>
            <label className={labelCls}>Gallery Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as StudentStoryCategory)} className={inputCls}>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Member Status Label</label>
            <input maxLength={60} value={memberStatus} onChange={(e) => setMemberStatus(e.target.value)} className={inputCls} placeholder="Verified NAVARAS Member" />
          </div>
          <div>
            <label className={labelCls}>Highlight Achievement (front card)</label>
            <input maxLength={200} value={achievement} onChange={(e) => setAchievement(e.target.value)} className={inputCls} placeholder="e.g., Built solar soil sensor prototype" />
          </div>
          <div>
            <label className={labelCls}>Display Order</label>
            <input type="number" min={0} max={1000} step={1} value={displayOrder} onChange={(e) => setDisplayOrder(Number(e.target.value))} className={inputCls} />
          </div>
        </div>

        <div>
          <label className={labelCls}>Student Testimonial Quote *</label>
          <textarea required minLength={10} maxLength={1200} rows={3} value={storyText} onChange={(e) => setStoryText(e.target.value)} className={inputCls} placeholder="Authentic quote from the student..." />
        </div>

        <div>
          <label className={labelCls}>About Student / Introduction (modal)</label>
          <textarea maxLength={1200} rows={3} value={about} onChange={(e) => setAbout(e.target.value)} className={inputCls} placeholder="Student introduction shown inside the full spotlight modal..." />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Skills &amp; Expertise (comma-separated, max 12)</label>
            <textarea rows={2} value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={inputCls} placeholder="React, Python, Embedded C, CAD" />
          </div>
          <div>
            <label className={labelCls}>Projects &amp; Innovations (one per line, max 8)</label>
            <textarea rows={2} value={projectsText} onChange={(e) => setProjectsText(e.target.value)} className={inputCls} placeholder="Smart Campus Water Monitor&#10;Low-cost Braille Reader" />
          </div>
          <div>
            <label className={labelCls}>Achievements &amp; Awards (one per line, max 8)</label>
            <textarea rows={2} value={awardsText} onChange={(e) => setAwardsText(e.target.value)} className={inputCls} placeholder="Smart India Hackathon Finalist&#10;Top 5 Campus Innovator" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>GitHub URL</label>
            <input maxLength={240} value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} className={inputCls} placeholder="https://github.com/..." />
          </div>
          <div>
            <label className={labelCls}>LinkedIn URL</label>
            <input maxLength={240} value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} className={inputCls} placeholder="https://linkedin.com/in/..." />
          </div>
          <div>
            <label className={labelCls}>Portfolio URL</label>
            <input maxLength={240} value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} className={inputCls} placeholder="https://..." />
          </div>
          <div>
            <label className={labelCls}>Instagram URL</label>
            <input maxLength={240} value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} className={inputCls} placeholder="https://instagram.com/..." />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-full border border-slate-300 dark:border-slate-700 px-3 py-1.5 hover:border-cyan-400">
              <ImagePlus className="w-4 h-4 text-[#FF9933]" />
              <span>{avatarDataUrl ? 'Replace Photo' : 'Upload Photo'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleAvatar(e.target.files?.[0])} />
            </label>
            {avatarDataUrl && (
              <div className="flex items-center gap-1.5">
                <img src={avatarDataUrl} alt="Student avatar preview" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover border border-cyan-400/50" />
                <button type="button" onClick={() => setAvatarDataUrl('')} className="text-rose-500 hover:underline">
                  Remove
                </button>
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              Published
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
              Verified
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
              Featured Spotlight
            </label>
          </div>

          <div className="flex items-center gap-2">
            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-full border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#138808] text-white px-5 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : editId ? 'Update Spotlight' : 'Save Spotlight'}
            </button>
          </div>
        </div>
      </form>

      {/* Live Interactive Card Preview */}
      {(studentName.trim() || storyText.trim()) && (
        <div className="rounded-3xl bg-[#050914] p-6 border border-cyan-500/25 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-cyan-300">
              Live Spotlight Card Preview (click card to test modal)
            </p>
            <button
              type="button"
              onClick={() => setPreviewStory(draft)}
              className="text-xs font-medium text-amber-300 hover:underline"
            >
              Open Modal Preview
            </button>
          </div>
          <div className="max-w-md">
            <StudentSpotlightCard
              story={draft}
              previewMode
              onSelect={(s) => setPreviewStory(s)}
            />
          </div>
        </div>
      )}

      {/* Existing Stories Management List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stories.map((s, idx) => (
          <div
            key={s.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between text-[11px] mb-2 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={s.published && s.verified !== false ? 'text-[#138808] font-semibold' : 'text-slate-400'}>
                    {s.published ? (s.verified !== false ? 'Live' : 'Unverified') : 'Draft'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-500 truncate">{getStoryCategoryLabel(s.category)}</span>
                </div>
                <span className="font-mono text-slate-400 tabular-nums shrink-0">#{s.displayOrder}</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-3">“{s.story}”</p>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                {s.avatarDataUrl ? (
                  <img src={s.avatarDataUrl} alt={s.studentName} referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-300 dark:border-slate-700" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-[#FF9933] flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                    {s.initials || s.studentName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#080B16] dark:text-white truncate">{s.studentName}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {s.collegeName ? `${s.collegeName} · ` : ''}
                    {s.branch} · {s.academicYear}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleReorder(idx, -1)}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-35"
                    title="Move up"
                    aria-label="Move story up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === stories.length - 1}
                    onClick={() => handleReorder(idx, 1)}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-35"
                    title="Move down"
                    aria-label="Move story down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => quickUpdate(s, { featured: !s.featured }, s.featured ? 'Removed from featured.' : 'Marked as featured spotlight.')}
                    className={`p-1.5 rounded border ${s.featured ? 'border-amber-400 text-amber-500' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
                    title="Toggle Featured"
                    aria-label="Toggle featured spotlight"
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => quickUpdate(s, { verified: s.verified === false ? true : false }, s.verified === false ? 'Story verified.' : 'Story marked unverified.')}
                    className={`p-1.5 rounded border ${s.verified !== false ? 'border-cyan-400 text-cyan-500' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
                    title="Toggle Verified"
                    aria-label="Toggle verified status"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => quickUpdate(s, { published: !s.published }, s.published ? 'Story unpublished.' : 'Story published.')}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                    title="Toggle Publish"
                    aria-label="Toggle published status"
                  >
                    {s.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewStory(s)}
                    className="text-xs font-medium text-cyan-600 dark:text-cyan-400 px-1"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => loadForEdit(s)}
                    className="text-xs font-semibold text-[#000080] dark:text-[#FF9933] px-1"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteStudentStory(s.id, adminUid, adminName);
                        onNotify('Story deleted.', 'info');
                        onReload();
                        onRefreshParent();
                      } catch {
                        onNotify('Failed to delete story.', 'error');
                      }
                    }}
                    className="p-1 text-rose-500"
                    aria-label="Delete story"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Preview */}
      <StudentSpotlightModal
        story={previewStory}
        onClose={() => setPreviewStory(null)}
      />
    </div>
  );
}
