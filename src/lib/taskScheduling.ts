export const ACADEMIC_YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Postgraduate',
] as const;

export const SEMESTER_OPTIONS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
] as const;

export const SCHEDULE_MODE_OPTIONS = [
  { key: 'once', label: 'One-Time Scheduled' },
  { key: 'daily', label: 'Recurring Daily' },
  { key: 'weekly', label: 'Weekly Challenge' },
  { key: 'monthly', label: 'Monthly Challenge' },
  { key: 'emergency', label: 'Emergency Special' },
] as const;

export type ScheduleMode = (typeof SCHEDULE_MODE_OPTIONS)[number]['key'];

export const TARGET_SCOPE_OPTIONS = [
  { key: 'all', label: 'All Students (Common)' },
  { key: 'branch', label: 'Selected Branches' },
  { key: 'college', label: 'Selected Colleges' },
  { key: 'year', label: 'Selected Academic Years' },
  { key: 'semester', label: 'Selected Semesters' },
  { key: 'group', label: 'Specific Student Groups' },
  { key: 'student', label: 'Individual Students' },
  { key: 'combined', label: 'Combined Smart Targeting' },
] as const;

export type TargetScope = (typeof TARGET_SCOPE_OPTIONS)[number]['key'];

export const ALLOWED_FILE_CATEGORY_OPTIONS = [
  { key: 'pdf', label: 'PDF (.pdf)', accept: '.pdf,application/pdf' },
  { key: 'image', label: 'Images (.png, .jpg, .webp)', accept: 'image/png,image/jpeg,image/webp' },
  {
    key: 'doc',
    label: 'Documents (.doc, .docx, .txt, .pptx)',
    accept: '.doc,.docx,.txt,.ppt,.pptx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain',
  },
  { key: 'zip', label: 'Archive (.zip)', accept: '.zip,application/zip,application/x-zip-compressed' },
] as const;

export type AllowedFileCategory = (typeof ALLOWED_FILE_CATEGORY_OPTIONS)[number]['key'];

export const DEFAULT_BRANCH_DEFINITIONS = [
  {
    code: 'CSE',
    name: 'Computer Science Engineering (CSE)',
    shortName: 'CSE',
    description: 'Coding, Algorithms, Web Development, Databases & Systems.',
    colorHex: '#06B6D4',
    aliases: ['cse', 'computer science', 'computer engineering', 'cs', 'b.tech cse', 'comp sci'],
  },
  {
    code: 'IT',
    name: 'Information Technology (IT)',
    shortName: 'IT',
    description: 'Software Engineering, Cloud, Networking & Information Systems.',
    colorHex: '#38BDF8',
    aliases: ['it', 'information technology', 'info tech', 'b.tech it'],
  },
  {
    code: 'AIML',
    name: 'Artificial Intelligence & Machine Learning (AI/ML)',
    shortName: 'AI/ML',
    description: 'AI Agents, Machine Learning, Data Science & Computer Vision.',
    colorHex: '#8B5CF6',
    aliases: ['ai/ml', 'aiml', 'ai', 'ml', 'artificial intelligence', 'data science', 'machine learning', 'aids', 'ai & ds'],
  },
  {
    code: 'ME',
    name: 'Mechanical Engineering',
    shortName: 'Mechanical',
    description: 'CAD Design, Machine Design, Robotics & Manufacturing.',
    colorHex: '#FF9933',
    aliases: ['me', 'mechanical', 'mechanical engineering', 'mech', 'robotics', 'automobile'],
  },
  {
    code: 'CE',
    name: 'Civil Engineering',
    shortName: 'Civil',
    description: 'Structural Design, Surveying, Construction & Smart Cities.',
    colorHex: '#10B981',
    aliases: ['ce', 'civil', 'civil engineering', 'architecture', 'structural'],
  },
  {
    code: 'EE',
    name: 'Electrical Engineering',
    shortName: 'Electrical',
    description: 'Electrical Machines, Power Systems, Control & Renewable Energy.',
    colorHex: '#F59E0B',
    aliases: ['ee', 'eee', 'electrical', 'electrical engineering', 'power'],
  },
  {
    code: 'ECE',
    name: 'Electronics & Communication Engineering (ECE)',
    shortName: 'ECE',
    description: 'Circuit Design, Embedded Systems, IoT, VLSI & Signal Processing.',
    colorHex: '#22D3EE',
    aliases: ['ece', 'electronics', 'electronics & communication', 'entc', 'iot', 'vlsi'],
  },
  {
    code: 'MBA_BBA',
    name: 'Business Administration (MBA/BBA)',
    shortName: 'MBA/BBA',
    description: 'Business Strategy, Marketing, Entrepreneurship & Startup Challenges.',
    colorHex: '#F43F5E',
    aliases: ['mba', 'bba', 'management', 'business', 'business administration', 'commerce', 'entrepreneurship'],
  },
] as const;

