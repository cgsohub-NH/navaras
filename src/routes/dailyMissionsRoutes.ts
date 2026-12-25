import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  academicBranches,
  competitionEntries,
  dailyTaskSubmissions,
  dailyTasks,
  digitalBadges,
  missionNotifications,
  notificationPreferences,
  partnerColleges,
  platformUsers,
  studentProjects,
  studentStarLedger,
  studentStreaks,
  studentSubmissionHistory,
  studentXpLedger,
  taskStudentGroups,
  userBadges,
} from '../db/schema.ts';
import { computeRankFromXp } from '../lib/rankSystem.ts';
import { safeJsonArray, sanitizeExternalUrl, sanitizeStringArray, sanitizeText } from '../db/platformService.ts';
import { writeAuditLog } from '../db/service.ts';
import { hasPermission, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  DIFFICULTY_XP_MAP,
  MISSION_CATEGORIES,
  MISSION_DIFFICULTIES,
  STREAK_MILESTONES,
  WEEKLY_SPECIALS,
  csvEscape,
  getRankFromXp,
  getTodayIstKey,
  getWeekdayKeyIst,
  type MissionDifficulty,
} from '../lib/dailyMissionsConstants.ts';
import {
  DEFAULT_BRANCH_DEFINITIONS,
  computeTaskWindowState,
  formatIstDateTime,
  isTaskEligibleForStudent,
  istDateTimeToUtcDate,
  matchStudentBranch,
  normalizeTimeStr,
  type BranchDefLike,
} from '../lib/taskScheduling.ts';
import { resolveProtectedSubmissionPath, saveProtectedSubmissionFile } from '../lib/submissionStorage.ts';

function parseJsonArray<T>(raw: string | null | undefined): T[] {
  return safeJsonArray(raw) as T[];
}

export const dailyMissionsRouter = express.Router();

const MISSION_ADMIN_ROLES = new Set([
  'super_admin',
  'admin',
  'college_admin',
  'faculty_coordinator',
  'innovation_coordinator',
]);

const MISSION_REVIEWER_ROLES = new Set([
  ...MISSION_ADMIN_ROLES,
  'mentor',
  'core_team',
  'technical_team',
]);

const VALID_SCOPES = new Set(['all', 'branch', 'college', 'year', 'semester', 'student', 'group', 'combined']);
const VALID_SCHEDULE_MODES = new Set(['once', 'daily', 'weekly', 'monthly', 'emergency']);
const VALID_LIFECYCLE = new Set(['draft', 'scheduled', 'published', 'paused', 'expired']);
const VALID_FILE_CATEGORIES = new Set(['pdf', 'image', 'doc', 'zip']);

function canManageTasks(actor: AuthRequest['platformUser']): boolean {
  if (!actor || actor.accountStatus !== 'active') return false;
  return MISSION_ADMIN_ROLES.has(actor.roleKey) || hasPermission(actor, 'manage_daily_tasks');
}

function canReviewSubmissions(actor: AuthRequest['platformUser']): boolean {
  if (!actor || actor.accountStatus !== 'active') return false;
  return MISSION_REVIEWER_ROLES.has(actor.roleKey) || hasPermission(actor, 'review_task_submissions');
}

function isGlobalAdmin(actor: AuthRequest['platformUser']): boolean {
  return Boolean(actor && (actor.roleKey === 'super_admin' || actor.roleKey === 'admin'));
}

function isValidDifficulty(val: string): val is MissionDifficulty {
  return (MISSION_DIFFICULTIES as readonly string[]).includes(val);
}

function parseDateDiffDays(olderKey: string, newerKey: string): number {
  const a = new Date(`${olderKey}T00:00:00Z`).getTime();
  const b = new Date(`${newerKey}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

function addDaysKey(baseKey: string, delta: number): string {
  const d = new Date(`${baseKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function generateSubmissionCode(subId: number): string {
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `NVRS-${String(subId).padStart(5, '0')}-${suffix}`;
}

interface TaskAttachmentRef {
  name: string;
  url: string;
  type?: string;
}

function sanitizeTaskAttachments(raw: unknown): TaskAttachmentRef[] {
  if (!Array.isArray(raw)) return [];
  const out: TaskAttachmentRef[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = sanitizeText(obj.name, 120);
    const url = sanitizeExternalUrl(obj.url);
    if (name && url) {
      out.push({ name, url, type: sanitizeText(obj.type, 40) || 'resource' });
    }
  }
  return out;
}

function serializeBranch(row: typeof academicBranches.$inferSelect) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.shortName || row.code,
    description: row.description,
    colorHex: row.colorHex,
    aliases: parseJsonArray<string>(row.aliasesJson),
    isActive: row.isActive,
    isSystemDefault: row.isSystemDefault,
    createdAt: row.createdAt,
  };
}

function serializeGroup(row: typeof taskStudentGroups.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    branchCode: row.branchCode,
    collegeId: row.collegeId,
    memberUids: parseJsonArray<string>(row.memberUidsJson),
    createdByName: row.createdByName,
    createdAt: row.createdAt,
  };
}

function serializeTask(row: typeof dailyTasks.$inferSelect, nowMs = Date.now()) {
  const win = computeTaskWindowState(row, nowMs);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    category: row.category,
    difficulty: row.difficulty,
    xpReward: row.xpReward,
    starReward: row.starReward || 0,
    maxAttempts: Math.max(1, row.maxAttempts || 1),
    taskType: row.taskType,
    scheduleMode: row.scheduleMode || 'daily',
    weeklyDayKey: row.weeklyDayKey,
    targetScope: row.targetScope,
    targetBranches: parseJsonArray<string>(row.targetBranchesJson),
    targetCollegeIds: parseJsonArray<number>(row.targetCollegeIdsJson).map(Number),
    targetYears: parseJsonArray<string>(row.targetYearsJson),
    targetSemesters: parseJsonArray<string>(row.targetSemestersJson),
    targetStudentUids: parseJsonArray<string>(row.targetStudentUidsJson),
    targetGroupIds: parseJsonArray<number>(row.targetGroupIdsJson).map(Number),
    targetSkills: parseJsonArray<string>(row.targetSkillsJson),
    submissionTypes: parseJsonArray<string>(row.submissionTypesJson),
    allowedFileTypes: parseJsonArray<string>(row.allowedFileTypesJson),
    maxFileSizeKb: row.maxFileSizeKb || 2048,
    attachments: parseJsonArray<TaskAttachmentRef>(row.attachmentsJson),
    startDate: row.startDate,
    startTimeIst: row.startTimeIst || '00:00',
    deadlineDate: row.deadlineDate,
    deadlineTimeIst: row.deadlineTimeIst || '23:59',
    startAtIso: win.startAtIso,
    deadlineAtIso: win.deadlineAtIso,
    lateDeadlineAtIso: win.lateDeadlineAtIso,
    allowLateSubmission: Boolean(row.allowLateSubmission),
    lateGraceMinutes: row.lateGraceMinutes || 0,
    lifecycleStatus: row.lifecycleStatus || (row.isActive ? 'published' : 'paused'),
    windowState: win.state,
    secondsUntilStart: win.secondsUntilStart,
    secondsUntilDeadline: win.secondsUntilDeadline,
    secondsUntilLateClose: win.secondsUntilLateClose,
    isLateWindow: win.isLateWindow,
    canSubmitNow: win.canSubmit,
    isActive: row.isActive,
    isFeatured: row.isFeatured,
    submissionsCount: row.submissionsCount,
    approvalsCount: row.approvalsCount,
    createdByUid: row.createdByUid,
    createdByName: row.createdByName,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

let seededOnce = false;
async function loadBranchDefs(): Promise<BranchDefLike[]> {
  const rows = await db.select().from(academicBranches).where(eq(academicBranches.isActive, true));
  return rows.map((r) => ({
    code: r.code,
    name: r.name,
    shortName: r.shortName || r.code,
    aliases: parseJsonArray<string>(r.aliasesJson),
  }));
}

async function ensureMissionCatalogSeeded() {
  if (seededOnce) return;
  try {
    // 1. Seed default academic branches idempotently
    for (const br of DEFAULT_BRANCH_DEFINITIONS) {
      await db
        .insert(academicBranches)
        .values({
          code: br.code,
          name: br.name,
          shortName: br.shortName,
          description: br.description,
          colorHex: br.colorHex,
          aliasesJson: JSON.stringify(br.aliases),
          isActive: true,
          isSystemDefault: true,
          createdByUid: 'system',
        })
        .onConflictDoNothing({ target: academicBranches.code });
    }

    // 2. Seed streak & engagement achievement badges idempotently
    const starterBadges = [
      ...STREAK_MILESTONES.map((m) => ({
        code: m.code,
        title: m.badge,
        description: m.description,
        category: 'Streak',
        iconKey: 'flame',
        colorHex: m.color,
        xpBonus: m.xpBonus,
        criteriaText: `${m.days}-day daily streak`,
        active: true,
      })),
      {
        code: 'FIRST_MISSION',
        title: 'First Mission Cleared',
        description: 'Had your very first NAVARAS daily mission approved by a reviewer.',
        category: 'Daily Missions',
        iconKey: 'rocket',
        colorHex: '#06B6D4',
        xpBonus: 15,
        criteriaText: '1 approved daily mission',
        active: true,
      },
      {
        code: 'TEN_MISSIONS',
        title: 'Mission Specialist',
        description: 'Completed and earned approval on 10 innovation missions.',
        category: 'Daily Missions',
        iconKey: 'target',
        colorHex: '#FF9933',
        xpBonus: 50,
        criteriaText: '10 approved daily missions',
        active: true,
      },
      {
        code: 'WEEKLY_CHAMP',
        title: 'Sunday Champion',
        description: 'Completed a flagship Weekly Championship challenge.',
        category: 'Challenge',
        iconKey: 'trophy',
        colorHex: '#10B981',
        xpBonus: 40,
        criteriaText: 'Complete 1 Weekly Challenge',
        active: true,
      },
    ];

    for (const b of starterBadges) {
      await db.insert(digitalBadges).values(b).onConflictDoNothing({ target: digitalBadges.code });
    }

    // 3. Seed Daily Missions, Branch-Specific Examples & Weekly Specials if empty
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(dailyTasks);

    if (count === 0) {
      const today = getTodayIstKey();
      const nextWeek = addDaysKey(today, 7);
      const nextMonth = addDaysKey(today, 30);

      const seeds = [
        {
          title: 'Campus Friction Spotter',
          description: 'Identify one real inefficiency on your campus or neighborhood and frame a clear problem statement with a practical solution concept.',
          instructions: '1. State the exact problem and who faces it.\n2. Share 2 quick observations or proof points.\n3. Propose a feasible MVP concept in under 200 words.',
          category: 'Innovation Challenge',
          difficulty: 'Beginner',
          xpReward: 10,
          starReward: 1,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'all',
          targetBranchesJson: '[]',
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: true,
          allowLateSubmission: true,
          lateGraceMinutes: 180,
        },
        {
          title: '60-Second Concept Pitch',
          description: 'Record or script a crisp 60-second elevator pitch explaining your current project or favorite engineering idea to a non-technical judge.',
          instructions: 'Cover Hook → Problem → Solution → Impact → Ask. Submit either a video link (YouTube/Drive/Loom) or a structured script.',
          category: 'Communication Challenge',
          difficulty: 'Beginner',
          xpReward: 10,
          starReward: 1,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'all',
          targetBranchesJson: '[]',
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: false,
          allowLateSubmission: true,
          lateGraceMinutes: 120,
        },
        {
          title: 'Quick Knowledge Quiz: India Tech Stack',
          description: 'Answer 3 rapid questions covering UPI architecture, ONDC open protocols, and IndiaAI public compute initiatives.',
          instructions: '1. Explain one key layer of UPI interoperability.\n2. Name one real benefit of ONDC for small sellers.\n3. Suggest one campus app that can plug into Digital Public Infrastructure.',
          category: 'Knowledge Quiz',
          difficulty: 'Intermediate',
          xpReward: 20,
          starReward: 1,
          maxAttempts: 1,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'all',
          targetBranchesJson: '[]',
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: false,
          allowLateSubmission: false,
          lateGraceMinutes: 0,
        },
        {
          title: 'Cross-Branch Team Micro-Sprint',
          description: 'Pair with at least one peer from another branch and sketch a joint product workflow combining your disciplines.',
          instructions: 'Mention both team members, your combined idea, role split, and attach a quick diagram or link.',
          category: 'Teamwork Challenge',
          difficulty: 'Intermediate',
          xpReward: 20,
          starReward: 2,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'all',
          targetBranchesJson: '[]',
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: false,
          allowLateSubmission: true,
          lateGraceMinutes: 240,
        },
        // Branch-Specific Challenges across core engineering & management disciplines
        {
          title: 'Smart Rate Limiter & API Challenge',
          description: 'Build a clean sliding-window or token-bucket rate limiter function in TypeScript, Python, or Go and share unit test cases.',
          instructions: 'Submit a GitHub/Gist link or ZIP code archive + sample output demonstrating burst blocking and window reset.',
          category: 'Coding Challenge',
          difficulty: 'Advanced',
          xpReward: 40,
          starReward: 2,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'branch',
          targetBranchesJson: JSON.stringify(['CSE', 'IT', 'AIML']),
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: true,
          allowLateSubmission: true,
          lateGraceMinutes: 180,
        },
        {
          title: 'Compact Solar Mount CAD Sketch',
          description: 'Design a lightweight foldable solar-panel bracket suitable for rooftop student microgrids with approximate material spec.',
          instructions: 'Upload a PDF/DOC/image export of your CAD or dimensioned sketch along with mass and angle adjustment notes.',
          category: 'Practical Engineering Challenge',
          difficulty: 'Advanced',
          xpReward: 40,
          starReward: 2,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'branch',
          targetBranchesJson: JSON.stringify(['ME']),
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: false,
          allowLateSubmission: true,
          lateGraceMinutes: 180,
        },
        {
          title: 'ESP32 Low-Power Sensor Circuit Plan',
          description: 'Create a schematic and battery-life budget for an IoT soil-moisture node waking every 15 minutes over deep sleep.',
          instructions: 'Attach a circuit schematic image/PDF or Wokwi link plus standby/active current calculation.',
          category: 'Practical Engineering Challenge',
          difficulty: 'Advanced',
          xpReward: 40,
          starReward: 2,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'branch',
          targetBranchesJson: JSON.stringify(['EE', 'ECE']),
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: false,
          allowLateSubmission: true,
          lateGraceMinutes: 180,
        },
        {
          title: 'Rainwater Harvesting Structure Blueprint',
          description: 'Propose a modular rooftop rainwater recharge pit layout for a 10,000 sq.ft. academic block.',
          instructions: 'Submit runoff calculation assumptions, filtration layers, and a clean cross-section PDF/image.',
          category: 'Practical Engineering Challenge',
          difficulty: 'Advanced',
          xpReward: 40,
          starReward: 2,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'branch',
          targetBranchesJson: JSON.stringify(['CE']),
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: false,
          allowLateSubmission: true,
          lateGraceMinutes: 180,
        },
        {
          title: 'Campus Micro-Startup Lean Canvas',
          description: 'Complete a 1-page Lean Canvas for a student-led service solving a recurring hostel, dining, or placement challenge.',
          instructions: 'Include Problem, Early Adopters, Revenue Model, Cost Structure, and First 50 Users acquisition plan.',
          category: 'Startup Challenge',
          difficulty: 'Intermediate',
          xpReward: 20,
          starReward: 2,
          maxAttempts: 2,
          taskType: 'daily',
          scheduleMode: 'daily',
          weeklyDayKey: '',
          targetScope: 'branch',
          targetBranchesJson: JSON.stringify(['MBA_BBA']),
          startDate: today,
          deadlineDate: nextWeek,
          isFeatured: false,
          allowLateSubmission: true,
          lateGraceMinutes: 180,
        },
        // Weekly Championship
        {
          title: 'Weekly Championship: Build for Bharat Finale',
          description: 'Combine technical execution, storytelling, and real-world impact into one flagship weekend innovation submission.',
          instructions: 'Include problem proof, working prototype link, 90-second demo video, and deployment feasibility summary.',
          category: 'Innovation Challenge',
          difficulty: 'Weekly',
          xpReward: 150,
          starReward: 5,
          maxAttempts: 3,
          taskType: 'weekly',
          scheduleMode: 'weekly',
          weeklyDayKey: 'sunday',
          targetScope: 'all',
          targetBranchesJson: '[]',
          startDate: today,
          deadlineDate: nextMonth,
          isFeatured: true,
          allowLateSubmission: true,
          lateGraceMinutes: 360,
        },
      ];

      await db.insert(dailyTasks).values(
        seeds.map((s) => ({
          ...s,
          startTimeIst: '00:00',
          deadlineTimeIst: '23:59',
          startAt: istDateTimeToUtcDate(s.startDate, '00:00', '00:00'),
          deadlineAt: istDateTimeToUtcDate(s.deadlineDate, '23:59', '23:59'),
          lifecycleStatus: 'published',
          submissionTypesJson: JSON.stringify(['text', 'link', 'github', 'image', 'pdf', 'doc', 'zip', 'video']),
          allowedFileTypesJson: JSON.stringify(['pdf', 'image', 'doc', 'zip']),
          maxFileSizeKb: 2048,
          isActive: true,
          publishedAt: new Date(),
          createdByUid: 'system',
          createdByName: 'NAVARAS Mission Board',
        }))
      );
    }

    // Backfill null startAt / deadlineAt on legacy rows created before scheduling upgrade
    const missingTiming = await db.select().from(dailyTasks).limit(200);
    for (const row of missingTiming) {
      if (!row.startAt || !row.deadlineAt) {
        const sAt = row.startAt || istDateTimeToUtcDate(row.startDate || getTodayIstKey(), row.startTimeIst || '00:00', '00:00');
        const dAt = row.deadlineAt || istDateTimeToUtcDate(row.deadlineDate || addDaysKey(getTodayIstKey(), 7), row.deadlineTimeIst || '23:59', '23:59');
        await db
          .update(dailyTasks)
          .set({
            startAt: sAt,
            deadlineAt: dAt,
            lifecycleStatus: row.isActive ? (row.lifecycleStatus || 'published') : 'paused',
          })
          .where(eq(dailyTasks.id, row.id));
      }
    }

    seededOnce = true;
  } catch (err) {
    console.error('Failed seeding mission catalog:', err);
  }
}

async function getOrCreatePrefs(uid: string) {
  const rows = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userUid, uid))
    .limit(1);
  if (rows[0]) return rows[0];
  const [created] = await db
    .insert(notificationPreferences)
    .values({ userUid: uid })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const fallback = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userUid, uid))
    .limit(1);
  return fallback[0];
}

