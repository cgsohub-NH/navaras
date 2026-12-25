import { useEffect, useMemo, useState } from 'react';
import { Heart, MessageSquare, Plus, Search, Star } from 'lucide-react';
import { MediaFrame } from '../components/MediaFrame';
import { RankMedalCrest } from '../components/ranks/RankMedalCrest';
import { fetchRankDirectory } from '../lib/dailyMissionsClient';
import { PROJECT_CATEGORIES } from '../lib/constants';
import type { RankDirectoryEntry } from '../lib/rankSystem';
import type { ProjectItem } from '../types';

interface ProjectsPageProps {
  projects: ProjectItem[];
  initialCategory?: string;
  isSample: boolean;
  onSelectProject: (project: ProjectItem) => void;
  onSubmitNewProject: () => void;
}

export function ProjectsPage({
  projects,
  initialCategory = 'All',
  isSample,
  onSelectProject,
  onSubmitNewProject,
}: ProjectsPageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(initialCategory || 'All');
  const [rankDir, setRankDir] = useState<Record<string, RankDirectoryEntry>>({});

  useEffect(() => {
    if (initialCategory) setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let active = true;
    fetchRankDirectory().then((dir) => {
      if (active) setRankDir(dir);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (
        q &&
        !`${p.title} ${p.shortDescription} ${p.category} ${p.leaderName} ${(p.technologies || []).join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [projects, category, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-9 shadow-xl">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C96400] dark:text-[#FF9933] mb-2">Project Showcase</p>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#080B16] dark:text-white mb-3">
            Student builds, documented properly
          </h1>
          <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
            Browse approved projects across software, AI, robotics, IoT, and design. Open any build to read the problem statement, leave feedback, or save it.
          </p>
        </div>

        <button
          onClick={onSubmitNewProject}
          className="btn-primary px-6 py-3 text-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          Submit Project
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, tech stack, or creator..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] pl-9 pr-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
          />
        </div>

        <div className="flex items-center gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter projects by category"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
          >
            <option value="All">All Categories</option>
            {PROJECT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {isSample && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Displaying curated sample projects until approved submissions are published in Firestore.
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] p-12 text-center">
          <p className="text-base font-semibold text-[#0B1020] dark:text-white mb-1">No projects match this filter</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">Try another category or submit your own project to showcase it.</p>
          <button
            onClick={() => { setCategory('All'); setSearch(''); }}
            className="btn-secondary px-5 py-2 text-xs"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((project) => (
            <article
              key={project.id}
              onClick={() => onSelectProject(project)}
              className="navaras-card-interactive group cursor-pointer rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card overflow-hidden flex flex-col hover:border-[#FF9933]/65 shadow-xl"
            >
              <MediaFrame assetKey={project.thumbnailKey} alt={project.title} aspectClass="aspect-[4/3]" />
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span>{project.category}</span>
                  <span aria-hidden="true">·</span>
                  {rankDir[project.ownerId] && (
                    <RankMedalCrest
                      tierId={rankDir[project.ownerId].tierId}
                      divisionLabel={rankDir[project.ownerId].divisionLabel}
                      stars={rankDir[project.ownerId].stars}
                      size="xs"
                      interactive={false}
                    />
                  )}
                  <span className="truncate">{project.leaderName}</span>
                </div>
                <h2 className="text-lg font-semibold text-[#0B1020] dark:text-white mb-2 group-hover:text-[#7657FF] dark:group-hover:text-[#00D4FF] transition-colors">
                  {project.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 flex-1">
                  {project.shortDescription}
                </p>

                {project.technologies && project.technologies.length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 truncate">
                    {project.technologies.slice(0, 4).join(' · ')}
                  </p>
                )}

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-3.5 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5" /> {project.likesCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" /> {project.commentsCount}
                    </span>
                    {project.ratingCount && project.ratingCount > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[#0B1020] dark:text-slate-200">
                        <Star className="w-3.5 h-3.5 fill-[#7657FF] text-[#7657FF] dark:fill-[#00D4FF] dark:text-[#00D4FF]" />
                        {(
                          ((project.innovationSum || 0) +
                            (project.feasibilitySum || 0) +
                            (project.designSum || 0)) /
                          (3 * project.ratingCount)
                        ).toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                  <span className="font-semibold text-[#7657FF] dark:text-[#00D4FF]">View Details</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