export type TaskWindowState =
  | 'draft'
  | 'paused'
  | 'scheduled'
  | 'active'
  | 'late_window'
  | 'expired';

export interface BranchDefLike {
  code: string;
  name: string;
  shortName?: string;
  aliases?: string[];
}

export interface TaskScheduleLike {
  lifecycleStatus?: string | null;
  isActive?: boolean | null;
  startDate?: string | null;
  startTimeIst?: string | null;
  deadlineDate?: string | null;
  deadlineTimeIst?: string | null;
  startAt?: Date | string | null;
  deadlineAt?: Date | string | null;
  allowLateSubmission?: boolean | null;
  lateGraceMinutes?: number | null;
}

export interface TaskWindowResult {
  state: TaskWindowState;
  startAtIso: string | null;
  deadlineAtIso: string | null;
  lateDeadlineAtIso: string | null;
  secondsUntilStart: number;
  secondsUntilDeadline: number;
  secondsUntilLateClose: number;
  isLateWindow: boolean;
  canSubmit: boolean;
}

export function normalizeTimeStr(raw: string | null | undefined, fallback: string): string {
  const s = String(raw || '').trim();
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
  return m ? `${m[1]}:${m[2]}` : fallback;
}

/**
 * Converts an Asia/Kolkata (IST, UTC+05:30) calendar date (YYYY-MM-DD) and time (HH:mm)
 * into a precise UTC Date object without ever trusting the host machine's local timezone.
 */