async function sendNotificationIfAllowed(input: {
  userUid: string;
  notifType:
    | 'daily_mission'
    | 'task_active'
    | 'deadline_approaching'
    | 'task_expired'
    | 'submission_received'
    | 'pending_reminder'
    | 'submission_approved'
    | 'submission_rejected'
    | 'streak_reminder'
    | 'competition'
    | 'weekly_result'
    | 'badge_unlocked';
  title: string;
  message: string;
  actionRoute?: string;
  dedupeKey?: string;
}) {
  const prefs = await getOrCreatePrefs(input.userUid);
  if (prefs) {
    if ((input.notifType === 'daily_mission' || input.notifType === 'task_active') && !prefs.dailyMissionAlerts) return;
    if (input.notifType === 'pending_reminder' && !prefs.pendingTaskReminders) return;
    if (input.notifType === 'deadline_approaching' && !prefs.deadlineApproachAlerts) return;
    if (input.notifType === 'task_expired' && !prefs.taskExpiryAlerts) return;
    if (
      (input.notifType === 'submission_approved' ||
        input.notifType === 'submission_rejected' ||
        input.notifType === 'submission_received') &&
      !prefs.submissionApprovalAlerts
    ) {
      return;
    }
    if (input.notifType === 'streak_reminder' && !prefs.streakReminders) return;
    if (input.notifType === 'competition' && !prefs.competitionAnnouncements) return;
    if (input.notifType === 'weekly_result' && !prefs.weeklyResults) return;
  }

  if (input.dedupeKey) {
    const existing = await db
      .select({ id: missionNotifications.id })
      .from(missionNotifications)
      .where(and(eq(missionNotifications.userUid, input.userUid), eq(missionNotifications.dedupeKey, input.dedupeKey)))
      .limit(1);
    if (existing.length > 0) return;
  }

  await db.insert(missionNotifications).values({
    userUid: input.userUid,
    notifType: input.notifType,
    title: sanitizeText(input.title, 140),
    message: sanitizeText(input.message, 500),
    actionRoute: input.actionRoute || '/missions',
    dedupeKey: input.dedupeKey || '',
  });
}

let lastLifecycleSweepMs = 0;
/**
 * Periodically transitions scheduled tasks to published/active, marks expired tasks,
 * and sends deadline-approaching / expired notifications for eligible students.
 */
async function runTaskLifecycleSweep(force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastLifecycleSweepMs < 60_000) return;
  lastLifecycleSweepMs = nowMs;
  try {
    const tasks = await db.select().from(dailyTasks).limit(250);
    for (const t of tasks) {
      if (t.lifecycleStatus === 'draft' || t.lifecycleStatus === 'paused') continue;
      const win = computeTaskWindowState(t, nowMs);
      if (t.lifecycleStatus === 'scheduled' && win.state === 'active') {
        await db
          .update(dailyTasks)
          .set({ lifecycleStatus: 'published', isActive: true, publishedAt: new Date(nowMs), updatedAt: new Date(nowMs) })
          .where(eq(dailyTasks.id, t.id));
      } else if (t.lifecycleStatus !== 'expired' && win.state === 'expired') {
        await db
          .update(dailyTasks)
          .set({ lifecycleStatus: 'expired', updatedAt: new Date(nowMs) })
          .where(eq(dailyTasks.id, t.id));
      }
    }
  } catch (err) {
    console.error('Task lifecycle sweep error:', err);
  }
}

async function getUserGroupIds(uid: string): Promise<Set<number>> {
  const groups = await db.select({ id: taskStudentGroups.id, memberUidsJson: taskStudentGroups.memberUidsJson }).from(taskStudentGroups);
  const out = new Set<number>();
  for (const g of groups) {
    const members = parseJsonArray<string>(g.memberUidsJson);
    if (members.includes(uid)) out.add(g.id);
  }
  return out;
}

/**
 * Atomic server-side XP grant helper (unique index prevents duplicates forever).
 */
async function awardVerifiedXp(input: {
  userUid: string;
  sourceType: 'task_approval' | 'streak_bonus' | 'badge_bonus' | 'admin_adjustment';
  sourceId: string;
  amount: number;
  reason: string;
  category: string;
  collegeId: number | null;
  collegeName: string;
  branch: string;
  awardedByUid: string;
  awardedByName: string;
}): Promise<boolean> {
  const safeAmount = Math.max(0, Math.min(1000, Math.round(input.amount)));
  if (safeAmount <= 0) return false;

  const inserted = await db
    .insert(studentXpLedger)
    .values({
      userUid: input.userUid,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      amount: safeAmount,
      reason: sanitizeText(input.reason, 220),
      category: sanitizeText(input.category, 80),
      collegeId: input.collegeId,
      collegeName: sanitizeText(input.collegeName, 160),
      branch: sanitizeText(input.branch, 120),
      awardedByUid: input.awardedByUid,
      awardedByName: sanitizeText(input.awardedByName, 120),
    })
    .onConflictDoNothing()
    .returning({ id: studentXpLedger.id });

  if (inserted.length === 0) return false;

  await db
    .update(platformUsers)
    .set({
      xpTotal: sql`${platformUsers.xpTotal} + ${safeAmount}`,
      updatedAt: new Date(),
    })
    .where(eq(platformUsers.uid, input.userUid));

  return true;
}

/**
 * Atomic server-side Rank Star grant helper (unique index prevents duplicate stars).
 */
async function awardVerifiedStars(input: {
  userUid: string;
  sourceType: 'task_approval' | 'admin_adjustment';
  sourceId: string;
  stars: number;
  reason: string;
  awardedByUid: string;
  awardedByName: string;
}): Promise<boolean> {
  const safeStars = Math.max(0, Math.min(25, Math.round(input.stars)));
  if (safeStars <= 0) return false;

  const inserted = await db
    .insert(studentStarLedger)
    .values({
      userUid: input.userUid,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      stars: safeStars,
      reason: sanitizeText(input.reason, 220),
      awardedByUid: input.awardedByUid,
      awardedByName: sanitizeText(input.awardedByName, 120),
    })
    .onConflictDoNothing()
    .returning({ id: studentStarLedger.id });

  return inserted.length > 0;
}

