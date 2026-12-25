import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  ImagePlus,
  Lightbulb,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { IDEA_CATEGORIES } from '../lib/constants';
import { compressImageDataUrl } from '../lib/imageUtils';
import { createIdea, updateIdeaByOwner } from '../lib/navarasService';
import { isSupabaseConfigured } from '../lib/supabase';
import { createSupabaseIdea, getSupabaseSession } from '../lib/supabaseIdeaService';
import { TricolorDivider } from '../components/TricolorDivider';
import type { IdeaItem, IdeaTeamType, PageRoute } from '../types';

interface ShareIdeaPageProps {
  editingIdea?: IdeaItem | null;
  onClearEditing?: () => void;
  onNavigate: (route: PageRoute) => void;
}

export function ShareIdeaPage({ editingIdea, onClearEditing, onNavigate }: ShareIdeaPageProps) {
  const { user, profile, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(IDEA_CATEGORIES[0]);
  const [problemStatement, setProblemStatement] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [description, setDescription] = useState('');
  const [uniqueness, setUniqueness] = useState('');
  const [expectedImpact, setExpectedImpact] = useState('');
  const [techInput, setTechInput] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [teamType, setTeamType] = useState<IdeaTeamType>('individual');
  const [teamMembers, setTeamMembers] = useState<string[]>(['']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [supabaseSignedIn, setSupabaseSignedIn] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getSupabaseSession()
      .then((session) => setSupabaseSignedIn(Boolean(session?.user)))
      .catch(() => setSupabaseSignedIn(false));
  }, []);

  useEffect(() => {
    if (editingIdea) {
      setTitle(editingIdea.title);
      setCategory(editingIdea.category);
      setProblemStatement(editingIdea.problemStatement);
      setProposedSolution(editingIdea.proposedSolution);
      setDescription(editingIdea.description || '');
      setUniqueness(editingIdea.uniqueness || '');
      setExpectedImpact(editingIdea.expectedImpact || '');
      setTechInput((editingIdea.technologies || []).join(', '));
      setImageDataUrl(editingIdea.imageDataUrl || '');
      setDocumentName(editingIdea.documentName || '');
      setDocumentUrl(editingIdea.documentUrl || '');
      setTeamType(editingIdea.teamType);
      setTeamMembers(editingIdea.teamMembers?.length ? editingIdea.teamMembers : ['']);
    }
  }, [editingIdea]);

  const handleImageSelect = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageDataUrl(file, {
        maxWidth: 720,
        maxHeight: 480,
        maxChars: 42000,
      });
      setImageDataUrl(compressed);
      showToast('Idea visual attached.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compress image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const useSupabaseSubmit = isSupabaseConfigured && supabaseSignedIn && !editingIdea;

    if (!user && !useSupabaseSubmit) {
      showToast('Please sign in to share an idea.', 'info');
      onNavigate('/auth');
      return;
    }
    if (!useSupabaseSubmit && user && !user.emailVerified) {
      setError('Please verify your email address from the Student Dashboard before submitting.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Please enter a descriptive idea title.');
      return;
    }
    if (problemStatement.trim().length < 10 || proposedSolution.trim().length < 10) {
      setError('Problem statement and proposed solution must each be at least 10 characters.');
      return;
    }
    if (documentUrl.trim() && !documentUrl.trim().startsWith('https://')) {
      setError('Supporting document link must start with https://');
      return;
    }

    const technologies = techInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 15);

    const cleanedMembers =
      teamType === 'team' ? teamMembers.map((m) => m.trim()).filter(Boolean).slice(0, 12) : [];

    setSubmitting(true);
    try {
      if (useSupabaseSubmit) {
        const id = await createSupabaseIdea({
          title,
          problemStatement,
          proposedSolution,
          description,
          category,
        });
        setSubmittedId(id);
        showToast('Idea saved to Supabase and published!', 'success');
      } else if (editingIdea) {
        await updateIdeaByOwner(editingIdea.id, {
          title,
          category,
          problemStatement,
          proposedSolution,
          description,
          uniqueness,
          expectedImpact,
          technologies,
          imageDataUrl,
          documentName,
          documentUrl,
          teamType,
          teamMembers: cleanedMembers,
        });
        showToast('Idea updated and re-submitted for review.', 'success');
        onClearEditing?.();
        onNavigate('/dashboard');
      } else if (user) {
        const id = await createIdea(
          {
            title,
            category,
            problemStatement,
            proposedSolution,
            description,
            uniqueness,
            expectedImpact,
            technologies,
            imageDataUrl,
            documentName,
            documentUrl,
            teamType,
            teamMembers: cleanedMembers,
          },
          {
            uid: user.uid,
            name: profile?.displayName || user.displayName || 'NAVARAS Student',
            memberId: profile?.memberId,
            branch: profile?.branch || profile?.department,
            year: profile?.yearOfStudy,
          },
          isAdmin
        );
        setSubmittedId(id);
        showToast(
          isAdmin ? 'Idea published to Innovation Ideas.' : 'Idea submitted for review!',
          'success'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit idea.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user && !(isSupabaseConfigured && supabaseSignedIn)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-10">
          <Lightbulb className="w-10 h-10 text-[#FF9933] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#080B16] dark:text-white mb-2">
            Share Your Innovative Idea
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            Sign in with your NAVARAS student account to submit your idea for faculty review, peer feedback, and campus collaboration.
          </p>
          <button
            onClick={() => onNavigate('/auth')}
            className="btn-primary px-6 py-2.5 text-sm"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  if (submittedId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-[#0D1326] p-10">
          <CheckCircle2 className="w-12 h-12 text-[#138808] dark:text-emerald-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#080B16] dark:text-white mb-2">
            Idea Submitted Successfully
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
            {isAdmin
              ? 'Your idea is now live on the public Innovation Ideas showcase.'
              : 'Our review team will evaluate your proposal shortly. Track its status and feedback anytime inside your Student Dashboard.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => onNavigate('/dashboard')}
              className="btn-primary px-6 py-2.5 text-sm"
            >
              Track in Dashboard
            </button>
            <button
              onClick={() => onNavigate('/ideas')}
              className="btn-secondary px-6 py-2.5 text-sm"
            >
              Browse Innovation Ideas
            </button>
          </div>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#000080]/40 dark:focus:ring-[#FF9933]/60';

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <button
        onClick={() => {
          onClearEditing?.();
          onNavigate('/ideas');
        }}
        className="btn-chip mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Innovation Ideas
      </button>

      <div className="mb-8 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <TricolorDivider className="w-20 mb-4 rounded-full" />
        <p className="text-xs font-semibold uppercase tracking-wider text-[#FF9933] mb-2">
          Campus Proposal Studio
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-white">
          {editingIdea ? 'Edit Your Innovation Idea' : 'Share Your Innovative Idea'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Present a real problem, propose your solution, and invite builders from any branch to collaborate.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 sm:p-8 space-y-6 shadow-sm"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Idea Title *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Solar-Powered Cold Storage Pods for Rural Farmers"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Domain / Category *
            </label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              {IDEA_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Technologies / Tools (comma-separated)
            </label>
            <input
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              placeholder="e.g., ESP32, React, Python, Solar PV"
              className={inputCls}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Problem Statement *
            </label>
            <textarea
              required
              rows={3}
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="What real-world or campus problem are you solving, and who experiences it?"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Proposed Solution *
            </label>
            <textarea
              required
              rows={3}
              value={proposedSolution}
              onChange={(e) => setProposedSolution(e.target.value)}
              placeholder="How does your idea solve this problem practically?"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Detailed Description
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Architecture, workflow, pilot milestones, or prototype plan..."
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Innovation &amp; Uniqueness
              </label>
              <textarea
                rows={3}
                value={uniqueness}
                onChange={(e) => setUniqueness(e.target.value)}
                placeholder="What makes your approach genuinely different?"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Expected Impact
              </label>
              <textarea
                rows={3}
                value={expectedImpact}
                onChange={(e) => setExpectedImpact(e.target.value)}
                placeholder="Quantify campus, social, environmental, or economic impact..."
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Visual & Supporting Link */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <ImagePlus className="w-3.5 h-3.5 inline mr-1.5 text-[#FF9933]" />
              Concept Image / Diagram (optional)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleImageSelect(e.target.files?.[0])}
              className="text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#080B16] dark:file:text-white"
            />
            {imageDataUrl && (
              <div className="mt-3 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-32">
                <img src={imageDataUrl} alt="Idea preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImageDataUrl('')}
                  className="btn-secondary absolute top-2 right-2 px-3 py-1 text-[11px]"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <FileText className="w-3.5 h-3.5 inline mr-1.5 text-[#000080] dark:text-cyan-400" />
                Supporting Document Title (optional)
              </label>
              <input
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                placeholder="e.g., Concept Pitch Deck PDF"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                External Document Link (https:// only, optional)
              </label>
              <input
                value={documentUrl}
                onChange={(e) => setDocumentUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Team Structure */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#138808]" />
              Submission Type
            </label>
            <div className="inline-flex items-center gap-1.5">
              {(['individual', 'team'] as IdeaTeamType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTeamType(t)}
                  data-active={teamType === t ? 'true' : undefined}
                  className="btn-chip capitalize"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {teamType === 'team' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add teammate names and branches (you are automatically credited as the lead).
              </p>
              {teamMembers.map((member, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    value={member}
                    onChange={(e) =>
                      setTeamMembers((prev) => prev.map((m, i) => (i === idx ? e.target.value : m)))
                    }
                    placeholder={`Member ${idx + 1} (e.g., Priya Nair – ECE)`}
                    className={inputCls}
                  />
                  {teamMembers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setTeamMembers((prev) => prev.filter((_, i) => i !== idx))}
                      className="btn-icon !text-rose-500 shrink-0"
                      aria-label="Remove team member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {teamMembers.length < 10 && (
                <button
                  type="button"
                  onClick={() => setTeamMembers((prev) => [...prev, ''])}
                  className="btn-chip"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add another team member
                </button>
              )}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              onClearEditing?.();
              onNavigate('/ideas');
            }}
            className="btn-secondary px-6 py-2.5 text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary px-7 py-2.5 text-sm"
          >
            <Lightbulb className="w-4 h-4" />
            {submitting
              ? 'Submitting...'
              : editingIdea
              ? 'Save & Re-submit'
              : 'Submit Idea for Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
