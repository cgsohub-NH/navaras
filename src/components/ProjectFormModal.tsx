import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { PROJECT_CATEGORIES } from '../lib/constants';
import { parseCsvList } from '../lib/validation';
import type { ProjectItem } from '../types';

interface ProjectFormModalProps {
  initial?: ProjectItem | null;
  defaultLeaderName: string;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    shortDescription: string;
    problemStatement: string;
    proposedSolution: string;
    technologies: string[];
    category: string;
    teamMembers: string[];
    leaderName: string;
    githubUrl: string;
    demoUrl: string;
    thumbnailKey: string;
  }) => Promise<void>;
}

const THUMBNAIL_OPTIONS = [
  { key: 'heroLab', label: 'Innovation Lab' },
  { key: 'agriRover', label: 'Robotics Rover' },
  { key: 'smartGrid', label: 'IoT Hardware' },
  { key: 'medVision', label: 'Wearable Tech' },
  { key: 'hackathon', label: 'Hackathon Studio' },
  { key: 'communityCollab', label: 'Team Prototype' },
];

export function ProjectFormModal({ initial, defaultLeaderName, onClose, onSave }: ProjectFormModalProps) {
  const [title, setTitle] = useState(initial?.title || '');
  const [shortDescription, setShortDescription] = useState(initial?.shortDescription || '');
  const [problemStatement, setProblemStatement] = useState(initial?.problemStatement || '');
  const [proposedSolution, setProposedSolution] = useState(initial?.proposedSolution || '');
  const [category, setCategory] = useState(initial?.category || PROJECT_CATEGORIES[0]);
  const [technologies, setTechnologies] = useState((initial?.technologies || []).join(', '));
  const [teamMembers, setTeamMembers] = useState((initial?.teamMembers || []).join(', '));
  const [leaderName, setLeaderName] = useState(initial?.leaderName || defaultLeaderName);
  const [githubUrl, setGithubUrl] = useState(initial?.githubUrl || '');
  const [demoUrl, setDemoUrl] = useState(initial?.demoUrl || '');
  const [thumbnailKey, setThumbnailKey] = useState(initial?.thumbnailKey || 'heroLab');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 2) {
      setError('Project title must be at least 2 characters.');
      return;
    }
    if (shortDescription.trim().length < 10) {
      setError('Please enter a short description of at least 10 characters.');
      return;
    }
    if (!leaderName.trim()) {
      setError('Project leader name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        title: title.trim(),
        shortDescription: shortDescription.trim(),
        problemStatement: problemStatement.trim(),
        proposedSolution: proposedSolution.trim(),
        technologies: parseCsvList(technologies, 12),
        category,
        teamMembers: parseCsvList(teamMembers, 12),
        leaderName: leaderName.trim(),
        githubUrl: githubUrl.trim(),
        demoUrl: demoUrl.trim(),
        thumbnailKey,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save project. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 navaras-glass overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-8 max-w-2xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F162B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-[#0B1020] dark:text-white">
              {initial ? 'Edit Project' : 'Submit Innovation Project'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {initial ? 'Updates will be saved immediately.' : 'New student submissions enter review before public listing.'}
            </p>
          </div>
          <button onClick={onClose} className="btn-icon h-9 w-9" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Project Title *</label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Campus Solar Microgrid Controller"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Cover Theme</label>
              <select
                value={thumbnailKey}
                onChange={(e) => setThumbnailKey(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              >
                {THUMBNAIL_OPTIONS.map((t) => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Short Description *</label>
              <textarea
                required
                rows={2}
                maxLength={360}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Summarize what you built and who it helps (max 360 characters)."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Problem Statement</label>
              <textarea
                rows={3}
                maxLength={2000}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                placeholder="What challenge does this project address?"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Proposed Solution</label>
              <textarea
                rows={3}
                maxLength={2500}
                value={proposedSolution}
                onChange={(e) => setProposedSolution(e.target.value)}
                placeholder="Explain your architecture, hardware, or product approach."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Project Leader *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={leaderName}
                onChange={(e) => setLeaderName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Team Members (comma separated)</label>
              <input
                type="text"
                value={teamMembers}
                onChange={(e) => setTeamMembers(e.target.value)}
                placeholder="Alex, Priya, Sam"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Technologies Used (comma separated)</label>
              <input
                type="text"
                value={technologies}
                onChange={(e) => setTechnologies(e.target.value)}
                placeholder="React, TypeScript, Python, ESP32"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">GitHub Link</label>
              <input
                type="text"
                maxLength={300}
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Live Demo Link</label>
              <input
                type="text"
                maxLength={300}
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#0B1020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7657FF]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary px-5 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary px-6 py-2 text-sm"
            >
              {submitting ? 'Saving...' : initial ? 'Save Changes' : 'Submit Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