async function getStudentBonusStars(uid: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${studentStarLedger.stars}), 0)::int` })
    .from(studentStarLedger)
    .where(eq(studentStarLedger.userUid, uid));
  return row?.total || 0;
}

async function recordApprovedActivityAndBadges(input: {
  userUid: string;
  collegeId: number | null;
  collegeName: string;
  branch: string;
  isWeeklyTask: boolean;
  reviewerUid: string;
  reviewerName: string;
}) {
  const today = getTodayIstKey();
  const rows = await db
    .select()
    .from(studentStreaks)
    .where(eq(studentStreaks.userUid, input.userUid))
    .limit(1);

  let current = rows[0];
  if (!current) {
    await db
      .insert(studentStreaks)
      .values({
        userUid: input.userUid,
        currentStreak: 0,
        longestStreak: 0,
        graceCredits: 1,
        activeDatesJson: '[]',
        graceUsedDatesJson: '[]',
        totalCompletedTasks: 0,
        totalSubmissions: 0,
        totalApproved: 0,
      })
      .onConflictDoNothing();
    const retry = await db.select().from(studentStreaks).where(eq(studentStreaks.userUid, input.userUid)).limit(1);
    current = retry[0];
  }

  let nextStreak = current.currentStreak;
  let nextGrace = current.graceCredits;
  const activeDates = new Set(parseJsonArray<string>(current.activeDatesJson));
  const graceDates = new Set(parseJsonArray<string>(current.graceUsedDatesJson));

  if (!current.lastActiveDate) {
    nextStreak = 1;
  } else {
    const gap = parseDateDiffDays(current.lastActiveDate, today);
    if (gap === 0) {
      nextStreak = Math.max(1, current.currentStreak);
    } else if (gap === 1) {
      nextStreak = current.currentStreak + 1;
    } else if (gap === 2 && nextGrace > 0) {
      graceDates.add(addDaysKey(today, -1));
      nextGrace = Math.max(0, nextGrace - 1);
      nextStreak = current.currentStreak + 1;
    } else if (gap > 1) {
      nextStreak = 1;
    }
  }

  activeDates.add(today);
  if (nextStreak > current.currentStreak && nextStreak % 7 === 0 && nextGrace < 2) {
    nextGrace += 1;
  }

  const nextLongest = Math.max(current.longestStreak, nextStreak);
  const nextApproved = current.totalApproved + 1;
  const nextCompleted = current.totalCompletedTasks + 1;

  await db
    .update(studentStreaks)
    .set({
      currentStreak: nextStreak,
      longestStreak: nextLongest,
      lastActiveDate: today,
      graceCredits: nextGrace,
      activeDatesJson: JSON.stringify(Array.from(activeDates).sort().slice(-120)),
      graceUsedDatesJson: JSON.stringify(Array.from(graceDates).sort().slice(-30)),
      totalApproved: nextApproved,
      totalCompletedTasks: nextCompleted,
      updatedAt: new Date(),
    })
    .where(eq(studentStreaks.userUid, input.userUid));

  const badgeCodesToUnlock: string[] = [];
  if (nextApproved >= 1) badgeCodesToUnlock.push('FIRST_MISSION');
  if (nextApproved >= 10) badgeCodesToUnlock.push('TEN_MISSIONS');
  if (input.isWeeklyTask) badgeCodesToUnlock.push('WEEKLY_CHAMP');
  for (const m of STREAK_MILESTONES) {
    if (nextStreak >= m.days) badgeCodesToUnlock.push(m.code);
  }

  const unlockedTitles: string[] = [];
  if (badgeCodesToUnlock.length > 0) {
    const badges = await db.select().from(digitalBadges).where(inArray(digitalBadges.code, badgeCodesToUnlock));
    for (const badge of badges) {
      const inserted = await db
        .insert(userBadges)
        .values({
          badgeId: badge.id,
          userUid: input.userUid,
          awardedByUid: input.reviewerUid,
          awardedByName: input.reviewerName,
          reason: `Unlocked automatically via verified mission progress (${badge.criteriaText || badge.title})`,
        })
        .onConflictDoNothing()
        .returning({ id: userBadges.id });

      if (inserted.length > 0) {
        unlockedTitles.push(badge.title);
        if (badge.xpBonus > 0) {
          await awardVerifiedXp({
            userUid: input.userUid,
            sourceType: 'badge_bonus',
            sourceId: badge.code,
            amount: badge.xpBonus,
            reason: `Badge bonus: ${badge.title}`,
            category: badge.category,
            collegeId: input.collegeId,
            collegeName: input.collegeName,
            branch: input.branch,
            awardedByUid: 'system',
            awardedByName: 'NAVARAS Rewards',
          });
        }
        await sendNotificationIfAllowed({
          userUid: input.userUid,
          notifType: 'badge_unlocked',
          title: `Badge Unlocked: ${badge.title}`,
          message: `You earned the "${badge.title}" badge${badge.xpBonus > 0 ? ` and +${badge.xpBonus} bonus XP` : ''}.`,
          actionRoute: '/missions',
          dedupeKey: `badge_${badge.code}`,
        });
      }
    }
  }

  return { currentStreak: nextStreak, longestStreak: nextLongest, graceCredits: nextGrace, unlockedTitles };
}

async function tryGetAuthUid(req: express.Request): Promise<string | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const { adminAuth } = await import('../lib/firebase-admin.ts');
    const decoded = await adminAuth.verifyIdToken(authHeader.slice('Bearer '.length).trim());
    return decoded.uid || null;
  } catch {
    return null;
  }
}

function taskCriteriaFromRow(t: typeof dailyTasks.$inferSelect) {
  return {
    targetScope: t.targetScope,
    targetBranches: parseJsonArray<string>(t.targetBranchesJson),
    targetCollegeIds: parseJsonArray<number>(t.targetCollegeIdsJson).map(Number),
    targetYears: parseJsonArray<string>(t.targetYearsJson),
    targetSemesters: parseJsonArray<string>(t.targetSemestersJson),
    targetStudentUids: parseJsonArray<string>(t.targetStudentUidsJson),
    targetGroupIds: parseJsonArray<number>(t.targetGroupIdsJson).map(Number),
  };
}

// ---- 0. PUBLIC BRANCH LIST ----
dailyMissionsRouter.get('/missions/branches', async (_req, res) => {
  try {
    await ensureMissionCatalogSeeded();
    const rows = await db
      .select()
      .from(academicBranches)
      .where(eq(academicBranches.isActive, true))
      .orderBy(desc(academicBranches.isSystemDefault), academicBranches.name);
    res.json({ branches: rows.map(serializeBranch) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load academic branches.' });
  }
});

// ---- 1. PUBLIC / BRANCH-FILTERED STUDENT CATALOG ----
dailyMissionsRouter.get('/missions/catalog', async (req, res) => {
  try {
    await ensureMissionCatalogSeeded();
    await runTaskLifecycleSweep();

    const nowMs = Date.now();
    const uid = await tryGetAuthUid(req);
    let userRow: typeof platformUsers.$inferSelect | null = null;
    let groupIds = new Set<number>();
    const submissionMap = new Map<number, typeof dailyTaskSubmissions.$inferSelect>();
    const historyMap = new Map<number, (typeof studentSubmissionHistory.$inferSelect)[]>();

    if (uid) {
      const [u] = await db.select().from(platformUsers).where(eq(platformUsers.uid, uid)).limit(1);
      userRow = u || null;
      groupIds = await getUserGroupIds(uid);
      const [subs, hist] = await Promise.all([
        db.select().from(dailyTaskSubmissions).where(eq(dailyTaskSubmissions.userUid, uid)),
        db
          .select()
          .from(studentSubmissionHistory)
          .where(eq(studentSubmissionHistory.userUid, uid))
          .orderBy(desc(studentSubmissionHistory.attemptNumber)),
      ]);
      subs.forEach((s) => submissionMap.set(s.taskId, s));
      for (const h of hist) {
        const list = historyMap.get(h.taskId) || [];
        list.push(h);
        historyMap.set(h.taskId, list);
      }
    }

    const [tasks, branchRows, colleges] = await Promise.all([
      db.select().from(dailyTasks).orderBy(desc(dailyTasks.isFeatured), desc(dailyTasks.id)),
      db.select().from(academicBranches).where(eq(academicBranches.isActive, true)),
      db.select({ id: partnerColleges.id, name: partnerColleges.name, city: partnerColleges.city }).from(partnerColleges).limit(100),
    ]);

    const branchDefs = branchRows.map((r) => ({
      code: r.code,
      name: r.name,
      shortName: r.shortName || r.code,
      aliases: parseJsonArray<string>(r.aliasesJson),
    }));

    const isPrivileged = Boolean(userRow && (MISSION_ADMIN_ROLES.has(userRow.roleKey) || MISSION_REVIEWER_ROLES.has(userRow.roleKey)));
    const todayKey = getTodayIstKey(new Date(nowMs));
    const weekdayKey = getWeekdayKeyIst(new Date(nowMs));

    const visible = tasks
      .filter((t) => t.lifecycleStatus !== 'draft' && (t.isActive || t.lifecycleStatus === 'expired' || isPrivileged))
      .map((t) => {
        const serialized = serializeTask(t, nowMs);
        const eligibility = userRow
          ? isTaskEligibleForStudent(
              taskCriteriaFromRow(t),
              {
                uid: userRow.uid,
                branch: userRow.branch,
                collegeId: userRow.collegeId,
                yearOfStudy: userRow.yearOfStudy,
                semester: userRow.semester,
              },
              groupIds,
              branchDefs
            )
          : { eligible: t.targetScope === 'all', personalized: false };

        const sub = submissionMap.get(t.id);
        return {
          ...serialized,
          isPersonalized: eligibility.personalized,
          matchesUserProfile: eligibility.eligible,
          isTodaySpecial: t.taskType === 'weekly' && t.weeklyDayKey === weekdayKey,
          mySubmission: sub
            ? {
                id: sub.id,
                submissionCode: sub.submissionCode || `NVRS-${String(sub.id).padStart(5, '0')}`,
                status: sub.status,
                submissionText: sub.submissionText,
                projectLink: sub.projectLink,
                githubUrl: sub.githubUrl,
                videoUrl: sub.videoUrl,
                attachmentName: sub.attachmentName,
                attachmentMimeType: sub.attachmentMimeType,
                attachmentSizeBytes: sub.attachmentSizeBytes,
                hasProtectedFile: Boolean(sub.attachmentStoragePath || sub.attachmentDataUrl),
                isLate: Boolean(sub.isLate),
                lateByMinutes: sub.lateByMinutes || 0,
                marksAwarded: sub.marksAwarded,
                maxMarks: sub.maxMarks || 100,
                starsAwarded: sub.starsAwarded || 0,
                reviewFeedback: sub.reviewFeedback,
                xpAwarded: sub.xpAwarded,
                attemptCount: sub.attemptCount,
                submittedAt: sub.submittedAt,
                reviewedAt: sub.reviewedAt,
              }
            : null,
          submissionHistory: (historyMap.get(t.id) || []).slice(0, 10).map((h) => ({
            attemptNumber: h.attemptNumber,
            submissionCode: h.submissionCode,
            isLate: h.isLate,
            lateByMinutes: h.lateByMinutes,
            status: h.status,
            attachmentName: h.attachmentName,
            submittedAt: h.submittedAt,
          })),
        };
      })
      .filter((t) => {
        // Strictly enforce branch/academic eligibility for students; guests see common tasks
        if (isPrivileged) return true;
        return t.matchesUserProfile;
      });

    res.json({
      serverNowIso: new Date(nowMs).toISOString(),
      timezone: 'Asia/Kolkata',
      todayKey,
      weekdayKey,
      weeklySpecials: WEEKLY_SPECIALS,
      categories: MISSION_CATEGORIES,
      branches: branchRows.map(serializeBranch),
      myAcademicProfile: userRow
        ? {
            branch: userRow.branch || '',
            collegeId: userRow.collegeId || null,
            collegeName: userRow.collegeName || '',
            yearOfStudy: userRow.yearOfStudy || '',
            semester: userRow.semester || '',
          }
        : null,
      tasks: visible,
      colleges,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load daily missions.' });
  }
});

// ---- 2. STUDENT DAILY MISSION DASHBOARD ----
dailyMissionsRouter.get('/missions/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMissionCatalogSeeded();
    await runTaskLifecycleSweep();
    const uid = req.platformUser!.uid;
    const nowMs = Date.now();
    const todayKey = getTodayIstKey(new Date(nowMs));
    const weekdayKey = getWeekdayKeyIst(new Date(nowMs));

    const [userRow] = await db.select().from(platformUsers).where(eq(platformUsers.uid, uid)).limit(1);
    const [streakRow] = await db.select().from(studentStreaks).where(eq(studentStreaks.userUid, uid)).limit(1);
    const allSubs = await db
      .select()
      .from(dailyTaskSubmissions)
      .where(eq(dailyTaskSubmissions.userUid, uid))
      .orderBy(desc(dailyTaskSubmissions.updatedAt));

    const [tasks, branchDefs, groupIds, bonusStars] = await Promise.all([
      db.select().from(dailyTasks),
      loadBranchDefs(),
      getUserGroupIds(uid),
      getStudentBonusStars(uid),
    ]);
    const taskMap = new Map(tasks.map((t) => [t.id, t]));

    const xpRows = await db
      .select()
      .from(studentXpLedger)
      .where(eq(studentXpLedger.userUid, uid))
      .orderBy(desc(studentXpLedger.createdAt))
      .limit(150);

    const ledgerXpTotal = xpRows.reduce((sum, r) => sum + r.amount, 0);
    const effectiveXp = Math.max(userRow?.xpTotal || 0, ledgerXpTotal);

    const earnedBadgesRows = await db
      .select({
        badgeId: userBadges.badgeId,
        awardedAt: userBadges.awardedAt,
        reason: userBadges.reason,
        code: digitalBadges.code,
        title: digitalBadges.title,
        description: digitalBadges.description,
        category: digitalBadges.category,
        colorHex: digitalBadges.colorHex,
        xpBonus: digitalBadges.xpBonus,
        criteriaText: digitalBadges.criteriaText,
      })
      .from(userBadges)
      .innerJoin(digitalBadges, eq(userBadges.badgeId, digitalBadges.id))
      .where(eq(userBadges.userUid, uid));

    const allBadges = await db.select().from(digitalBadges).where(eq(digitalBadges.active, true));
    const earnedSet = new Set(earnedBadgesRows.map((b) => b.badgeId));

    const completedCount = allSubs.filter((s) => s.status === 'approved').length;
    const submittedCount = allSubs.filter((s) => s.status === 'submitted').length;
    const rejectedCount = allSubs.filter((s) => s.status === 'rejected').length;
    const startedPendingCount = allSubs.filter((s) => s.status === 'pending').length;

    const relevantTasks = tasks.filter((t) => {
      if (t.lifecycleStatus === 'draft' || t.lifecycleStatus === 'paused') return false;
      return isTaskEligibleForStudent(
        taskCriteriaFromRow(t),
        userRow
          ? {
              uid: userRow.uid,
              branch: userRow.branch,
              collegeId: userRow.collegeId,
              yearOfStudy: userRow.yearOfStudy,
              semester: userRow.semester,
            }
          : null,
        groupIds,
        branchDefs
      ).eligible;
    });

    // Dispatch automatic deadline-approaching & task-expired notifications for eligible student
    for (const t of relevantTasks) {
      const win = computeTaskWindowState(t, nowMs);
      const sub = allSubs.find((s) => s.taskId === t.id);
      if (win.state === 'active' && win.secondsUntilDeadline > 0 && win.secondsUntilDeadline <= 6 * 3600) {
        if (!sub || sub.status === 'pending' || sub.status === 'rejected') {
          await sendNotificationIfAllowed({
            userUid: uid,
            notifType: 'deadline_approaching',
            title: `Deadline Approaching: ${t.title}`,
            message: `Less than 6 hours left! Submit before ${formatIstDateTime(win.deadlineAtIso)} to avoid missing XP.`,
            actionRoute: '/missions',
            dedupeKey: `due_soon_${t.id}_${todayKey}`,
          });
        }
      } else if (win.state === 'expired' && !sub) {
        await sendNotificationIfAllowed({
          userUid: uid,
          notifType: 'task_expired',
          title: `Task Expired: ${t.title}`,
          message: `The submission deadline (${formatIstDateTime(win.deadlineAtIso)}) has passed.`,
          actionRoute: '/missions',
          dedupeKey: `expired_${t.id}`,
        });
      }
    }

    const dailyTargetTasks = relevantTasks.filter((t) => t.taskType === 'daily' || t.weeklyDayKey === weekdayKey);
    const completedToday = allSubs.filter(
      (s) => s.submittedAt && getTodayIstKey(new Date(s.submittedAt)) === todayKey && (s.status === 'submitted' || s.status === 'approved')
    ).length;

    const dailyGoal = Math.min(3, Math.max(1, dailyTargetTasks.length || 3));
    const dailyProgressPct = Math.min(100, Math.round((completedToday / dailyGoal) * 100));

    const categoryStatsMap = new Map<string, { category: string; submitted: number; approved: number; xp: number }>();
    for (const cat of MISSION_CATEGORIES) {
      categoryStatsMap.set(cat, { category: cat, submitted: 0, approved: 0, xp: 0 });
    }
    for (const sub of allSubs) {
      const task = taskMap.get(sub.taskId);
      const cat = task?.category || 'Innovation Challenge';
      const entry = categoryStatsMap.get(cat) || { category: cat, submitted: 0, approved: 0, xp: 0 };
      if (sub.status === 'submitted' || sub.status === 'approved' || sub.status === 'rejected') entry.submitted += 1;
      if (sub.status === 'approved') {
        entry.approved += 1;
        entry.xp += sub.xpAwarded;
      }
      categoryStatsMap.set(cat, entry);
    }

    const weeklyTrend = Array.from({ length: 7 }, (_, i) => {
      const key = addDaysKey(todayKey, -(6 - i));
      const d = new Date(`${key}T00:00:00Z`);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
      const dayXp = xpRows.filter((x) => getTodayIstKey(new Date(x.createdAt)) === key).reduce((acc, x) => acc + x.amount, 0);
      return { date: key, label, xp: dayXp };
    });

    const [unreadNotifs, projectCountRow, compWinRow] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(missionNotifications)
        .where(and(eq(missionNotifications.userUid, uid), eq(missionNotifications.isRead, false))),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(studentProjects)
        .where(and(eq(studentProjects.ownerUid, uid), inArray(studentProjects.status, ['approved', 'featured']))),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(competitionEntries)
        .where(and(eq(competitionEntries.userUid, uid), eq(competitionEntries.status, 'winner'))),
    ]);

    const totalReviewed = completedCount + rejectedCount;
    const approvalRate = totalReviewed > 0 ? Math.round((completedCount / totalReviewed) * 100) : 0;

    const activeSet = new Set(parseJsonArray<string>(streakRow?.activeDatesJson));
    const graceSet = new Set(parseJsonArray<string>(streakRow?.graceUsedDatesJson));
    const calendar28 = Array.from({ length: 28 }, (_, i) => {
      const key = addDaysKey(todayKey, -(27 - i));
      const d = new Date(`${key}T00:00:00Z`);
      return {
        date: key,
        dayNum: d.getUTCDate(),
        weekday: d.toLocaleDateString('en-IN', { weekday: 'narrow', timeZone: 'UTC' }),
        active: activeSet.has(key),
        graceUsed: graceSet.has(key),
        isToday: key === todayKey,
      };
    });

    const rankProfile = computeRankFromXp(effectiveXp);

    res.json({
      serverNowIso: new Date(nowMs).toISOString(),
      todayKey,
      weekdayKey,
      user: {
        uid,
        displayName: userRow?.displayName || req.platformUser!.displayName,
        branch: userRow?.branch || '',
        yearOfStudy: userRow?.yearOfStudy || '',
        semester: userRow?.semester || '',
        collegeId: userRow?.collegeId || null,
        collegeName: userRow?.collegeName || '',
        photoDataUrl: userRow?.photoDataUrl || '',
        roleKey: req.platformUser!.roleKey,
      },
      xp: {
        total: effectiveXp,
        verifiedLedgerXp: ledgerXpTotal,
        bonusStars,
        rank: getRankFromXp(effectiveXp),
        rankProfile: {
          ...rankProfile,
          completedTasks: completedCount,
          projectsCount: projectCountRow[0]?.count || 0,
          competitionWins: compWinRow[0]?.count || 0,
          currentStreak: streakRow?.currentStreak || 0,
          badgesCount: earnedBadgesRows.length,
          verifiedAt: new Date(nowMs).toISOString(),
        },
      },
      streak: {
        currentStreak: streakRow?.currentStreak || 0,
        longestStreak: streakRow?.longestStreak || 0,
        graceCredits: streakRow?.graceCredits ?? 1,
        lastActiveDate: streakRow?.lastActiveDate || '',
        calendar28,
        milestones: STREAK_MILESTONES.map((m) => ({
          ...m,
          unlocked: (streakRow?.longestStreak || 0) >= m.days || (streakRow?.currentStreak || 0) >= m.days,
          progressPct: Math.min(100, Math.round(((streakRow?.currentStreak || 0) / m.days) * 100)),
        })),
      },
      stats: {
        completedTasks: completedCount,
        awaitingReview: submittedCount,
        pendingTasks: startedPendingCount + Math.max(0, dailyTargetTasks.length - completedToday - startedPendingCount),
        rejectedTasks: rejectedCount,
        completedToday,
        dailyGoal,
        dailyProgressPct,
        approvalRate,
        bonusStars,
        unreadNotifications: unreadNotifs[0]?.count || 0,
      },
      badges: allBadges.map((b) => ({
        id: b.id,
        code: b.code,
        title: b.title,
        description: b.description,
        category: b.category,
        colorHex: b.colorHex,
        xpBonus: b.xpBonus,
        criteriaText: b.criteriaText,
        unlocked: earnedSet.has(b.id),
        awardedAt: earnedBadgesRows.find((e) => e.badgeId === b.id)?.awardedAt || null,
      })),
      performance: {
        weeklyTrend,
        categoryBreakdown: Array.from(categoryStatsMap.values()).filter((c) => c.submitted > 0 || c.xp > 0),
        recentXpLedger: xpRows.slice(0, 15),
      },
      submissions: allSubs.slice(0, 50).map((s) => ({
        id: s.id,
        submissionCode: s.submissionCode || `NVRS-${String(s.id).padStart(5, '0')}`,
        taskId: s.taskId,
        taskTitle: taskMap.get(s.taskId)?.title || `Mission #${s.taskId}`,
        taskCategory: taskMap.get(s.taskId)?.category || 'General',
        taskDifficulty: taskMap.get(s.taskId)?.difficulty || 'Beginner',
        taskXpReward: taskMap.get(s.taskId)?.xpReward || 0,
        status: s.status,
        submissionText: s.submissionText,
        projectLink: s.projectLink,
        githubUrl: s.githubUrl,
        videoUrl: s.videoUrl,
        attachmentName: s.attachmentName,
        isLate: Boolean(s.isLate),
        lateByMinutes: s.lateByMinutes || 0,
        marksAwarded: s.marksAwarded,
        maxMarks: s.maxMarks || 100,
        starsAwarded: s.starsAwarded || 0,
        reviewFeedback: s.reviewFeedback,
        xpAwarded: s.xpAwarded,
        attemptCount: s.attemptCount,
        submittedAt: s.submittedAt,
        reviewedAt: s.reviewedAt,
        reviewedByName: s.reviewedByName,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load mission dashboard.' });
  }
});

