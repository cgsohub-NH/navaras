import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Calendar,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { OPPORTUNITY_CATEGORIES, safeUrl } from '../lib/constants';
import {
  createOpportunity,
  deleteOpportunity,
  fetchApprovedOpportunities,
} from '../lib/campusModulesService';
import type { OpportunityCategory, OpportunityItem, OpportunityMode, PageRoute } from '../types';

interface OpportunitiesPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function OpportunitiesPage({ onNavigate }: OpportunitiesPageProps) {
  const { user, profile, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [isSample, setIsSample] = useState(false);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [modeFilter, setModeFilter] = useState<string>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Submission form
  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [category, setCategory] = useState<OpportunityCategory>('Internship');
  const [mode, setMode] = useState<OpportunityMode>('Remote');
  const [deadline, setDeadline] = useState('');
  const [location, setLocation] = useState('');
  const [stipendOrPrize, setStipendOrPrize] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchApprovedOpportunities();
      setItems(res.items);
      setIsSample(res.isSample);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (modeFilter !== 'All' && item.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.organization.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [items, queryText, categoryFilter, modeFilter]);

  const handleOpenSubmit = () => {
    if (!user) {
      showToast('Please sign in to share an opportunity.', 'info');
      onNavigate('/auth');
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before submitting.', 'error');
      onNavigate('/dashboard');
      return;
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      await createOpportunity(
        {
          title,
          organization,
          category,
          mode,
          deadline,
          location,
          stipendOrPrize,
          applyUrl,
          description,
        },
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        isAdmin
      );
      showToast(
        isAdmin
          ? 'Opportunity published to the board.'
          : 'Submitted for review! It will appear once approved by an admin.',
        'success'
      );
      setModalOpen(false);
      setTitle('');
      setOrganization('');
      setDeadline('');
      setLocation('');
      setStipendOrPrize('');
      setApplyUrl('');
      setDescription('');
      await load();
    } catch {
      showToast('Could not submit opportunity. Please check your fields.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: OpportunityItem) => {
    if (isSample || item.id.startsWith('sample-')) return;
    try {
      await deleteOpportunity(item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      showToast('Opportunity removed.', 'info');
    } catch {
      showToast('Could not remove opportunity.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-2xl navaras-flag-card border border-white/70 dark:border-slate-700/60 p-6 sm:p-8 shadow-lg">
        <div>
          <p className="text-xs font-medium text-[#8B5CF6] dark:text-[#06B6D4] mb-2">
            Opportunities Board
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#080B16] dark:text-[#F8FAFC]">
            Internships, grants, and build challenges
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] max-w-2xl">
            Curated listings shared by faculty, alumni, and student leads to help builders land fellowships, funding, and hands-on teams.
          </p>
        </div>
        <button
          onClick={handleOpenSubmit}
          className="btn-primary px-6 py-3 text-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          Share Opportunity
        </button>
      </div>

      {/* Dedicated Growth & Earning Pathways */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
        {[
          { label: 'Internships', sub: 'Jobs & resume', route: '/career' as PageRoute },
          { label: 'Competitions', sub: 'Hackathons', route: '/competitions' as PageRoute },
          { label: 'Mentorship', sub: 'Verified mentors', route: '/mentors' as PageRoute },
          { label: 'Startup Ideas', sub: 'Ventures hub', route: '/ventures' as PageRoute },
          { label: 'Skill Paths', sub: 'Roadmaps & tracks', route: '/learn' as PageRoute },
          { label: 'Challenges', sub: 'Daily missions', route: '/missions' as PageRoute },
          { label: 'Earning Hub', sub: 'Verified gigs', route: '/business' as PageRoute },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.route)}
            className="rounded-xl border border-slate-200 dark:border-cyan-500/20 bg-white/90 dark:bg-[#0B1226]/90 hover:border-[#FF9933]/70 p-3 text-left transition-all duration-200 hover:-translate-y-0.5"
          >
            <p className="text-xs font-bold text-[#080B16] dark:text-white truncate">{item.label}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.sub}</p>
          </button>
        ))}
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-2.5">
        Essential student features on NAVARAS remain free, and student personal data is never sold. NAVARAS does not guarantee jobs, internships, or earnings—always review organizer terms and deadlines before applying.
      </p>

      {isSample && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#101629] px-4 py-3 text-xs text-slate-600 dark:text-[#94A3B8]">
          Showing sample starter listings until community members or admins publish live opportunities.
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search roles, organizations, or keywords..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] pl-10 pr-4 py-2.5 text-sm text-[#080B16] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            {['All', ...OPPORTUNITY_CATEGORIES].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                data-active={categoryFilter === cat ? 'true' : 'false'}
                className="btn-chip px-3.5 py-1.5 text-xs whitespace-nowrap"
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            aria-label="Filter by mode"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] px-3 py-2 text-xs font-medium text-[#080B16] dark:text-[#F8FAFC]"
          >
            <option value="All">All Modes</option>
            <option value="Remote">Remote</option>
            <option value="On-Campus">On-Campus</option>
            <option value="Hybrid">Hybrid</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#101629]/60"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-12 text-center">
          <Briefcase className="w-8 h-8 mx-auto text-slate-400 mb-3" />
          <p className="text-base font-semibold text-[#080B16] dark:text-white mb-1">
            No matching opportunities
          </p>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Try clearing your search filter or share a new listing with the community.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((item) => {
            const href = safeUrl(item.applyUrl);
            const canDelete = !isSample && user && (isAdmin || item.submittedBy === user.uid);
            return (
              <article
                key={item.id}
                className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 flex flex-col justify-between hover:border-[#FF9933]/65 shadow-xl"
              >
                <div>
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                      <span className="font-medium text-[#8B5CF6] dark:text-[#06B6D4]">
                        {item.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.mode}</span>
                      {item.stipendOrPrize && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.stipendOrPrize}</span>
                        </>
                      )}
                    </div>
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(item)}
                        className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                        aria-label="Delete opportunity"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <h2 className="text-lg font-semibold text-[#080B16] dark:text-[#F8FAFC] mb-1">
                    {item.title}
                  </h2>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-3">
                    {item.organization}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed mb-4">
                    {item.description}
                  </p>

                  {expandedId === item.id && (
                    <div className="mb-4 rounded-xl border border-cyan-500/25 bg-slate-50/85 dark:bg-[#080E20]/85 p-4 text-xs space-y-2 text-slate-600 dark:text-slate-300">
                      <p>
                        <strong className="text-[#080B16] dark:text-white">Eligibility:</strong>{' '}
                        Open to verified students and campus builders matching {item.category.toLowerCase()} requirements ({item.mode}).
                      </p>
                      <p>
                        <strong className="text-[#080B16] dark:text-white">Deadline:</strong>{' '}
                        <span className="font-mono tabular-nums">{item.deadline}</span>
                      </p>
                      <p>
                        <strong className="text-[#080B16] dark:text-white">How to Apply:</strong>{' '}
                        Review the organizer requirements carefully and submit your application directly via the verified link below before the deadline.
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center flex-wrap gap-3 text-xs text-slate-500 dark:text-[#94A3B8]">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#8B5CF6]" />
                      Due {item.deadline}
                    </span>
                    {item.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#06B6D4]" />
                        {item.location}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                      className="font-semibold text-[#000080] dark:text-cyan-300 hover:underline"
                    >
                      {expandedId === item.id ? 'Hide Details' : 'Eligibility & Steps'}
                    </button>
                  </div>

                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-accent px-4 py-2 text-xs"
                    >
                      Apply / Details
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Submit Opportunity Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 navaras-glass overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-6 sm:p-8 shadow-2xl my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-[#080B16] dark:text-[#F8FAFC]">
                Share an Opportunity
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="btn-icon h-9 w-9"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Title
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Summer Embedded Systems Internship"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Organization
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Lab, company, or team"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Deadline
                  </label>
                  <input
                    required
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as OpportunityCategory)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                  >
                    {OPPORTUNITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Mode
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as OpportunityMode)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                  >
                    <option value="Remote">Remote</option>
                    <option value="On-Campus">On-Campus</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Location (optional)
                  </label>
                  <input
                    maxLength={120}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City or Campus Block"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Stipend / Prize (optional)
                  </label>
                  <input
                    maxLength={80}
                    value={stipendOrPrize}
                    onChange={(e) => setStipendOrPrize(e.target.value)}
                    placeholder="Paid, grant credits, etc."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Application Link
                </label>
                <input
                  required
                  type="url"
                  maxLength={300}
                  value={applyUrl}
                  onChange={(e) => setApplyUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Summary & Eligibility
                </label>
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what students will work on, eligibility, and key requirements."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2.5 text-sm text-[#080B16] dark:text-white"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary px-5 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary px-6 py-2 text-sm"
                >
                  {submitting ? 'Submitting...' : isAdmin ? 'Publish Now' : 'Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