export function istDateTimeToUtcDate(dateStr: string | null | undefined, timeStr: string | null | undefined, fallbackTime = '00:00'): Date | null {
  const d = String(dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const t = normalizeTimeStr(timeStr, fallbackTime);
  const parsed = new Date(`${d}T${t}:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatIstDateTime(input: Date | string | null | undefined): string {
  if (!input) return '—';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })} IST`;
}

export function formatCountdownDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (days > 0) return `${days}d ${hours}h ${String(mins).padStart(2, '0')}m`;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, '0')}m ${String(remSec).padStart(2, '0')}s`;
  return `${String(mins).padStart(2, '0')}m ${String(remSec).padStart(2, '0')}s`;
}

export function computeTaskWindowState(task: TaskScheduleLike, nowMs = Date.now()): TaskWindowResult {
  const startDateObj =
    (task.startAt ? new Date(task.startAt) : null) ||
    istDateTimeToUtcDate(task.startDate, task.startTimeIst, '00:00');
  const deadlineDateObj =
    (task.deadlineAt ? new Date(task.deadlineAt) : null) ||
    istDateTimeToUtcDate(task.deadlineDate, task.deadlineTimeIst, '23:59');

  const startMs = startDateObj && !Number.isNaN(startDateObj.getTime()) ? startDateObj.getTime() : null;
  const deadlineMs = deadlineDateObj && !Number.isNaN(deadlineDateObj.getTime()) ? deadlineDateObj.getTime() : null;
  const graceMs = task.allowLateSubmission ? Math.max(0, Number(task.lateGraceMinutes || 0)) * 60 * 1000 : 0;
  const lateDeadlineMs = deadlineMs !== null ? deadlineMs + graceMs : null;

  const startAtIso = startMs !== null ? new Date(startMs).toISOString() : null;
  const deadlineAtIso = deadlineMs !== null ? new Date(deadlineMs).toISOString() : null;
  const lateDeadlineAtIso = lateDeadlineMs !== null ? new Date(lateDeadlineMs).toISOString() : null;

  const secondsUntilStart = startMs !== null ? Math.max(0, Math.ceil((startMs - nowMs) / 1000)) : 0;
  const secondsUntilDeadline = deadlineMs !== null ? Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000)) : 0;
  const secondsUntilLateClose = lateDeadlineMs !== null ? Math.max(0, Math.ceil((lateDeadlineMs - nowMs) / 1000)) : 0;

  if (task.lifecycleStatus === 'draft') {
    return {
      state: 'draft',
      startAtIso,
      deadlineAtIso,
      lateDeadlineAtIso,
      secondsUntilStart,
      secondsUntilDeadline,
      secondsUntilLateClose,
      isLateWindow: false,
      canSubmit: false,
    };
  }

  if (task.lifecycleStatus === 'paused' || task.isActive === false) {
    return {
      state: 'paused',
      startAtIso,
      deadlineAtIso,
      lateDeadlineAtIso,
      secondsUntilStart,
      secondsUntilDeadline,
      secondsUntilLateClose,
      isLateWindow: false,
      canSubmit: false,
    };
  }

  if (startMs !== null && nowMs < startMs) {
    return {
      state: 'scheduled',
      startAtIso,
      deadlineAtIso,
      lateDeadlineAtIso,
      secondsUntilStart,
      secondsUntilDeadline,
      secondsUntilLateClose,
      isLateWindow: false,
      canSubmit: false,
    };
  }

  if (deadlineMs !== null && nowMs > deadlineMs) {
    if (task.allowLateSubmission && lateDeadlineMs !== null && nowMs <= lateDeadlineMs) {
      return {
        state: 'late_window',
        startAtIso,
        deadlineAtIso,
        lateDeadlineAtIso,
        secondsUntilStart: 0,
        secondsUntilDeadline: 0,
        secondsUntilLateClose,
        isLateWindow: true,
        canSubmit: true,
      };
    }
    return {
      state: 'expired',
      startAtIso,
      deadlineAtIso,
      lateDeadlineAtIso,
      secondsUntilStart: 0,
      secondsUntilDeadline: 0,
      secondsUntilLateClose: 0,
      isLateWindow: false,
      canSubmit: false,
    };
  }

  return {
    state: 'active',
    startAtIso,
    deadlineAtIso,
    lateDeadlineAtIso,
    secondsUntilStart: 0,
    secondsUntilDeadline,
    secondsUntilLateClose,
    isLateWindow: false,
    canSubmit: true,
  };
}

/**
 * Matches a student's free-text branch name (e.g. "B.Tech CSE", "Computer Science")
 * against target branch codes or names (e.g. ["CSE", "Artificial Intelligence & Machine Learning (AI/ML)"]).
 */
export function matchStudentBranch(
  studentBranchRaw: string | null | undefined,
  targets: string[],
  branchDefs: BranchDefLike[] = []
): boolean {
  const s = String(studentBranchRaw || '').trim().toLowerCase();
  if (!s || targets.length === 0) return false;

  // Build synonym set for the student's registered branch
  const studentTokens = new Set<string>([s]);
  for (const def of branchDefs) {
    const code = def.code.toLowerCase();
    const name = def.name.toLowerCase();
    const shortName = (def.shortName || '').toLowerCase();
    const aliases = (def.aliases || []).map((a) => a.toLowerCase());
    const allTerms = [code, name, shortName, ...aliases].filter(Boolean);
    if (allTerms.some((term) => s === term || (term.length >= 3 && s.includes(term)) || (s.length >= 3 && term.includes(s)))) {
      studentTokens.add(code);
      studentTokens.add(name);
      if (shortName) studentTokens.add(shortName);
      aliases.forEach((a) => studentTokens.add(a));
    }
  }

  return targets.some((targetRaw) => {
    const t = String(targetRaw || '').trim().toLowerCase();
    if (!t) return false;
    if (studentTokens.has(t)) return true;
    for (const def of branchDefs) {
      const code = def.code.toLowerCase();
      const name = def.name.toLowerCase();
      const shortName = (def.shortName || '').toLowerCase();
      const aliases = (def.aliases || []).map((a) => a.toLowerCase());
      if (t === code || t === name || t === shortName || aliases.includes(t)) {
        if (studentTokens.has(code) || studentTokens.has(name)) return true;
      }
    }
    return (t.length >= 3 && s.includes(t)) || (s.length >= 3 && t.includes(s));
  });
}

export interface StudentEligibilityProfile {
  uid: string;
  branch?: string | null;
  collegeId?: number | null;
  yearOfStudy?: string | null;
  semester?: string | null;
}

export interface TaskTargetCriteria {
  targetScope: string;
  targetBranches: string[];
  targetCollegeIds: number[];
  targetYears: string[];
  targetSemesters: string[];
  targetStudentUids: string[];
  targetGroupIds: number[];
}

export function isTaskEligibleForStudent(
  task: TaskTargetCriteria,
  student: StudentEligibilityProfile | null,
  studentGroupIds: Set<number>,
  branchDefs: BranchDefLike[] = []
): { eligible: boolean; personalized: boolean } {
  const scope = task.targetScope || 'all';
  if (scope === 'all') return { eligible: true, personalized: false };
  if (!student) return { eligible: false, personalized: false };

  const matchBranch =
    task.targetBranches.length === 0 || matchStudentBranch(student.branch, task.targetBranches, branchDefs);
  const matchCollege =
    task.targetCollegeIds.length === 0 || Boolean(student.collegeId && task.targetCollegeIds.includes(student.collegeId));
  const matchYear =
    task.targetYears.length === 0 ||
    Boolean(
      student.yearOfStudy &&
        task.targetYears.some((y) => y.toLowerCase() === student.yearOfStudy!.toLowerCase())
    );
  const matchSemester =
    task.targetSemesters.length === 0 ||
    Boolean(
      student.semester &&
        task.targetSemesters.some((sem) => sem.toLowerCase() === student.semester!.toLowerCase())
    );
  const matchStudent =
    task.targetStudentUids.length === 0 || task.targetStudentUids.includes(student.uid);
  const matchGroup =
    task.targetGroupIds.length === 0 || task.targetGroupIds.some((gid) => studentGroupIds.has(gid));

  switch (scope) {
    case 'branch':
      return { eligible: matchBranch, personalized: matchBranch };
    case 'college':
      return { eligible: matchCollege, personalized: matchCollege };
    case 'year':
      return { eligible: matchYear, personalized: matchYear };
    case 'semester':
      return { eligible: matchSemester, personalized: matchSemester };
    case 'student':
      return { eligible: matchStudent, personalized: matchStudent };
    case 'group':
      return { eligible: matchGroup, personalized: matchGroup };
    case 'combined': {
      const ok = matchBranch && matchCollege && matchYear && matchSemester && matchStudent && matchGroup;
      return { eligible: ok, personalized: ok };
    }
    default:
      return { eligible: true, personalized: false };
  }
}

export function resolveFileCategoryFromMime(mimeType: string, fileName: string): AllowedFileCategory | null {
  const mime = String(mimeType || '').toLowerCase();
  const ext = String(fileName || '').toLowerCase().split('.').pop() || '';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (['image/png', 'image/jpeg', 'image/webp'].includes(mime) || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    return 'image';
  }
  if (
    mime === 'application/zip' ||
    mime === 'application/x-zip-compressed' ||
    ext === 'zip'
  ) {
    return 'zip';
  }
  if (
    [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
    ].includes(mime) ||
    ['doc', 'docx', 'txt', 'ppt', 'pptx'].includes(ext)
  ) {
    return 'doc';
  }
  return null;
}