// ---- 3. START TASK (Server Eligibility & Schedule Check) ----
dailyMissionsRouter.post('/missions/tasks/:id/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      res.status(400).json({ error: 'Invalid mission ID.' });
      return;
    }

    const [task] = await db.select().from(dailyTasks).where(eq(dailyTasks.id, taskId)).limit(1);
    if (!task || !task.isActive || task.lifecycleStatus === 'draft' || task.lifecycleStatus === 'paused') {
      res.status(404).json({ error: 'Mission not found or inactive.' });
      return;
    }

    const uid = req.platformUser!.uid;
    const [userRow] = await db.select().from(platformUsers).where(eq(platformUsers.uid, uid)).limit(1);
    const isPrivileged = MISSION_ADMIN_ROLES.has(req.platformUser!.roleKey);
    if (!isPrivileged && userRow) {
      const [branchDefs, groupIds] = await Promise.all([loadBranchDefs(), getUserGroupIds(uid)]);
      const check = isTaskEligibleForStudent(taskCriteriaFromRow(task), userRow, groupIds, branchDefs);
      if (!check.eligible) {
        res.status(403).json({ error: 'This task is assigned to a different branch or academic group.' });
        return;
      }
    }

    const win = computeTaskWindowState(task, Date.now());
    if (win.state === 'scheduled') {
      res.status(403).json({ error: `This task has not opened yet. Starts ${formatIstDateTime(win.startAtIso)}.` });
      return;
    }

    const [existing] = await db
      .select()
      .from(dailyTaskSubmissions)
      .where(and(eq(dailyTaskSubmissions.taskId, taskId), eq(dailyTaskSubmissions.userUid, uid)))
      .limit(1);

    if (existing) {
      res.json({ submission: existing, alreadyStarted: true });
      return;
    }

    const [created] = await db
      .insert(dailyTaskSubmissions)
      .values({
        taskId,
        userUid: uid,
        userName: userRow?.displayName || req.platformUser!.displayName,
        userBranch: userRow?.branch || '',
        userYear: userRow?.yearOfStudy || '',
        userSemester: userRow?.semester || '',
        userCollegeId: userRow?.collegeId || null,
        userCollegeName: userRow?.collegeName || '',
        userPhotoUrl: userRow?.photoDataUrl || '',
        status: 'pending',
      })
      .onConflictDoNothing()
      .returning();

    res.json({ submission: created || null });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to start mission.' });
  }
});

// ---- 4. SUBMIT TASK SOLUTION (Server IST Deadline, Late Grace, File Limits & Receipt ID) ----
dailyMissionsRouter.post('/missions/tasks/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      res.status(400).json({ error: 'Invalid mission ID.' });
      return;
    }

    const [task] = await db.select().from(dailyTasks).where(eq(dailyTasks.id, taskId)).limit(1);
    if (!task || !task.isActive || task.lifecycleStatus === 'draft' || task.lifecycleStatus === 'paused') {
      res.status(404).json({ error: 'Task not found or currently paused.' });
      return;
    }

    const now = new Date();
    const nowMs = now.getTime();
    const uid = req.platformUser!.uid;
    const [userRow] = await db.select().from(platformUsers).where(eq(platformUsers.uid, uid)).limit(1);
    const isPrivileged = MISSION_ADMIN_ROLES.has(req.platformUser!.roleKey);

    if (!isPrivileged && userRow) {
      const [branchDefs, groupIds] = await Promise.all([loadBranchDefs(), getUserGroupIds(uid)]);
      const check = isTaskEligibleForStudent(taskCriteriaFromRow(task), userRow, groupIds, branchDefs);
      if (!check.eligible) {
        res.status(403).json({ error: 'You are not assigned to this task based on your branch/academic profile.' });
        return;
      }
    }

    // STRICT SERVER-SIDE IST WINDOW & LATE SUBMISSION VALIDATION
    const win = computeTaskWindowState(task, nowMs);
    if (win.state === 'scheduled') {
      res.status(403).json({
        error: `Submissions open on ${formatIstDateTime(win.startAtIso)}. Early submissions are not allowed.`,
      });
      return;
    }
    if (win.state === 'expired') {
      res.status(403).json({
        error: `Submission window closed on ${formatIstDateTime(win.deadlineAtIso)}. This task has expired.`,
      });
      return;
    }

    const isLate = win.state === 'late_window';
    let lateByMinutes = 0;
    if (isLate && win.deadlineAtIso) {
      lateByMinutes = Math.max(1, Math.ceil((nowMs - new Date(win.deadlineAtIso).getTime()) / 60_000));
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const submissionText = sanitizeText(body.submissionText, 5000);
    const projectLink = body.projectLink ? sanitizeExternalUrl(body.projectLink) : '';
    const githubUrl = body.githubUrl ? sanitizeExternalUrl(body.githubUrl) : '';
    const videoUrl = body.videoUrl ? sanitizeExternalUrl(body.videoUrl) : '';
    const attachmentName = sanitizeText(body.attachmentName, 140);
    const attachmentMimeType = sanitizeText(body.attachmentMimeType, 120);
    const rawAttachment = typeof body.attachmentDataUrl === 'string' ? body.attachmentDataUrl.trim() : '';

    if (body.projectLink && !projectLink) {
      res.status(400).json({ error: 'Project link must be a valid http(s) URL.' });
      return;
    }
    if (body.githubUrl && !githubUrl) {
      res.status(400).json({ error: 'GitHub link must be a valid http(s) URL.' });
      return;
    }
    if (body.videoUrl && !videoUrl) {
      res.status(400).json({ error: 'Video link must be a valid http(s) URL.' });
      return;
    }

    const allowedFileTypes = parseJsonArray<string>(task.allowedFileTypesJson);
    const fileResult = saveProtectedSubmissionFile({
      rawDataUrl: rawAttachment,
      declaredName: attachmentName,
      declaredMime: attachmentMimeType,
      allowedCategories: allowedFileTypes,
      maxFileSizeKb: task.maxFileSizeKb || 2048,
    });
    if (!fileResult.ok) {
      res.status(400).json({ error: fileResult.error });
      return;
    }

    const [existing] = await db
      .select()
      .from(dailyTaskSubmissions)
      .where(and(eq(dailyTaskSubmissions.taskId, taskId), eq(dailyTaskSubmissions.userUid, uid)))
      .limit(1);

    const hasExistingFile = Boolean(existing?.attachmentStoragePath || existing?.attachmentDataUrl);
    if (!submissionText && !projectLink && !githubUrl && !videoUrl && !fileResult.storageKey && !hasExistingFile) {
      res.status(400).json({ error: 'Please include a written answer, project/GitHub/video link, or file upload.' });
      return;
    }

    if (existing?.status === 'approved') {
      res.status(409).json({ error: 'This task is already approved and rewarded. Duplicate submissions are prevented.' });
      return;
    }

    const maxAttempts = Math.max(1, task.maxAttempts || 1);
    const currentAttempts = existing?.attemptCount || 0;
    if (existing?.status === 'submitted' && maxAttempts <= 1) {
      res.status(409).json({ error: 'Duplicate submission blocked. Wait for reviewer feedback before resubmitting.' });
      return;
    }
    if (currentAttempts >= maxAttempts && existing?.status !== 'rejected') {
      res.status(409).json({ error: `Maximum attempts (${maxAttempts}) reached for this task.` });
      return;
    }

    const nextAttempt = currentAttempts + 1;
    const isFirstSubmit = !existing || existing.attemptCount === 0;
    let saved: typeof dailyTaskSubmissions.$inferSelect;

    if (existing) {
      const code = existing.submissionCode || generateSubmissionCode(existing.id);
      const [updated] = await db
        .update(dailyTaskSubmissions)
        .set({
          submissionCode: code,
          userName: userRow?.displayName || req.platformUser!.displayName,
          userBranch: userRow?.branch || '',
          userYear: userRow?.yearOfStudy || '',
          userSemester: userRow?.semester || '',
          userCollegeId: userRow?.collegeId || null,
          userCollegeName: userRow?.collegeName || '',
          userPhotoUrl: userRow?.photoDataUrl || '',
          status: 'submitted',
          submissionText,
          projectLink,
          githubUrl,
          videoUrl,
          attachmentName: fileResult.storageKey ? fileResult.fileName! : existing.attachmentName,
          attachmentMimeType: fileResult.storageKey ? fileResult.mimeType! : existing.attachmentMimeType,
          attachmentSizeBytes: fileResult.storageKey ? fileResult.sizeBytes! : existing.attachmentSizeBytes,
          attachmentStoragePath: fileResult.storageKey ? fileResult.storageKey : existing.attachmentStoragePath,
          isLate,
          lateByMinutes,
          attemptCount: nextAttempt,
          submittedAt: now,
          updatedAt: now,
        })
        .where(eq(dailyTaskSubmissions.id, existing.id))
        .returning();
      saved = updated;
    } else {
      const [inserted] = await db
        .insert(dailyTaskSubmissions)
        .values({
          taskId,
          userUid: uid,
          userName: userRow?.displayName || req.platformUser!.displayName,
          userBranch: userRow?.branch || '',
          userYear: userRow?.yearOfStudy || '',
          userSemester: userRow?.semester || '',
          userCollegeId: userRow?.collegeId || null,
          userCollegeName: userRow?.collegeName || '',
          userPhotoUrl: userRow?.photoDataUrl || '',
          status: 'submitted',
          submissionText,
          projectLink,
          githubUrl,
          videoUrl,
          attachmentName: fileResult.storageKey ? fileResult.fileName! : '',
          attachmentMimeType: fileResult.storageKey ? fileResult.mimeType! : '',
          attachmentSizeBytes: fileResult.storageKey ? fileResult.sizeBytes! : 0,
          attachmentStoragePath: fileResult.storageKey ? fileResult.storageKey : '',
          isLate,
          lateByMinutes,
          attemptCount: 1,
          startedAt: now,
          submittedAt: now,
          updatedAt: now,
        })
        .returning();
      const code = generateSubmissionCode(inserted.id);
      const [withCode] = await db
        .update(dailyTaskSubmissions)
        .set({ submissionCode: code })
        .where(eq(dailyTaskSubmissions.id, inserted.id))
        .returning();
      saved = withCode;
    }

    // Record immutable attempt history
    await db.insert(studentSubmissionHistory).values({
      submissionId: saved.id,
      submissionCode: saved.submissionCode,
      taskId,
      userUid: uid,
      attemptNumber: saved.attemptCount,
      submissionText,
      projectLink,
      githubUrl,
      videoUrl,
      attachmentName: saved.attachmentName,
      attachmentSizeBytes: saved.attachmentSizeBytes,
      isLate,
      lateByMinutes,
      status: 'submitted',
      submittedAt: now,
    });

    if (isFirstSubmit) {
      await db
        .update(dailyTasks)
        .set({ submissionsCount: sql`${dailyTasks.submissionsCount} + 1`, updatedAt: now })
        .where(eq(dailyTasks.id, taskId));
    }

    await db
      .insert(studentStreaks)
      .values({ userUid: uid, totalSubmissions: 1 })
      .onConflictDoUpdate({
        target: studentStreaks.userUid,
        set: { totalSubmissions: sql`${studentStreaks.totalSubmissions} + 1`, updatedAt: now },
      });

    await sendNotificationIfAllowed({
      userUid: uid,
      notifType: 'submission_received',
      title: `Submission Received (${saved.submissionCode})`,
      message: `"${task.title}" submitted${isLate ? ` (${lateByMinutes} min late — grace period)` : ''} on ${formatIstDateTime(now)}.`,
      actionRoute: '/missions',
      dedupeKey: `sub_rcvd_${saved.id}_a${saved.attemptCount}`,
    });

    res.json({
      submission: {
        id: saved.id,
        submissionCode: saved.submissionCode,
        taskId: saved.taskId,
        status: saved.status,
        attemptCount: saved.attemptCount,
        isLate: saved.isLate,
        lateByMinutes: saved.lateByMinutes,
        submittedAt: saved.submittedAt,
        submittedAtIst: formatIstDateTime(saved.submittedAt),
      },
      message: `Submission confirmed! Receipt ID: ${saved.submissionCode}${isLate ? ' (marked late)' : ''}.`,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit mission.' });
  }
});

