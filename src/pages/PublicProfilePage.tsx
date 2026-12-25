import { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Github, Globe, Linkedin, UserX } from 'lucide-react';
import { safeUrl } from '../lib/constants';
import { useAppearance } from '../contexts/AppearanceContext';
import {
  fetchPublicProfileById,
  fetchUserApprovedProjectsByOwner,
} from '../lib/campusModulesService';
import { fetchVerifiedRankByUid } from '../lib/dailyMissionsClient';
import { fetchPublicWorkProfile, type PublicWorkProfileDTO } from '../lib/workforceClient';
import { RankProfileCard } from '../components/ranks/RankProfileCard';
import { RankShowcaseGallery } from '../components/ranks/RankShowcaseGallery';
import type { VerifiedStudentRankDTO } from '../lib/rankSystem';
import type { ProjectItem, UserProfile } from '../types';

interface PublicProfilePageProps {
  uid: string;
  onBack: () => void;
  onSelectProject: (project: ProjectItem) => void;
}

export function PublicProfilePage({ uid, onBack, onSelectProject }: PublicProfilePageProps) {
  const { getRoleForUid } = useAppearance();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [verifiedRank, setVerifiedRank] = useState<VerifiedStudentRankDTO | null>(null);
  const [workProfile, setWorkProfile] = useState<PublicWorkProfileDTO | null>(null);
  const [showMedals, setShowMedals] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [p, projs, vRank, wp] = await Promise.all([
          fetchPublicProfileById(uid),
          fetchUserApprovedProjectsByOwner(uid),
          fetchVerifiedRankByUid(uid),
          fetchPublicWorkProfile(uid),
        ]);
        if (active) {
          setProfile(p);
          setProjects(projs);
          setVerifiedRank(vRank);
          setWorkProfile(wp);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [uid]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="h-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#101629]/60" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <UserX className="w-10 h-10 mx-auto text-slate-400 mb-3" />
        <h1 className="text-2xl font-bold text-[#080B16] dark:text-white mb-2">
          Profile unavailable
        </h1>
        <p className="text-sm text-slate-500 dark:text-[#94A3B8] mb-6">
          This member profile may be private or no longer exists.
        </p>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white px-5 py-2.5 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>
    );
  }

  const githubUrl = safeUrl(profile.github);
  const linkedinUrl = safeUrl(profile.linkedin);
  const portfolioUrl = safeUrl(profile.portfolio);
  const xp = Math.max(verifiedRank?.totalXp || 0, (profile.xpTotal || 0) + projects.length * 50);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-[#94A3B8] hover:text-[#080B16] dark:hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Futuristic Rank Medal Profile Centerpiece */}
      <RankProfileCard
        displayName={profile.displayName}
        photoDataUrl={profile.photoDataUrl || verifiedRank?.photoDataUrl}
        initials={profile.initials}
        avatarColor={profile.avatarColor}
        college={profile.college || verifiedRank?.collegeName}
        branch={profile.branch || profile.department || verifiedRank?.branch}
        yearOfStudy={profile.yearOfStudy}
        roleKey={getRoleForUid(profile.uid)}
        memberId={profile.memberId}
        totalXp={xp}
        completedTasks={Math.max(profile.completedTasksCount || 0, verifiedRank?.completedTasks || 0)}
        projectsCount={Math.max(projects.length, verifiedRank?.projectsCount || 0)}
        competitionWins={verifiedRank?.competitionWins || 0}
        currentStreak={verifiedRank?.currentStreak || 0}
        serverVerified={Boolean(verifiedRank)}
        onViewMedals={() => setShowMedals((s) => !s)}
      />

      {showMedals && (
        <div className="rounded-3xl border border-white/15 bg-[#080E1E]/95 p-6 sm:p-8">
          <RankShowcaseGallery currentXp={xp} currentTierId={verifiedRank?.tierId} compact />
        </div>
      )}

      {/* Bio, Links & Skills */}
      {(profile.bio || githubUrl || linkedinUrl || portfolioUrl || (profile.skills && profile.skills.length > 0)) && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-6 sm:p-8 space-y-5">
          {profile.bio && (
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              {profile.bio}
            </p>
          )}

          {(githubUrl || linkedinUrl || portfolioUrl) && (
            <div className="flex flex-wrap items-center gap-4">
              {githubUrl && (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#8B5CF6]"
                >
                  <Github className="w-4 h-4" /> GitHub
                </a>
              )}
              {linkedinUrl && (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#06B6D4]"
                >
                  <Linkedin className="w-4 h-4" /> LinkedIn
                </a>
              )}
              {portfolioUrl && (
                <a
                  href={portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#EC4899]"
                >
                  <Globe className="w-4 h-4" /> Portfolio
                </a>
              )}
            </div>
          )}

          {profile.skills && profile.skills.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] mb-2">Skills</h2>
              <p className="text-sm text-[#080B16] dark:text-slate-200">
                {profile.skills.join(' · ')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Privacy-Protected NAVARAS Internal Team Membership (Only when student consents) */}
      {workProfile && (
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0B142B]/90 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                NAVARAS Internal Team
              </p>
              <h2 className="text-lg font-bold text-white">
                {workProfile.roleTitle}
                {workProfile.departmentName ? ` · ${workProfile.departmentName}` : ''}
              </h2>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 capitalize">
              {workProfile.status === 'active' ? 'Active Member' : 'Alumni'}
            </span>
          </div>
          {workProfile.bio && <p className="text-sm text-slate-300">{workProfile.bio}</p>}
          {workProfile.completedContributions.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <p className="text-xs font-semibold text-slate-400 mb-2">
                Verified Completed Contributions ({workProfile.completedCount})
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {workProfile.completedContributions.map((item) => (
                  <div key={item.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs">
                    <p className="font-semibold text-white">{item.title}</p>
                    <p className="text-slate-400">{item.projectName}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Published Projects */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-[#080B16] dark:text-[#F8FAFC]">
          Published Projects ({projects.length})
        </h2>
        {projects.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-8 text-sm text-slate-500 dark:text-[#94A3B8]">
            No approved showcase projects published yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {projects.map((p) => (
              <article
                key={p.id}
                onClick={() => onSelectProject(p)}
                className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-5 hover:border-[#8B5CF6]/45 transition-colors"
              >
                <p className="text-xs text-[#8B5CF6] dark:text-[#06B6D4] mb-1">{p.category}</p>
                <h3 className="text-base font-semibold text-[#080B16] dark:text-white mb-1.5">
                  {p.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-[#94A3B8] line-clamp-2">
                  {p.shortDescription}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] dark:text-[#06B6D4]">
                  View details <ExternalLink className="w-3 h-3" />
                </span>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
