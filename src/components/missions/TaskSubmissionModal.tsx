import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Github,
  History,
  ImagePlus,
  Link2,
  Paperclip,
  Send,
  ShieldCheck,
  Star,
  Video,
  X,
} from 'lucide-react';
import { compressImageDataUrl } from '../../lib/imageUtils';
import {
  downloadProtectedSubmissionFile,
  submitMissionTask,
  type DailyTaskDTO,
  type SubmitTaskResponse,
} from '../../lib/dailyMissionsClient';
import { DIFFICULTY_LABEL_MAP } from '../../lib/dailyMissionsConstants';
import {
  ALLOWED_FILE_CATEGORY_OPTIONS,
  computeTaskWindowState,
  formatIstDateTime,
  resolveFileCategoryFromMime,
} from '../../lib/taskScheduling';
import { LiveCountdown } from './LiveCountdown';

interface TaskSubmissionModalProps {
  task: DailyTaskDTO;
  serverOffsetMs?: number;
  isSignedIn: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onSubmitted: (message: string) => void;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function TaskSubmissionModal({
  task,
  serverOffsetMs = 0,
  isSignedIn,
  onClose,
  onRequireAuth,
  onSubmitted,
}: TaskSubmissionModalProps) {
  const existing = task.mySubmission;
  const serverNowMs = Date.now() + serverOffsetMs;
  const win = computeTaskWindowState(task, serverNowMs);
  const attemptsUsed = existing?.attemptCount || 0;
  const maxAttempts = Math.max(1, task.maxAttempts || 1);
  const canRetryAfterReject = existing?.status === 'rejected';
  const attemptsExhausted = attemptsUsed >= maxAttempts && !canRetryAfterReject;

  const isLocked =
    existing?.status === 'approved' ||
    (existing?.status === 'submitted' && maxAttempts <= 1) ||
    attemptsExhausted ||
    !win.canSubmit;

  const [submissionText, setSubmissionText] = useState(existing?.submissionText || '');
  const [projectLink, setProjectLink] = useState(existing?.projectLink || '');
  const [githubUrl, setGithubUrl] = useState(existing?.githubUrl || '');
  const [videoUrl, setVideoUrl] = useState(existing?.videoUrl || '');
  const [attachmentName, setAttachmentName] = useState(existing?.attachmentName || '');
  const [attachmentMimeType, setAttachmentMimeType] = useState(existing?.attachmentMimeType || '');
  const [attachmentSizeBytes, setAttachmentSizeBytes] = useState(existing?.attachmentSizeBytes || 0);
  const [attachmentDataUrl, setAttachmentDataUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<SubmitTaskResponse['submission'] | null>(null);

  const allowedCategories = useMemo(
    () => (task.allowedFileTypes?.length ? task.allowedFileTypes : ['pdf', 'image', 'doc', 'zip']),
    [task.allowedFileTypes]
  );

  const acceptAttr = useMemo(() => {
    return ALLOWED_FILE_CATEGORY_OPTIONS.filter((opt) => allowedCategories.includes(opt.key))
      .map((opt) => opt.accept)
      .join(',');
  }, [allowedCategories]);

  const maxKb = Math.min(4096, Math.max(64, task.maxFileSizeKb || 2048));
  const maxLabel = maxKb >= 1024 ? `${(maxKb / 1024).toFixed(1)} MB` : `${maxKb} KB`;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const cat = resolveFileCategoryFromMime(file.type, file.name);
      if (!cat) {
        throw new Error('Unsupported file format. Accepted: PDF, PNG/JPG/WebP, DOC/DOCX/PPT/TXT, ZIP.');
      }
      if (!allowedCategories.includes(cat)) {
        throw new Error(`This task accepts only: ${allowedCategories.map((c) => c.toUpperCase()).join(', ')}.`);
      }

      if (cat === 'image' && file.size > 450 * 1024) {
        const compressed = await compressImageDataUrl(file, {
          maxWidth: 1200,
          maxHeight: 1200,
          maxChars: Math.min(3_000_000, maxKb * 1024),
        });
        setAttachmentName(file.name.slice(0, 120));
        setAttachmentMimeType('image/jpeg');
        setAttachmentSizeBytes(Math.round((compressed.length * 3) / 4));
        setAttachmentDataUrl(compressed);
      } else {
        if (file.size > maxKb * 1024) {
          throw new Error(`File exceeds the ${maxLabel} limit for this task.`);
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not read file.'));
          reader.readAsDataURL(file);
        });
        setAttachmentName(file.name.slice(0, 120));
        setAttachmentMimeType(file.type || 'application/octet-stream');
        setAttachmentSizeBytes(file.size);
        setAttachmentDataUrl(dataUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process file.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireAuth();
      return;
    }
    setError('');
    if (
      !submissionText.trim() &&
      !projectLink.trim() &&
      !githubUrl.trim() &&
      !videoUrl.trim() &&
      !attachmentDataUrl &&
      !existing?.attachmentName
    ) {
      setError('Include a written answer, project/GitHub/video link, or file attachment before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitMissionTask(task.id, {
        submissionText: submissionText.trim(),
        projectLink: projectLink.trim() || undefined,
        githubUrl: githubUrl.trim() || undefined,
        videoUrl: videoUrl.trim() || undefined,
        attachmentName: attachmentName || undefined,
        attachmentMimeType: attachmentMimeType || undefined,
        attachmentDataUrl: attachmentDataUrl || undefined,
      });
      setReceipt(res.submission);
      onSubmitted(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit solution.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadOwnFile = async () => {
    if (!existing?.id) return;
    try {
      await downloadProtectedSubmissionFile(existing.id, existing.attachmentName || 'submission-file');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download file.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mission-modal-title"
    >
      <div className="relative w-full max-w-2xl rounded-2xl border border-cyan-500/25 bg-[#090F22] text-slate-100 shadow-2xl shadow-black/70 overflow-hidden my-8">
        <div className="h-[2.5px] w-full tricolor-hairline" aria-hidden="true" />

        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-white/10">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-[#06B6D4] font-medium">{task.category}</span>
              <span aria-hidden="true">·</span>
              <span>{DIFFICULTY_LABEL_MAP[task.difficulty] || task.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#FF9933] font-semibold">+{task.xpReward} XP</span>
              {task.starReward > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-amber-300 inline-flex items-center gap-0.5 font-semibold">
                    <Star className="w-3 h-3 fill-amber-300" /> +{task.starReward}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                Attempt {Math.min(attemptsUsed, maxAttempts)}/{maxAttempts}
              </span>
            </div>
            <h2 id="mission-modal-title" className="text-xl font-bold text-white leading-tight">
              {task.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 pt-0.5">
              <span>Opens: {formatIstDateTime(win.startAtIso)}</span>
              <span>Due: {formatIstDateTime(win.deadlineAtIso)}</span>
              <LiveCountdown task={task} serverOffsetMs={serverOffsetMs} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon h-9 w-9 shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Submission Confirmation Receipt */}
          {receipt && (
            <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 p-4 space-y-1.5">
              <p className="text-sm font-bold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Submission Confirmed
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-200 font-mono tabular-nums pt-1">
                <div>
                  <span className="text-slate-400 font-sans">Submission ID: </span>
                  <strong className="text-white">{receipt.submissionCode}</strong>
                </div>
                <div>
                  <span className="text-slate-400 font-sans">Received: </span>
                  {receipt.submittedAtIst}
                </div>
              </div>
              {receipt.isLate && (
                <p className="text-xs text-[#FF9933] font-medium pt-0.5">
                  Marked as Late Submission (+{receipt.lateByMinutes} min past deadline) — pending reviewer decision.
                </p>
              )}
            </div>
          )}

          <p className="text-sm text-slate-300 leading-relaxed">{task.description}</p>

          {task.instructions && (
            <div className="rounded-xl border border-white/10 bg-[#0D1530]/80 p-4">
              <p className="text-xs font-semibold text-[#06B6D4] mb-1.5">Task Instructions</p>
              <p className="text-xs sm:text-sm text-slate-300 whitespace-pre-line leading-relaxed">
                {task.instructions}
              </p>
            </div>
          )}

          {/* Reference Attachments from Admin */}
          {task.attachments && task.attachments.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#0D1530]/60 p-3.5 space-y-2">
              <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-[#06B6D4]" /> Reference Materials
              </p>
              <div className="flex flex-wrap gap-2">
                {task.attachments.map((att, idx) =>
                  isSafeHttpUrl(att.url) ? (
                    <a
                      key={`${att.name}-${idx}`}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <ExternalLink className="w-3 h-3 text-[#06B6D4]" />
                      {att.name}
                    </a>
                  ) : null
                )}
              </div>
            </div>
          )}

          {/* Window / Status Banners */}
          {win.state === 'scheduled' && (
            <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 p-4 flex items-start gap-3 text-xs text-sky-200">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This task is scheduled to open on <strong>{formatIstDateTime(win.startAtIso)}</strong>. Early submissions are blocked by the server.
              </span>
            </div>
          )}

          {win.state === 'late_window' && (
            <div className="rounded-xl border border-[#FF9933]/40 bg-[#FF9933]/10 p-4 flex items-start gap-3 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-[#FF9933] shrink-0 mt-0.5" />
              <span>
                The regular deadline passed. Late submission grace period is open until{' '}
                <strong>{formatIstDateTime(win.lateDeadlineAtIso)}</strong>. Your submission will be clearly marked as <strong>Late</strong> for mentor review.
              </span>
            </div>
          )}

          {win.state === 'expired' && existing?.status !== 'approved' && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 flex items-start gap-3 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                The deadline ({formatIstDateTime(win.deadlineAtIso)}) has passed and submissions are automatically closed.
              </span>
            </div>
          )}

          {existing?.status === 'approved' && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-semibold text-emerald-300">
                  Approved · +{existing.xpAwarded} XP
                  {existing.starsAwarded ? ` · +${existing.starsAwarded}★` : ''}
                  {typeof existing.marksAwarded === 'number' ? ` · Score: ${existing.marksAwarded}/${existing.maxMarks || 100}` : ''}
                </p>
                {existing.submissionCode && (
                  <p className="text-[11px] font-mono text-slate-300">Receipt ID: {existing.submissionCode}</p>
                )}
                {existing.reviewFeedback && <p className="text-xs text-slate-300">{existing.reviewFeedback}</p>}
              </div>
            </div>
          )}

          {existing?.status === 'submitted' && !receipt && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-amber-200 text-sm">
                  Submitted &amp; awaiting evaluation
                  {existing.isLate ? ' (Late Submission)' : ''}
                </p>
                <p className="font-mono text-slate-300">
                  ID: {existing.submissionCode || `NVRS-${existing.id}`} · {formatIstDateTime(existing.submittedAt)}
                </p>
                {maxAttempts > 1 && attemptsUsed < maxAttempts && (
                  <p className="text-slate-300">Multiple attempts enabled ({attemptsUsed}/{maxAttempts} used).</p>
                )}
              </div>
            </div>
          )}

          {existing?.status === 'rejected' && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-rose-300">Revision requested</p>
                <p className="text-xs text-slate-200 mt-1">
                  {existing.reviewFeedback || 'Please update your solution and resubmit.'}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {!isSignedIn ? (
            <div className="rounded-xl border border-[#FF9933]/35 bg-[#FF9933]/10 p-5 text-center space-y-3">
              <p className="text-sm text-slate-200">
                Sign in with your verified student account to submit your work and earn XP &amp; rank stars.
              </p>
              <button type="button" onClick={onRequireAuth} className="btn-primary px-6 py-2.5 text-sm">
                Sign In to Submit
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Written Answer / Solution Summary
                </label>
                <textarea
                  rows={4}
                  maxLength={5000}
                  disabled={isLocked}
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  placeholder="Describe your approach, calculations, design rationale, or findings..."
                  className="w-full rounded-xl border border-white/15 bg-[#060A18] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 disabled:opacity-65 focus:border-[#06B6D4] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#06B6D4]" />
                    Project Link
                  </label>
                  <input
                    type="url"
                    disabled={isLocked}
                    value={projectLink}
                    onChange={(e) => setProjectLink(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-white/15 bg-[#060A18] px-3 py-2 text-xs text-white placeholder:text-slate-500 disabled:opacity-65 focus:border-[#06B6D4] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                    <Github className="w-3.5 h-3.5 text-slate-200" />
                    GitHub Link
                  </label>
                  <input
                    type="url"
                    disabled={isLocked}
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full rounded-xl border border-white/15 bg-[#060A18] px-3 py-2 text-xs text-white placeholder:text-slate-500 disabled:opacity-65 focus:border-[#06B6D4] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                    <Video className="w-3.5 h-3.5 text-[#FF9933]" />
                    Video Link
                  </label>
                  <input
                    type="url"
                    disabled={isLocked}
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://youtube.com/..."
                    className="w-full rounded-xl border border-white/15 bg-[#060A18] px-3 py-2 text-xs text-white placeholder:text-slate-500 disabled:opacity-65 focus:border-[#06B6D4] focus:outline-none"
                  />
                </div>
              </div>

              {!isLocked && (
                <div className="rounded-xl border border-dashed border-white/20 bg-[#060A18]/80 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      Upload Proof File ({allowedCategories.map((c) => c.toUpperCase()).join(', ')})
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {attachmentName
                        ? `Ready: ${attachmentName}${attachmentSizeBytes ? ` (${Math.round(attachmentSizeBytes / 1024)} KB)` : ''}`
                        : `Max ${maxLabel} · Stored securely with authenticated access`}
                    </p>
                  </div>
                  <label className="btn-mission-cyan px-4 py-2 text-xs cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {uploading ? 'Processing...' : 'Choose File'}
                    <input
                      type="file"
                      accept={acceptAttr}
                      className="hidden"
                      disabled={uploading}
                      onChange={handleFileChange}
                    />
                  </label>
                </div>
              )}

              {existing?.hasProtectedFile && existing.attachmentName && (
                <button
                  type="button"
                  onClick={handleDownloadOwnFile}
                  className="btn-secondary px-3.5 py-1.5 text-xs"
                >
                  <Download className="w-3.5 h-3.5 text-[#10B981]" />
                  Download my uploaded file ({existing.attachmentName})
                </button>
              )}

              {attachmentDataUrl && attachmentMimeType.startsWith('image/') && (
                <div className="rounded-xl overflow-hidden border border-white/10 max-h-48 bg-black/40">
                  <img
                    src={attachmentDataUrl}
                    alt="Submission preview"
                    className="w-full h-44 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}

              {/* Attempt History */}
              {task.submissionHistory && task.submissionHistory.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-[#060A18]/60 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#06B6D4]" /> Submission History
                  </p>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto text-[11px] font-mono tabular-nums">
                    {task.submissionHistory.map((h) => (
                      <div key={`${h.attemptNumber}-${h.submittedAt}`} className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                        <span>
                          Attempt #{h.attemptNumber} · <span className="text-slate-200">{h.submissionCode}</span>
                          {h.isLate ? <span className="text-[#FF9933] ml-1">[Late +{h.lateByMinutes}m]</span> : null}
                        </span>
                        <span>{formatIstDateTime(h.submittedAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Server clock (IST) &amp; duplicate-reward verified
                </span>

                <div className="flex items-center gap-2.5">
                  <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs">
                    Close
                  </button>
                  {!isLocked && (
                    <button
                      type="submit"
                      disabled={submitting || uploading}
                      className={win.isLateWindow ? 'btn-accent px-5 py-2 text-xs' : 'btn-mission-green px-5 py-2 text-xs'}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {submitting
                        ? 'Submitting...'
                        : win.isLateWindow
                        ? 'Submit Late (Grace Window)'
                        : existing?.status === 'rejected'
                        ? 'Resubmit Solution'
                        : 'Submit Task'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