// ---- 4b. PROTECTED SUBMISSION FILE DOWNLOAD ----
dailyMissionsRouter.get('/missions/submissions/:id/file', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subId = Number(req.params.id);
    if (!Number.isInteger(subId) || subId <= 0) {
      res.status(400).json({ error: 'Invalid submission ID.' });
      return;
    }

    const [sub] = await db.select().from(dailyTaskSubmissions).where(eq(dailyTaskSubmissions.id, subId)).limit(1);
    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    const actor = req.platformUser!;
    const isOwner = sub.userUid === actor.uid;
    const isReviewer = canReviewSubmissions(actor);
    const collegeAllowed = actor.roleKey !== 'college_admin' || !actor.collegeId || sub.userCollegeId === actor.collegeId;

    if (!isOwner && !(isReviewer && collegeAllowed)) {
      res.status(403).json({ error: 'Forbidden: You do not have access to this submission file.' });
      return;
    }

    const safeFileName = (sub.attachmentName || 'submission-file').replace(/[^a-zA-Z0-9._ -]/g, '_');

    if (sub.attachmentStoragePath) {
      const filePath = resolveProtectedSubmissionPath(sub.attachmentStoragePath);
      if (!filePath) {
        res.status(404).json({ error: 'Stored file is no longer available.' });
        return;
      }
      res.setHeader('Content-Type', sub.attachmentMimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // Legacy inline base64 fallback
    if (sub.attachmentDataUrl) {
      const match = /^data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/.exec(sub.attachmentDataUrl);
      if (match) {
        const buf = Buffer.from(match[2], 'base64');
        res.setHeader('Content-Type', match[1]);
        res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.send(buf);
        return;
      }
    }

    res.status(404).json({ error: 'No file attached to this submission.' });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to retrieve file.' });
  }
});

// ---- 5. LEADERBOARDS ----
dailyMissionsRouter.get('/missions/leaderboard', async (req, res) => {
  try {
    await ensureMissionCatalogSeeded();
    const period = String(req.query.period || 'national').toLowerCase();
    const collegeIdFilter = req.query.collegeId ? Number(req.query.collegeId) : null;

    const now = new Date();
    let sinceDate: Date | null = null;
    if (period === 'daily') sinceDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    else if (period === 'weekly') sinceDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    else if (period === 'monthly') sinceDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [users, streaks, badgeCountsRaw, ledgerRows] = await Promise.all([
      db.select().from(platformUsers).where(eq(platformUsers.accountStatus, 'active')),
      db.select().from(studentStreaks),
      db.select({ userUid: userBadges.userUid, count: sql<number>`count(*)::int` }).from(userBadges).groupBy(userBadges.userUid),
      db
        .select({
          userUid: studentXpLedger.userUid,
          xpSum: sql<number>`coalesce(sum(${studentXpLedger.amount}), 0)::int`,
        })
        .from(studentXpLedger)
        .where(sinceDate ? gte(studentXpLedger.createdAt, sinceDate) : undefined)
        .groupBy(studentXpLedger.userUid),
    ]);

    const streakMap = new Map(streaks.map((s) => [s.userUid, s]));
    const badgeCountMap = new Map(badgeCountsRaw.map((b) => [b.userUid, b.count]));
    const periodXpMap = new Map(ledgerRows.map((r) => [r.userUid, r.xpSum]));

    const entries = users
      .filter((u) => {
        if (period === 'college' && collegeIdFilter && Number.isInteger(collegeIdFilter)) return u.collegeId === collegeIdFilter;
        return u.consentPublicProfile !== false;
      })
      .map((u) => {
        const s = streakMap.get(u.uid);
        const xp = sinceDate ? periodXpMap.get(u.uid) || 0 : Math.max(u.xpTotal || 0, periodXpMap.get(u.uid) || 0);
        const rankInfo = computeRankFromXp(Math.max(u.xpTotal || 0, xp));
        return {
          uid: u.uid,
          displayName: u.displayName,
          photoDataUrl: u.photoDataUrl || '',
          collegeId: u.collegeId || null,
          collegeName: u.collegeName || 'Independent / Campus',
          branch: u.branch || 'Multidisciplinary',
          xp,
          streak: s?.currentStreak || 0,
          completedTasks: s?.totalCompletedTasks || 0,
          badgesCount: badgeCountMap.get(u.uid) || 0,
          rankTitle: rankInfo.displayTitle,
          rankInfo,
        };
      })
      .sort((a, b) => b.xp - a.xp || b.streak - a.streak || b.completedTasks - a.completedTasks)
      .slice(0, 50)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

    const collegeAgg = new Map<string, { collegeId: number | null; collegeName: string; totalXp: number; membersCount: number; completedTasks: number }>();
    for (const u of users) {
      const name = u.collegeName?.trim() || '';
      if (!name) continue;
      const key = `${u.collegeId || name}`;
      const existing = collegeAgg.get(key) || { collegeId: u.collegeId || null, collegeName: name, totalXp: 0, membersCount: 0, completedTasks: 0 };
      const xpVal = sinceDate ? periodXpMap.get(u.uid) || 0 : Math.max(u.xpTotal || 0, periodXpMap.get(u.uid) || 0);
      existing.totalXp += xpVal;
      existing.membersCount += 1;
      existing.completedTasks += streakMap.get(u.uid)?.totalCompletedTasks || 0;
      collegeAgg.set(key, existing);
    }

    const collegeRankings = Array.from(collegeAgg.values())
      .sort((a, b) => b.totalXp - a.totalXp || b.completedTasks - a.completedTasks)
      .slice(0, 20)
      .map((c, idx) => ({
        ...c,
        rank: idx + 1,
        rankInfo: computeRankFromXp(Math.round(c.totalXp / Math.max(1, c.membersCount))),
      }));

    res.json({ period, entries, collegeRankings });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load leaderboard.' });
  }
});

// ---- 5b. SERVER-SIDE VERIFIED RANK ENDPOINTS ----
dailyMissionsRouter.get('/missions/rank-directory', async (_req, res) => {
  try {
    const [users, ledgerTotals] = await Promise.all([
      db
        .select({
          uid: platformUsers.uid,
          xpTotal: platformUsers.xpTotal,
          consentPublicProfile: platformUsers.consentPublicProfile,
          accountStatus: platformUsers.accountStatus,
        })
        .from(platformUsers),
      db
        .select({ userUid: studentXpLedger.userUid, total: sql<number>`coalesce(sum(${studentXpLedger.amount}), 0)::int` })
        .from(studentXpLedger)
        .groupBy(studentXpLedger.userUid),
    ]);

    const ledgerMap = new Map<string, number>();
    for (const row of ledgerTotals) ledgerMap.set(row.userUid, row.total || 0);

    const ranks: Record<string, { tierId: string; rankName: string; divisionLabel: string; stars: number; totalXp: number }> = {};
    for (const u of users) {
      if (u.accountStatus !== 'active' || u.consentPublicProfile === false) continue;
      const totalXp = Math.max(u.xpTotal || 0, ledgerMap.get(u.uid) || 0);
      const computed = computeRankFromXp(totalXp);
      ranks[u.uid] = { tierId: computed.tierId, rankName: computed.rankName, divisionLabel: computed.divisionLabel, stars: computed.stars, totalXp };
    }

    res.json({ ranks, verifiedAt: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load rank directory.' });
  }
});

dailyMissionsRouter.get('/missions/rank/:uid', async (req, res) => {
  try {
    const targetUid = String(req.params.uid || '').trim();
    if (!targetUid || targetUid.length > 128) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const [userRow] = await db.select().from(platformUsers).where(eq(platformUsers.uid, targetUid)).limit(1);
    if (!userRow || userRow.accountStatus !== 'active') {
      res.status(404).json({ error: 'Member rank profile not found.' });
      return;
    }
    if (userRow.consentPublicProfile === false) {
      res.status(403).json({ error: 'This member profile is private.' });
      return;
    }

    const [ledgerRow, streakRow, badgesCountRow, projectCountRow, compWinRow] = await Promise.all([
      db.select({ total: sql<number>`coalesce(sum(${studentXpLedger.amount}), 0)::int` }).from(studentXpLedger).where(eq(studentXpLedger.userUid, targetUid)),
      db.select().from(studentStreaks).where(eq(studentStreaks.userUid, targetUid)).limit(1),
      db.select({ count: sql<number>`count(*)::int` }).from(userBadges).where(eq(userBadges.userUid, targetUid)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(studentProjects)
        .where(and(eq(studentProjects.ownerUid, targetUid), inArray(studentProjects.status, ['approved', 'featured']))),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(competitionEntries)
        .where(and(eq(competitionEntries.userUid, targetUid), eq(competitionEntries.status, 'winner'))),
    ]);

    const totalXp = Math.max(userRow.xpTotal || 0, ledgerRow[0]?.total || 0);
    const computed = computeRankFromXp(totalXp);

    res.json({
      uid: userRow.uid,
      displayName: userRow.displayName,
      branch: userRow.branch || '',
      collegeName: userRow.collegeName || '',
      photoDataUrl: userRow.photoDataUrl || '',
      ...computed,
      completedTasks: streakRow[0]?.totalCompletedTasks || 0,
      currentStreak: streakRow[0]?.currentStreak || 0,
      badgesCount: badgesCountRow[0]?.count || 0,
      projectsCount: projectCountRow[0]?.count || 0,
      competitionWins: compWinRow[0]?.count || 0,
      verifiedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to validate rank.' });
  }
});

// ---- 6. NOTIFICATIONS & PREFERENCES ----
dailyMissionsRouter.get('/missions/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const prefs = await getOrCreatePrefs(uid);
    const items = await db
      .select()
      .from(missionNotifications)
      .where(eq(missionNotifications.userUid, uid))
      .orderBy(desc(missionNotifications.createdAt))
      .limit(50);
    res.json({ notifications: items, preferences: prefs });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load notifications.' });
  }
});

dailyMissionsRouter.put('/missions/notifications/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const body = (req.body || {}) as Record<string, unknown>;
    const patch = {
      dailyMissionAlerts: body.dailyMissionAlerts !== false,
      pendingTaskReminders: body.pendingTaskReminders !== false,
      deadlineApproachAlerts: body.deadlineApproachAlerts !== false,
      taskExpiryAlerts: body.taskExpiryAlerts !== false,
      submissionApprovalAlerts: body.submissionApprovalAlerts !== false,
      streakReminders: body.streakReminders !== false,
      competitionAnnouncements: body.competitionAnnouncements !== false,
      weeklyResults: body.weeklyResults !== false,
      updatedAt: new Date(),
    };
    await db
      .insert(notificationPreferences)
      .values({ userUid: uid, ...patch })
      .onConflictDoUpdate({ target: notificationPreferences.userUid, set: patch });
    res.json({ preferences: { userUid: uid, ...patch } });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save preferences.' });
  }
});

dailyMissionsRouter.post('/missions/notifications/mark-read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const notifId = req.body?.id ? Number(req.body.id) : null;
    if (notifId && Number.isInteger(notifId)) {
      await db
        .update(missionNotifications)
        .set({ isRead: true })
        .where(and(eq(missionNotifications.id, notifId), eq(missionNotifications.userUid, uid)));
    } else {
      await db.update(missionNotifications).set({ isRead: true }).where(eq(missionNotifications.userUid, uid));
    }
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update notifications.' });
  }
});

dailyMissionsRouter.post('/missions/notifications/sync-reminders', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMissionCatalogSeeded();
    const uid = req.platformUser!.uid;
    const todayKey = getTodayIstKey();
    const weekday = getWeekdayKeyIst();
    const special = WEEKLY_SPECIALS.find((w) => w.key === weekday);

    await sendNotificationIfAllowed({
      userUid: uid,
      notifType: 'daily_mission',
      title: `Today's Special: ${special?.theme || 'Daily Mission'}`,
      message: `Complete today's mission to stay sharp. ${special?.focus || ''}`,
      actionRoute: '/missions',
      dedupeKey: `daily_special_${todayKey}`,
    });

    const [streak] = await db.select().from(studentStreaks).where(eq(studentStreaks.userUid, uid)).limit(1);
    if (streak && streak.currentStreak > 0 && streak.lastActiveDate !== todayKey) {
      await sendNotificationIfAllowed({
        userUid: uid,
        notifType: 'streak_reminder',
        title: `Keep your ${streak.currentStreak}-day streak alive`,
        message: `Submit a daily mission today to protect your ${streak.currentStreak}-day streak.`,
        actionRoute: '/missions',
        dedupeKey: `streak_remind_${todayKey}`,
      });
    }

    const items = await db
      .select()
      .from(missionNotifications)
      .where(eq(missionNotifications.userUid, uid))
      .orderBy(desc(missionNotifications.createdAt))
      .limit(50);
    res.json({ notifications: items });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to sync reminders.' });
  }
});

// ---- 7. ADMIN OVERVIEW, BRANCH ANALYTICS & SUBMISSIONS ----
dailyMissionsRouter.get('/missions/admin/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canReviewSubmissions(actor)) {
      res.status(403).json({ error: 'Forbidden: Reviewer or Administrator role required.' });
      return;
    }

    await ensureMissionCatalogSeeded();
    await runTaskLifecycleSweep();
    const nowMs = Date.now();

    const [tasks, allSubs, badges, colleges, streaks, users, branchRows, groupRows] = await Promise.all([
      db.select().from(dailyTasks).orderBy(desc(dailyTasks.id)),
      db.select().from(dailyTaskSubmissions).orderBy(desc(dailyTaskSubmissions.submittedAt), desc(dailyTaskSubmissions.id)).limit(500),
      db.select().from(digitalBadges).orderBy(desc(digitalBadges.id)),
      db.select({ id: partnerColleges.id, name: partnerColleges.name }).from(partnerColleges).limit(100),
      db.select().from(studentStreaks).orderBy(desc(studentStreaks.currentStreak)).limit(100),
      db
        .select({
          uid: platformUsers.uid,
          displayName: platformUsers.displayName,
          email: platformUsers.email,
          branch: platformUsers.branch,
          yearOfStudy: platformUsers.yearOfStudy,
          semester: platformUsers.semester,
          collegeId: platformUsers.collegeId,
          collegeName: platformUsers.collegeName,
          xpTotal: platformUsers.xpTotal,
        })
        .from(platformUsers)
        .limit(400),
      db.select().from(academicBranches).orderBy(desc(academicBranches.isSystemDefault), academicBranches.name),
      db.select().from(taskStudentGroups).orderBy(desc(taskStudentGroups.id)),
    ]);

    const taskMap = new Map(tasks.map((t) => [t.id, t]));
    const scopedCollegeId = actor.roleKey === 'college_admin' && actor.collegeId ? actor.collegeId : null;
    const visibleSubs = scopedCollegeId ? allSubs.filter((s) => s.userCollegeId === scopedCollegeId) : allSubs;

    const pendingCount = visibleSubs.filter((s) => s.status === 'submitted').length;
    const approvedCount = visibleSubs.filter((s) => s.status === 'approved').length;
    const rejectedCount = visibleSubs.filter((s) => s.status === 'rejected').length;
    const lateCount = visibleSubs.filter((s) => s.isLate && s.status !== 'pending').length;
    const totalXpDistributed = visibleSubs.reduce((sum, s) => sum + (s.xpAwarded || 0), 0);
    const totalStarsDistributed = visibleSubs.reduce((sum, s) => sum + (s.starsAwarded || 0), 0);

    const markedSubs = visibleSubs.filter((s) => typeof s.marksAwarded === 'number' && s.marksAwarded !== null);
    const avgMarks =
      markedSubs.length > 0
        ? Math.round(markedSubs.reduce((sum, s) => sum + Number(s.marksAwarded || 0), 0) / markedSubs.length)
        : 0;

    // Category analytics
    const byCategory = new Map<string, { category: string; submissions: number; approvals: number }>();
    for (const cat of MISSION_CATEGORIES) byCategory.set(cat, { category: cat, submissions: 0, approvals: 0 });
    for (const s of visibleSubs) {
      const cat = taskMap.get(s.taskId)?.category || 'Other';
      const item = byCategory.get(cat) || { category: cat, submissions: 0, approvals: 0 };
      if (s.status !== 'pending') item.submissions += 1;
      if (s.status === 'approved') item.approvals += 1;
      byCategory.set(cat, item);
    }

    // Branch-wise completion rate & active branches
    const branchStats = new Map<string, { branch: string; submitted: number; approved: number; late: number; avgMarksSum: number; marksCount: number }>();
    for (const s of visibleSubs) {
      if (s.status === 'pending') continue;
      const b = s.userBranch || 'Unspecified';
      const entry = branchStats.get(b) || { branch: b, submitted: 0, approved: 0, late: 0, avgMarksSum: 0, marksCount: 0 };
      entry.submitted += 1;
      if (s.status === 'approved') entry.approved += 1;
      if (s.isLate) entry.late += 1;
      if (typeof s.marksAwarded === 'number') {
        entry.avgMarksSum += s.marksAwarded;
        entry.marksCount += 1;
      }
      branchStats.set(b, entry);
    }

    const branchCompletion = Array.from(branchStats.values())
      .map((b) => ({
        branch: b.branch,
        submitted: b.submitted,
        approved: b.approved,
        late: b.late,
        completionRate: b.submitted > 0 ? Math.round((b.approved / b.submitted) * 100) : 0,
        avgMarks: b.marksCount > 0 ? Math.round(b.avgMarksSum / b.marksCount) : 0,
      }))
      .sort((a, b) => b.submitted - a.submitted || b.completionRate - a.completionRate);

    // Top performing colleges
    const collegeStats = new Map<string, { collegeName: string; submissions: number; approved: number; totalXp: number }>();
    for (const s of visibleSubs) {
      if (s.status === 'pending') continue;
      const name = s.userCollegeName || 'Independent / Campus';
      const entry = collegeStats.get(name) || { collegeName: name, submissions: 0, approved: 0, totalXp: 0 };
      entry.submissions += 1;
      if (s.status === 'approved') entry.approved += 1;
      entry.totalXp += s.xpAwarded || 0;
      collegeStats.set(name, entry);
    }
    const topColleges = Array.from(collegeStats.values()).sort((a, b) => b.totalXp - a.totalXp || b.approved - a.approved).slice(0, 10);

    const userMap = new Map(users.map((u) => [u.uid, u]));
    const activeLearners = streaks
      .map((st) => {
        const u = userMap.get(st.userUid);
        return {
          uid: st.userUid,
          displayName: u?.displayName || st.userUid.slice(0, 8),
          branch: u?.branch || 'General',
          collegeName: u?.collegeName || 'Campus',
          collegeId: u?.collegeId || null,
          xpTotal: u?.xpTotal || 0,
          currentStreak: st.currentStreak,
          longestStreak: st.longestStreak,
          totalSubmissions: st.totalSubmissions,
          totalApproved: st.totalApproved,
          lastActiveDate: st.lastActiveDate,
        };
      })
      .filter((a) => !scopedCollegeId || a.collegeId === scopedCollegeId)
      .slice(0, 40);

    res.json({
      serverNowIso: new Date(nowMs).toISOString(),
      canManageTasks: canManageTasks(actor),
      canManageGlobal: isGlobalAdmin(actor),
      scopedCollegeId,
      summary: {
        totalTasks: tasks.length,
        activeTasks: tasks.filter((t) => computeTaskWindowState(t, nowMs).state === 'active' || computeTaskWindowState(t, nowMs).state === 'late_window').length,
        scheduledTasks: tasks.filter((t) => computeTaskWindowState(t, nowMs).state === 'scheduled').length,
        pendingReview: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        lateSubmissions: lateCount,
        avgMarks,
        totalXpDistributed,
        totalStarsDistributed,
      },
      tasks: tasks.map((t) => serializeTask(t, nowMs)),
      submissions: visibleSubs.map((s) => ({
        id: s.id,
        submissionCode: s.submissionCode || `NVRS-${String(s.id).padStart(5, '0')}`,
        taskId: s.taskId,
        taskTitle: taskMap.get(s.taskId)?.title || `Mission #${s.taskId}`,
        taskCategory: taskMap.get(s.taskId)?.category || '',
        taskDifficulty: taskMap.get(s.taskId)?.difficulty || '',
        taskXpReward: taskMap.get(s.taskId)?.xpReward || 0,
        taskStarReward: taskMap.get(s.taskId)?.starReward || 0,
        userUid: s.userUid,
        userName: s.userName,
        userBranch: s.userBranch,
        userYear: s.userYear,
        userSemester: s.userSemester,
        userCollegeId: s.userCollegeId,
        userCollegeName: s.userCollegeName,
        userPhotoUrl: s.userPhotoUrl,
        status: s.status,
        submissionText: s.submissionText,
        projectLink: s.projectLink,
        githubUrl: s.githubUrl,
        videoUrl: s.videoUrl,
        attachmentName: s.attachmentName,
        attachmentMimeType: s.attachmentMimeType,
        attachmentSizeBytes: s.attachmentSizeBytes,
        hasProtectedFile: Boolean(s.attachmentStoragePath || s.attachmentDataUrl),
        isLate: Boolean(s.isLate),
        lateByMinutes: s.lateByMinutes || 0,
        marksAwarded: s.marksAwarded,
        maxMarks: s.maxMarks || 100,
        starsAwarded: s.starsAwarded || 0,
        attemptCount: s.attemptCount,
        reviewFeedback: s.reviewFeedback,
        reviewedByName: s.reviewedByName,
        xpAwarded: s.xpAwarded,
        submittedAt: s.submittedAt,
        reviewedAt: s.reviewedAt,
      })),
      analytics: {
        byCategory: Array.from(byCategory.values()).filter((c) => c.submissions > 0 || c.approvals > 0),
        byBranch: branchCompletion.map((b) => ({ branch: b.branch, count: b.submitted })),
        branchCompletion,
        topColleges,
        statusBreakdown: [
          { name: 'Pending Review', value: pendingCount, color: '#F59E0B' },
          { name: 'Approved', value: approvedCount, color: '#10B981' },
          { name: 'Rejected', value: rejectedCount, color: '#F43F5E' },
          { name: 'Late Submissions', value: lateCount, color: '#FF9933' },
        ],
      },
      activeLearners,
      badges,
      colleges,
      branches: branchRows.map(serializeBranch),
      groups: groupRows.map(serializeGroup),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load admin mission console.' });
  }
});

// ---- 7b. ADMIN STUDENT SEARCH PICKER ----
dailyMissionsRouter.get('/missions/admin/students', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const q = String(req.query.q || '').trim().toLowerCase();
    const rows = await db
      .select({
        uid: platformUsers.uid,
        displayName: platformUsers.displayName,
        email: platformUsers.email,
        branch: platformUsers.branch,
        yearOfStudy: platformUsers.yearOfStudy,
        semester: platformUsers.semester,
        collegeId: platformUsers.collegeId,
        collegeName: platformUsers.collegeName,
      })
      .from(platformUsers)
      .where(eq(platformUsers.accountStatus, 'active'))
      .limit(250);

    const filtered = rows
      .filter((r) => (actor.roleKey !== 'college_admin' || !actor.collegeId || r.collegeId === actor.collegeId))
      .filter((r) => !q || `${r.displayName} ${r.email} ${r.branch} ${r.collegeName}`.toLowerCase().includes(q))
      .slice(0, 60);

    res.json({ students: filtered });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to search students.' });
  }
});

// ---- 7c. DYNAMIC BRANCH MANAGEMENT CRUD ----
dailyMissionsRouter.post('/missions/admin/branches', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const name = sanitizeText(body.name, 120);
    const code = (sanitizeText(body.code, 20) || name.replace(/[^a-zA-Z0-9]+/g, '_')).toUpperCase().slice(0, 20);
    if (name.length < 2 || code.length < 2) {
      res.status(400).json({ error: 'Branch name and code are required.' });
      return;
    }
    const aliases = Array.from(
      new Set([
        code.toLowerCase(),
        name.toLowerCase(),
        ...sanitizeStringArray(body.aliases, 15, 50).map((a) => a.toLowerCase()),
      ])
    );

    const [created] = await db
      .insert(academicBranches)
      .values({
        code,
        name,
        shortName: sanitizeText(body.shortName, 30) || code,
        description: sanitizeText(body.description, 240),
        colorHex: /^#[0-9A-Fa-f]{6}$/.test(String(body.colorHex || '')) ? String(body.colorHex) : '#06B6D4',
        aliasesJson: JSON.stringify(aliases),
        isActive: body.isActive !== false,
        isSystemDefault: false,
        createdByUid: actor.uid,
      })
      .returning();

    res.status(201).json({ branch: serializeBranch(created) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create branch (code may already exist).' });
  }
});

dailyMissionsRouter.put('/missions/admin/branches/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const id = Number(req.params.id);
    const [existing] = await db.select().from(academicBranches).where(eq(academicBranches.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Branch not found.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const [updated] = await db
      .update(academicBranches)
      .set({
        name: body.name !== undefined ? sanitizeText(body.name, 120) : existing.name,
        shortName: body.shortName !== undefined ? sanitizeText(body.shortName, 30) : existing.shortName,
        description: body.description !== undefined ? sanitizeText(body.description, 240) : existing.description,
        colorHex: /^#[0-9A-Fa-f]{6}$/.test(String(body.colorHex || '')) ? String(body.colorHex) : existing.colorHex,
        aliasesJson: body.aliases !== undefined ? JSON.stringify(sanitizeStringArray(body.aliases, 15, 50).map((a) => a.toLowerCase())) : existing.aliasesJson,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(academicBranches.id, id))
      .returning();
    res.json({ branch: serializeBranch(updated) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update branch.' });
  }
});

dailyMissionsRouter.delete('/missions/admin/branches/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!isGlobalAdmin(actor)) {
      res.status(403).json({ error: 'Only Global Admins can delete branches.' });
      return;
    }
    const id = Number(req.params.id);
    const [existing] = await db.select().from(academicBranches).where(eq(academicBranches.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Branch not found.' });
      return;
    }
    if (existing.isSystemDefault) {
      res.status(400).json({ error: 'System default branches can be paused, not deleted.' });
      return;
    }
    await db.delete(academicBranches).where(eq(academicBranches.id, id));
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete branch.' });
  }
});

// ---- 7d. STUDENT GROUPS CRUD ----
dailyMissionsRouter.post('/missions/admin/groups', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const name = sanitizeText(body.name, 100);
    if (name.length < 2) {
      res.status(400).json({ error: 'Group name is required.' });
      return;
    }
    const [created] = await db
      .insert(taskStudentGroups)
      .values({
        name,
        description: sanitizeText(body.description, 300),
        branchCode: sanitizeText(body.branchCode, 30).toUpperCase(),
        collegeId: actor.roleKey === 'college_admin' && actor.collegeId ? actor.collegeId : Number(body.collegeId) || null,
        memberUidsJson: JSON.stringify(sanitizeStringArray(body.memberUids, 200, 128)),
        createdByUid: actor.uid,
        createdByName: actor.displayName,
      })
      .returning();
    res.status(201).json({ group: serializeGroup(created) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create group.' });
  }
});

dailyMissionsRouter.put('/missions/admin/groups/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const id = Number(req.params.id);
    const [existing] = await db.select().from(taskStudentGroups).where(eq(taskStudentGroups.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const [updated] = await db
      .update(taskStudentGroups)
      .set({
        name: body.name !== undefined ? sanitizeText(body.name, 100) : existing.name,
        description: body.description !== undefined ? sanitizeText(body.description, 300) : existing.description,
        branchCode: body.branchCode !== undefined ? sanitizeText(body.branchCode, 30).toUpperCase() : existing.branchCode,
        memberUidsJson: body.memberUids !== undefined ? JSON.stringify(sanitizeStringArray(body.memberUids, 200, 128)) : existing.memberUidsJson,
        updatedAt: new Date(),
      })
      .where(eq(taskStudentGroups.id, id))
      .returning();
    res.json({ group: serializeGroup(updated) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update group.' });
  }
});

dailyMissionsRouter.delete('/missions/admin/groups/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    await db.delete(taskStudentGroups).where(eq(taskStudentGroups.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete group.' });
  }
});

// ---- 8. CREATE / EDIT / DUPLICATE / STATUS / DELETE SCHEDULED TASKS ----
function parseTaskWriteFields(body: Record<string, unknown>, actor: AuthRequest['platformUser'], existing?: typeof dailyTasks.$inferSelect) {
  const rawDiff = body.difficulty !== undefined ? sanitizeText(body.difficulty, 40) : existing?.difficulty || 'Beginner';
  const difficulty: MissionDifficulty = isValidDifficulty(rawDiff) ? rawDiff : 'Beginner';
  const defaultXp = DIFFICULTY_XP_MAP[difficulty];
  const requestedXp = Number(body.xpReward);
  const xpReward =
    isGlobalAdmin(actor) && Number.isFinite(requestedXp) && requestedXp >= 5 && requestedXp <= 1000
      ? Math.round(requestedXp)
      : existing?.xpReward ?? defaultXp;

  const starReward =
    body.starReward !== undefined
      ? Math.max(0, Math.min(25, Math.round(Number(body.starReward) || 0)))
      : existing?.starReward ?? 0;

  const maxAttempts =
    body.maxAttempts !== undefined
      ? Math.max(1, Math.min(10, Math.round(Number(body.maxAttempts) || 1)))
      : existing?.maxAttempts ?? 1;

  const scheduleMode = VALID_SCHEDULE_MODES.has(String(body.scheduleMode))
    ? String(body.scheduleMode)
    : existing?.scheduleMode || 'daily';

  const taskType = ['daily', 'weekly', 'special'].includes(String(body.taskType))
    ? String(body.taskType)
    : scheduleMode === 'weekly'
    ? 'weekly'
    : scheduleMode === 'emergency'
    ? 'special'
    : existing?.taskType || 'daily';

  let targetScope = VALID_SCOPES.has(String(body.targetScope))
    ? String(body.targetScope)
    : existing?.targetScope || 'all';

  let targetCollegeIds =
    body.targetCollegeIds !== undefined
      ? (Array.isArray(body.targetCollegeIds) ? body.targetCollegeIds : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50)
      : existing
      ? parseJsonArray<number>(existing.targetCollegeIdsJson)
      : [];

  if (actor?.roleKey === 'college_admin' && actor.collegeId) {
    targetCollegeIds = [actor.collegeId];
    if (targetScope === 'all') targetScope = 'college';
  }

  const startDate = (body.startDate !== undefined ? sanitizeText(body.startDate, 20) : existing?.startDate) || getTodayIstKey();
  const startTimeIst = normalizeTimeStr(
    body.startTimeIst !== undefined ? String(body.startTimeIst) : existing?.startTimeIst,
    '00:00'
  );
  const deadlineDate =
    (body.deadlineDate !== undefined ? sanitizeText(body.deadlineDate, 20) : existing?.deadlineDate) || addDaysKey(getTodayIstKey(), 7);
  const deadlineTimeIst = normalizeTimeStr(
    body.deadlineTimeIst !== undefined ? String(body.deadlineTimeIst) : existing?.deadlineTimeIst,
    '23:59'
  );

  const startAt = istDateTimeToUtcDate(startDate, startTimeIst, '00:00');
  const deadlineAt = istDateTimeToUtcDate(deadlineDate, deadlineTimeIst, '23:59');

  const allowLateSubmission =
    body.allowLateSubmission !== undefined ? Boolean(body.allowLateSubmission) : Boolean(existing?.allowLateSubmission);
  const lateGraceMinutes = allowLateSubmission
    ? Math.max(0, Math.min(10080, Math.round(Number(body.lateGraceMinutes ?? existing?.lateGraceMinutes ?? 0))))
    : 0;

  const allowedFileTypes =
    body.allowedFileTypes !== undefined
      ? sanitizeStringArray(body.allowedFileTypes, 4, 16).filter((x) => VALID_FILE_CATEGORIES.has(x))
      : existing
      ? parseJsonArray<string>(existing.allowedFileTypesJson)
      : ['pdf', 'image', 'doc', 'zip'];

  const maxFileSizeKb =
    body.maxFileSizeKb !== undefined
      ? Math.max(64, Math.min(4096, Math.round(Number(body.maxFileSizeKb) || 2048)))
      : existing?.maxFileSizeKb ?? 2048;

  const nowMs = Date.now();
  let lifecycleStatus = VALID_LIFECYCLE.has(String(body.lifecycleStatus))
    ? String(body.lifecycleStatus)
    : body.isActive === false
    ? 'paused'
    : existing?.lifecycleStatus || 'published';

  if (lifecycleStatus === 'published' && startAt && startAt.getTime() > nowMs) {
    lifecycleStatus = 'scheduled';
  }
  const isActive = lifecycleStatus !== 'paused' && lifecycleStatus !== 'draft';

  return {
    title: body.title !== undefined ? sanitizeText(body.title, 160) : existing?.title || '',
    description: body.description !== undefined ? sanitizeText(body.description, 2000) : existing?.description || '',
    instructions: body.instructions !== undefined ? sanitizeText(body.instructions, 3000) : existing?.instructions || '',
    category: body.category !== undefined ? sanitizeText(body.category, 80) : existing?.category || 'Innovation Challenge',
    difficulty,
    xpReward,
    starReward,
    maxAttempts,
    taskType,
    scheduleMode,
    weeklyDayKey:
      body.weeklyDayKey !== undefined
        ? WEEKLY_SPECIALS.some((w) => w.key === body.weeklyDayKey)
          ? String(body.weeklyDayKey)
          : ''
        : existing?.weeklyDayKey || '',
    targetScope,
    targetBranchesJson:
      body.targetBranches !== undefined
        ? JSON.stringify(sanitizeStringArray(body.targetBranches, 25, 80))
        : existing?.targetBranchesJson || '[]',
    targetCollegeIdsJson: JSON.stringify(targetCollegeIds),
    targetYearsJson:
      body.targetYears !== undefined
        ? JSON.stringify(sanitizeStringArray(body.targetYears, 10, 40))
        : existing?.targetYearsJson || '[]',
    targetSemestersJson:
      body.targetSemesters !== undefined
        ? JSON.stringify(sanitizeStringArray(body.targetSemesters, 12, 40))
        : existing?.targetSemestersJson || '[]',
    targetStudentUidsJson:
      body.targetStudentUids !== undefined
        ? JSON.stringify(sanitizeStringArray(body.targetStudentUids, 200, 128))
        : existing?.targetStudentUidsJson || '[]',
    targetGroupIdsJson:
      body.targetGroupIds !== undefined
        ? JSON.stringify((Array.isArray(body.targetGroupIds) ? body.targetGroupIds : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50))
        : existing?.targetGroupIdsJson || '[]',
    submissionTypesJson:
      body.submissionTypes !== undefined
        ? JSON.stringify(sanitizeStringArray(body.submissionTypes, 10, 20))
        : existing?.submissionTypesJson || JSON.stringify(['text', 'link', 'github', 'image', 'pdf', 'doc', 'zip', 'video']),
    allowedFileTypesJson: JSON.stringify(allowedFileTypes.length > 0 ? allowedFileTypes : ['pdf', 'image']),
    maxFileSizeKb,
    attachmentsJson:
      body.attachments !== undefined ? JSON.stringify(sanitizeTaskAttachments(body.attachments)) : existing?.attachmentsJson || '[]',
    startDate,
    startTimeIst,
    deadlineDate,
    deadlineTimeIst,
    startAt,
    deadlineAt,
    allowLateSubmission,
    lateGraceMinutes,
    lifecycleStatus,
    isActive,
    isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : Boolean(existing?.isFeatured),
  };
}

dailyMissionsRouter.post('/missions/admin/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden: Missing permission to create tasks.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const parsed = parseTaskWriteFields(body, actor);
    if (parsed.title.length < 3) {
      res.status(400).json({ error: 'Task title must be at least 3 characters.' });
      return;
    }
    if (parsed.startAt && parsed.deadlineAt && parsed.deadlineAt.getTime() <= parsed.startAt.getTime()) {
      res.status(400).json({ error: 'Submission deadline (IST) must be after the task start time (IST).' });
      return;
    }

    const [created] = await db
      .insert(dailyTasks)
      .values({
        ...parsed,
        publishedAt: parsed.lifecycleStatus === 'published' ? new Date() : null,
        createdByUid: actor.uid,
        createdByName: actor.displayName,
      })
      .returning();

    // Notify ONLY eligible students when requested
    if (body.notifyStudents === true && created.lifecycleStatus !== 'draft' && created.lifecycleStatus !== 'paused') {
      const [recipients, branchDefs, allGroups] = await Promise.all([
        db
          .select({
            uid: platformUsers.uid,
            branch: platformUsers.branch,
            collegeId: platformUsers.collegeId,
            yearOfStudy: platformUsers.yearOfStudy,
            semester: platformUsers.semester,
          })
          .from(platformUsers)
          .where(eq(platformUsers.accountStatus, 'active'))
          .limit(300),
        loadBranchDefs(),
        db.select({ id: taskStudentGroups.id, memberUidsJson: taskStudentGroups.memberUidsJson }).from(taskStudentGroups),
      ]);

      const criteria = taskCriteriaFromRow(created);
      const isWeekly = created.scheduleMode === 'weekly' || created.taskType === 'weekly';
      for (const r of recipients) {
        const gSet = new Set<number>();
        for (const g of allGroups) {
          if (parseJsonArray<string>(g.memberUidsJson).includes(r.uid)) gSet.add(g.id);
        }
        const check = isTaskEligibleForStudent(criteria, r, gSet, branchDefs);
        if (!check.eligible) continue;
        await sendNotificationIfAllowed({
          userUid: r.uid,
          notifType: isWeekly ? 'weekly_result' : 'daily_mission',
          title: `${created.scheduleMode === 'emergency' ? 'Special Challenge' : isWeekly ? 'New Weekly Challenge' : 'New Task'}: ${created.title}`,
          message: `${created.category} · +${created.xpReward} XP${created.starReward > 0 ? ` · +${created.starReward}★` : ''}. Due ${formatIstDateTime(created.deadlineAt)}.`,
          actionRoute: '/missions',
          dedupeKey: `new_task_${created.id}`,
        });
      }
    }

    await writeAuditLog({
      action: 'CREATE_DAILY_TASK',
      entityType: 'daily_task',
      entityId: String(created.id),
      summary: `Created task "${created.title}" (${created.targetScope}, ${created.xpReward} XP, ${created.starReward}★)`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorName: actor.displayName,
    });

    res.status(201).json({ task: serializeTask(created) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create task.' });
  }
});

dailyMissionsRouter.put('/missions/admin/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const taskId = Number(req.params.id);
    const [existing] = await db.select().from(dailyTasks).where(eq(dailyTasks.id, taskId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (actor.roleKey === 'college_admin' && existing.createdByUid !== actor.uid) {
      res.status(403).json({ error: 'College Admins can only edit tasks they created.' });
      return;
    }

    const parsed = parseTaskWriteFields((req.body || {}) as Record<string, unknown>, actor, existing);
    if (parsed.startAt && parsed.deadlineAt && parsed.deadlineAt.getTime() <= parsed.startAt.getTime()) {
      res.status(400).json({ error: 'Submission deadline (IST) must be after the task start time (IST).' });
      return;
    }

    const [updated] = await db
      .update(dailyTasks)
      .set({ ...parsed, updatedAt: new Date() })
      .where(eq(dailyTasks.id, taskId))
      .returning();

    res.json({ task: serializeTask(updated) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update task.' });
  }
});

dailyMissionsRouter.post('/missions/admin/tasks/:id/duplicate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const taskId = Number(req.params.id);
    const [existing] = await db.select().from(dailyTasks).where(eq(dailyTasks.id, taskId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const [copy] = await db
      .insert(dailyTasks)
      .values({
        title: `${existing.title} (Copy)`.slice(0, 160),
        description: existing.description,
        instructions: existing.instructions,
        category: existing.category,
        difficulty: existing.difficulty,
        xpReward: existing.xpReward,
        starReward: existing.starReward,
        maxAttempts: existing.maxAttempts,
        taskType: existing.taskType,
        scheduleMode: existing.scheduleMode,
        weeklyDayKey: existing.weeklyDayKey,
        targetScope: existing.targetScope,
        targetBranchesJson: existing.targetBranchesJson,
        targetCollegeIdsJson: existing.targetCollegeIdsJson,
        targetYearsJson: existing.targetYearsJson,
        targetSemestersJson: existing.targetSemestersJson,
        targetStudentUidsJson: existing.targetStudentUidsJson,
        targetGroupIdsJson: existing.targetGroupIdsJson,
        targetSkillsJson: existing.targetSkillsJson,
        submissionTypesJson: existing.submissionTypesJson,
        allowedFileTypesJson: existing.allowedFileTypesJson,
        maxFileSizeKb: existing.maxFileSizeKb,
        attachmentsJson: existing.attachmentsJson,
        startDate: existing.startDate,
        startTimeIst: existing.startTimeIst,
        deadlineDate: existing.deadlineDate,
        deadlineTimeIst: existing.deadlineTimeIst,
        startAt: existing.startAt,
        deadlineAt: existing.deadlineAt,
        allowLateSubmission: existing.allowLateSubmission,
        lateGraceMinutes: existing.lateGraceMinutes,
        lifecycleStatus: 'draft',
        isActive: false,
        isFeatured: false,
        createdByUid: actor.uid,
        createdByName: actor.displayName,
      })
      .returning();
    res.status(201).json({ task: serializeTask(copy) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to duplicate task.' });
  }
});

dailyMissionsRouter.post('/missions/admin/tasks/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const taskId = Number(req.params.id);
    const nextStatus = String(req.body?.status || '');
    if (!['draft', 'scheduled', 'published', 'paused'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const [existing] = await db.select().from(dailyTasks).where(eq(dailyTasks.id, taskId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const isActive = nextStatus === 'published' || nextStatus === 'scheduled';
    const [updated] = await db
      .update(dailyTasks)
      .set({
        lifecycleStatus: nextStatus,
        isActive,
        publishedAt: nextStatus === 'published' ? existing.publishedAt || new Date() : existing.publishedAt,
        updatedAt: new Date(),
      })
      .where(eq(dailyTasks.id, taskId))
      .returning();
    res.json({ task: serializeTask(updated) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update status.' });
  }
});

dailyMissionsRouter.delete('/missions/admin/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const taskId = Number(req.params.id);
    const [existing] = await db.select().from(dailyTasks).where(eq(dailyTasks.id, taskId)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (actor.roleKey === 'college_admin' && existing.createdByUid !== actor.uid) {
      res.status(403).json({ error: 'College Admins can only delete tasks they created.' });
      return;
    }
    await db.delete(dailyTasks).where(eq(dailyTasks.id, taskId));
    await writeAuditLog({
      action: 'DELETE_DAILY_TASK',
      entityType: 'daily_task',
      entityId: String(taskId),
      summary: `Deleted task "${existing.title}"`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorName: actor.displayName,
    });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete task.' });
  }
});

// ---- 9. REVIEW SUBMISSION: MARKS, APPROVE/REJECT (INCLUDING LATE), XP + STARS ----
dailyMissionsRouter.post('/missions/admin/submissions/:id/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canReviewSubmissions(actor)) {
      res.status(403).json({ error: 'Forbidden: Mentor or Administrator permission required.' });
      return;
    }

    const subId = Number(req.params.id);
    if (!Number.isInteger(subId) || subId <= 0) {
      res.status(400).json({ error: 'Invalid submission ID.' });
      return;
    }

    const decision = String(req.body?.decision || '');
    const feedback = sanitizeText(req.body?.feedback, 1200);
    const rawMarks = req.body?.marksAwarded;
    const marksAwarded =
      rawMarks !== undefined && rawMarks !== null && rawMarks !== ''
        ? Math.max(0, Math.min(100, Math.round(Number(rawMarks))))
        : null;

    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ error: 'Decision must be "approved" or "rejected".' });
      return;
    }

    const [sub] = await db.select().from(dailyTaskSubmissions).where(eq(dailyTaskSubmissions.id, subId)).limit(1);
    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }
    if (actor.roleKey === 'college_admin' && actor.collegeId && sub.userCollegeId !== actor.collegeId) {
      res.status(403).json({ error: 'You can only review submissions from your assigned college.' });
      return;
    }
    if (sub.userUid === actor.uid && actor.roleKey !== 'super_admin') {
      res.status(403).json({ error: 'You cannot review or approve your own submission.' });
      return;
    }
    if (sub.status === 'approved') {
      res.status(409).json({ error: 'This submission has already been approved and rewarded.' });
      return;
    }

    const [task] = await db.select().from(dailyTasks).where(eq(dailyTasks.id, sub.taskId)).limit(1);
    if (!task) {
      res.status(404).json({ error: 'Parent task not found.' });
      return;
    }

    const now = new Date();
    let xpGranted = 0;
    let starsGranted = 0;
    let streakSummary: { currentStreak: number; unlockedTitles: string[] } | null = null;

    if (decision === 'approved') {
      // STRICT SERVER-SIDE XP & STAR VALIDATION: Use DB task rewards, unique ledger indexes block duplicates
      const grantedXp = await awardVerifiedXp({
        userUid: sub.userUid,
        sourceType: 'task_approval',
        sourceId: String(sub.taskId),
        amount: task.xpReward,
        reason: `Completed task: ${task.title}${sub.isLate ? ' (late approved)' : ''}`,
        category: task.category,
        collegeId: sub.userCollegeId,
        collegeName: sub.userCollegeName,
        branch: sub.userBranch,
        awardedByUid: actor.uid,
        awardedByName: actor.displayName,
      });
      xpGranted = grantedXp ? task.xpReward : 0;

      if (task.starReward > 0) {
        const grantedStars = await awardVerifiedStars({
          userUid: sub.userUid,
          sourceType: 'task_approval',
          sourceId: String(sub.taskId),
          stars: task.starReward,
          reason: `Rank star reward: ${task.title}`,
          awardedByUid: actor.uid,
          awardedByName: actor.displayName,
        });
        starsGranted = grantedStars ? task.starReward : 0;
      }

      await db
        .update(dailyTaskSubmissions)
        .set({
          status: 'approved',
          marksAwarded: marksAwarded !== null ? marksAwarded : sub.marksAwarded,
          reviewedByUid: actor.uid,
          reviewedByName: actor.displayName,
          reviewFeedback: feedback || 'Great work! Verified and rewarded.',
          reviewedAt: now,
          xpAwarded: grantedXp ? task.xpReward : sub.xpAwarded,
          starsAwarded: starsGranted > 0 ? starsGranted : sub.starsAwarded,
          xpAwardedAt: grantedXp ? now : sub.xpAwardedAt,
          updatedAt: now,
        })
        .where(eq(dailyTaskSubmissions.id, subId));

      await db
        .update(dailyTasks)
        .set({ approvalsCount: sql`${dailyTasks.approvalsCount} + 1`, updatedAt: now })
        .where(eq(dailyTasks.id, task.id));

      streakSummary = await recordApprovedActivityAndBadges({
        userUid: sub.userUid,
        collegeId: sub.userCollegeId,
        collegeName: sub.userCollegeName,
        branch: sub.userBranch,
        isWeeklyTask: task.taskType === 'weekly' || task.difficulty === 'Weekly',
        reviewerUid: actor.uid,
        reviewerName: actor.displayName,
      });

      await sendNotificationIfAllowed({
        userUid: sub.userUid,
        notifType: 'submission_approved',
        title: `Approved: +${xpGranted} XP${starsGranted > 0 ? ` · +${starsGranted}★` : ''}`,
        message: `"${task.title}" was approved by ${actor.displayName}${marksAwarded !== null ? ` (Score: ${marksAwarded}/100)` : ''}.${feedback ? ` Feedback: ${feedback}` : ''}`,
        actionRoute: '/missions',
      });
    } else {
      await db
        .update(dailyTaskSubmissions)
        .set({
          status: 'rejected',
          marksAwarded: marksAwarded !== null ? marksAwarded : sub.marksAwarded,
          reviewedByUid: actor.uid,
          reviewedByName: actor.displayName,
          reviewFeedback: feedback || 'Please revise your submission based on instructions and resubmit.',
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(dailyTaskSubmissions.id, subId));

      await sendNotificationIfAllowed({
        userUid: sub.userUid,
        notifType: 'submission_rejected',
        title: `Revision Requested: ${task.title}`,
        message: feedback || 'Your submission needs updates before XP can be awarded.',
        actionRoute: '/missions',
      });
    }

    await writeAuditLog({
      action: decision === 'approved' ? 'APPROVE_MISSION_SUBMISSION' : 'REJECT_MISSION_SUBMISSION',
      entityType: 'daily_task_submission',
      entityId: String(subId),
      summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} ${sub.userName}'s submission for "${task.title}"${xpGranted > 0 ? ` (+${xpGranted} XP)` : ''}${starsGranted > 0 ? ` (+${starsGranted}★)` : ''}${sub.isLate ? ' [Late]' : ''}`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorName: actor.displayName,
    });

    res.json({
      ok: true,
      decision,
      xpAwarded: xpGranted,
      starsAwarded: starsGranted,
      marksAwarded,
      streak: streakSummary,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to review submission.' });
  }
});

// ---- 10. MANAGE BADGES & BROADCAST ALERTS ----
dailyMissionsRouter.post('/missions/admin/badges', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor) && !hasPermission(actor, 'issue_badges')) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 80);
    const code = (sanitizeText(body.code, 40) || title.toUpperCase().replace(/[^A-Z0-9]+/g, '_')).slice(0, 40);
    if (!title || !code) {
      res.status(400).json({ error: 'Badge title and code are required.' });
      return;
    }
    const [created] = await db
      .insert(digitalBadges)
      .values({
        code,
        title,
        description: sanitizeText(body.description, 240),
        category: sanitizeText(body.category, 60) || 'Daily Missions',
        colorHex: /^#[0-9A-Fa-f]{6}$/.test(String(body.colorHex || '')) ? String(body.colorHex) : '#FF9933',
        xpBonus: Math.max(0, Math.min(500, Math.round(Number(body.xpBonus) || 0))),
        criteriaText: sanitizeText(body.criteriaText, 120),
        active: true,
      })
      .returning();
    res.status(201).json({ badge: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create badge.' });
  }
});

dailyMissionsRouter.post('/missions/admin/broadcast', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canManageTasks(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const notifType = ['daily_mission', 'competition', 'weekly_result', 'streak_reminder'].includes(String(body.notifType))
      ? (String(body.notifType) as 'daily_mission' | 'competition' | 'weekly_result' | 'streak_reminder')
      : 'competition';
    const title = sanitizeText(body.title, 140);
    const message = sanitizeText(body.message, 450);
    if (title.length < 3 || message.length < 5) {
      res.status(400).json({ error: 'Announcement title and message are required.' });
      return;
    }
    const users = await db
      .select({ uid: platformUsers.uid, collegeId: platformUsers.collegeId })
      .from(platformUsers)
      .where(eq(platformUsers.accountStatus, 'active'))
      .limit(250);

    let sent = 0;
    for (const u of users) {
      if (actor.roleKey === 'college_admin' && actor.collegeId && u.collegeId !== actor.collegeId) continue;
      await sendNotificationIfAllowed({ userUid: u.uid, notifType, title, message, actionRoute: '/missions' });
      sent += 1;
    }
    res.json({ ok: true, sent });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to send announcement.' });
  }
});

// ---- 11. FILTERED SUBMISSION REPORT CSV EXPORT ----
dailyMissionsRouter.get('/missions/admin/export-csv', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!canReviewSubmissions(actor)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const branchFilter = String(req.query.branch || '').trim();
    const statusFilter = String(req.query.status || '').trim();
    const lateOnly = req.query.lateOnly === 'true';
    const collegeFilter = req.query.collegeId ? Number(req.query.collegeId) : null;
    const branchDefs = await loadBranchDefs();

    const tasks = await db.select().from(dailyTasks);
    const taskMap = new Map(tasks.map((t) => [t.id, t]));
    const subs = await db.select().from(dailyTaskSubmissions).orderBy(desc(dailyTaskSubmissions.submittedAt)).limit(2000);
    const scopedCollegeId = actor.roleKey === 'college_admin' && actor.collegeId ? actor.collegeId : null;

    const filtered = subs.filter((s) => {
      if (scopedCollegeId && s.userCollegeId !== scopedCollegeId) return false;
      if (collegeFilter && s.userCollegeId !== collegeFilter) return false;
      if (statusFilter && statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (lateOnly && !s.isLate) return false;
      if (branchFilter && !matchStudentBranch(s.userBranch, [branchFilter], branchDefs)) return false;
      return true;
    });

    const header = [
      'Receipt ID',
      'Task Title',
      'Category',
      'Difficulty',
      'Student Name',
      'Branch',
      'Year',
      'Semester',
      'College',
      'Status',
      'Late Submission',
      'Late By (min)',
      'Marks (/100)',
      'XP Awarded',
      'Stars Awarded',
      'Attempt #',
      'Project Link',
      'GitHub Link',
      'Video Link',
      'Attachment',
      'Reviewer',
      'Feedback',
      'Submitted At (IST)',
      'Reviewed At (IST)',
    ]
      .map(csvEscape)
      .join(',');

    const lines = filtered.map((s) => {
      const t = taskMap.get(s.taskId);
      return [
        s.submissionCode || `NVRS-${String(s.id).padStart(5, '0')}`,
        t?.title || `Task #${s.taskId}`,
        t?.category || '',
        t?.difficulty || '',
        s.userName,
        s.userBranch,
        s.userYear,
        s.userSemester,
        s.userCollegeName,
        s.status,
        s.isLate ? 'YES' : 'NO',
        s.lateByMinutes || 0,
        s.marksAwarded ?? '',
        s.xpAwarded,
        s.starsAwarded || 0,
        s.attemptCount,
        s.projectLink,
        s.githubUrl,
        s.videoUrl,
        s.attachmentName,
        s.reviewedByName,
        s.reviewFeedback,
        s.submittedAt ? formatIstDateTime(s.submittedAt) : '',
        s.reviewedAt ? formatIstDateTime(s.reviewedAt) : '',
      ]
        .map(csvEscape)
        .join(',');
    });

    const csv = [header, ...lines].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="navaras-branch-tasks-${getTodayIstKey()}.csv"`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to export CSV report.' });
  }
});
