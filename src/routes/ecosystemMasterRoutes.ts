import express from 'express';
import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  earningApplications,
  earningOpportunities,
  hiringOpportunities,
  innovationCompetitions,
  levelThresholds,
  paymentReceipts,
  paymentRecords,
  platformUsers,
  studentXpLedger,
  walletTransactions,
  xpRules,
} from '../db/schema.ts';
import { safeJsonArray, sanitizeExternalUrl, sanitizeStringArray, sanitizeText } from '../db/platformService.ts';
import { writeAuditLog } from '../db/service.ts';
import { getTodayIstKey } from '../lib/dailyMissionsConstants.ts';
import { hasPermission, requireAnyPermission, requireAuth, type AuthRequest } from '../middleware/auth.ts';

export const ecosystemMasterRouter = express.Router();

const EARNING_CATEGORIES = new Set([
  'freelance',
  'paid_internship',
  'internal_work',
  'sponsored_competition',
  'company_project',
  'approved_task_reward',
  'project_marketplace',
]);
const REWARD_TYPES = new Set(['fixed', 'monthly', 'milestone', 'hourly', 'prize_pool']);
const OPP_STATUSES = new Set(['draft', 'published', 'closed']);
const APP_STATUSES = new Set(['applied', 'under_review', 'shortlisted', 'selected', 'rejected']);
const WALLET_STATUSES = new Set([
  'not_due',
  'pending_approval',
  'approved',
  'processing',
  'paid',
  'failed',
  'cancelled',
]);

const DEFAULT_XP_RULES = [
  { ruleKey: 'daily_login', label: 'Daily Login Check-In', description: 'Awarded once per IST day when checking in on your Student Dashboard.', xpValue: 10, dailyLimit: 1, requiresApproval: false, isEnabled: true },
  { ruleKey: 'complete_task', label: 'Completing Daily Task', description: 'Verified submission approved by mentors or reviewers.', xpValue: 25, dailyLimit: 5, requiresApproval: true, isEnabled: true },
  { ruleKey: 'finish_course', label: 'Finishing Course / Roadmap', description: 'Verified completion of a learning course or skill track.', xpValue: 60, dailyLimit: 0, requiresApproval: false, isEnabled: true },
  { ruleKey: 'upload_project', label: 'Uploading Verified Project', description: 'Publishing an approved real-world project in the Project Hub.', xpValue: 100, dailyLimit: 0, requiresApproval: true, isEnabled: true },
  { ruleKey: 'complete_challenge', label: 'Completing Innovation Challenge', description: 'Approved entry in an official NAVARAS challenge or hackathon.', xpValue: 150, dailyLimit: 0, requiresApproval: true, isEnabled: true },
  { ruleKey: 'competition_participation', label: 'Competition Participation', description: 'Verified participation in college, branch, or sponsored competitions.', xpValue: 50, dailyLimit: 0, requiresApproval: true, isEnabled: true },
  { ruleKey: 'team_collaboration', label: 'Team Collaboration Milestone', description: 'Recognized contribution inside a verified student project team.', xpValue: 40, dailyLimit: 2, requiresApproval: true, isEnabled: true },
];

const DEFAULT_LEVELS = [
  { levelNumber: 1, levelName: 'Beginner', minXp: 0, accentColor: '#64748B', badgeIcon: 'Compass' },
  { levelNumber: 2, levelName: 'Explorer', minXp: 150, accentColor: '#06B6D4', badgeIcon: 'Sparkles' },
  { levelNumber: 3, levelName: 'Creator', minXp: 450, accentColor: '#10B981', badgeIcon: 'Hammer' },
  { levelNumber: 4, levelName: 'Innovator', minXp: 900, accentColor: '#FF9933', badgeIcon: 'Flame' },
  { levelNumber: 5, levelName: 'Pro Innovator', minXp: 1800, accentColor: '#8B5CF6', badgeIcon: 'Award' },
  { levelNumber: 6, levelName: 'Elite Innovator', minXp: 3500, accentColor: '#F59E0B', badgeIcon: 'Crown' },
];

let seededMaster = false;
async function ensureMasterDefaults() {
  if (seededMaster) return;
  try {
    await db.insert(xpRules).values(DEFAULT_XP_RULES).onConflictDoNothing();
    await db.insert(levelThresholds).values(DEFAULT_LEVELS).onConflictDoNothing();
    seededMaster = true;
  } catch (err) {
    console.error('Failed seeding XP rules / level defaults:', err);
  }
}

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function parsePositiveInt(raw: unknown, fallback = 0, max = 50_000_000): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(max, Math.round(n)));
}

function serializeEarningOpp(row: typeof earningOpportunities.$inferSelect) {
  return {
    ...row,
    skills: safeJsonArray(row.skillsJson),
  };
}

export function computeLevelFromThresholds(
  totalXp: number,
  levels: (typeof levelThresholds.$inferSelect)[]
) {
  const sorted = [...levels].sort((a, b) => a.minXp - b.minXp);
  if (sorted.length === 0) {
    return {
      levelNumber: 1,
      levelName: 'Beginner',
      accentColor: '#06B6D4',
      minXp: 0,
      nextLevelName: null as string | null,
      nextLevelXp: null as number | null,
      xpToNext: 0,
      progressPct: 100,
    };
  }
  let current = sorted[0];
  let next: (typeof levelThresholds.$inferSelect) | null = null;
  for (let i = 0; i < sorted.length; i++) {
    if (totalXp >= sorted[i].minXp) {
      current = sorted[i];
      next = sorted[i + 1] || null;
    }
  }
  if (!next) {
    return {
      levelNumber: current.levelNumber,
      levelName: current.levelName,
      accentColor: current.accentColor,
      minXp: current.minXp,
      nextLevelName: null,
      nextLevelXp: null,
      xpToNext: 0,
      progressPct: 100,
    };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct = Math.min(100, Math.max(0, Math.round(((totalXp - current.minXp) / span) * 100)));
  return {
    levelNumber: current.levelNumber,
    levelName: current.levelName,
    accentColor: current.accentColor,
    minXp: current.minXp,
    nextLevelName: next.levelName,
    nextLevelXp: next.minXp,
    xpToNext: Math.max(0, next.minXp - totalXp),
    progressPct,
  };
}

// ============================================================================
// 1. EARNING HUB (Strictly verified PAID opportunities only)
// ============================================================================

ecosystemMasterRouter.get('/earning/opportunities', async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const conditions = [
      eq(earningOpportunities.status, 'published'),
      eq(earningOpportunities.isVerifiedPaid, true),
      gt(earningOpportunities.rewardAmountInr, 0),
    ];
    if (category && category !== 'all' && EARNING_CATEGORIES.has(category)) {
      conditions.push(eq(earningOpportunities.category, category));
    }

    const rows = await db
      .select()
      .from(earningOpportunities)
      .where(and(...conditions))
      .orderBy(desc(earningOpportunities.createdAt));

    res.json({ opportunities: rows.map(serializeEarningOpp) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load earning opportunities.' });
  }
});

ecosystemMasterRouter.post('/earning/opportunities/:id/apply', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const oppId = parseIntId(req.params.id);
    if (!oppId) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }

    const [opp] = await db
      .select()
      .from(earningOpportunities)
      .where(eq(earningOpportunities.id, oppId))
      .limit(1);

    if (!opp || opp.status !== 'published' || !opp.isVerifiedPaid || opp.rewardAmountInr <= 0) {
      res.status(404).json({ error: 'This paid opportunity is no longer accepting applications.' });
      return;
    }

    if (!req.body?.termsAccepted) {
      res.status(400).json({ error: 'Please read and accept the payment conditions and terms before applying.' });
      return;
    }

    const [existing] = await db
      .select({ id: earningApplications.id })
      .from(earningApplications)
      .where(and(eq(earningApplications.opportunityId, oppId), eq(earningApplications.studentUid, actor.uid)))
      .limit(1);
    if (existing) {
      res.status(409).json({ error: 'You have already applied to this opportunity.' });
      return;
    }

    const [created] = await db
      .insert(earningApplications)
      .values({
        opportunityId: oppId,
        studentUid: actor.uid,
        studentName: sanitizeText(req.body?.studentName || actor.displayName || 'Student', 120),
        studentEmail: actor.email || '',
        proposalNote: sanitizeText(req.body?.proposalNote || '', 2000),
        portfolioUrl: sanitizeExternalUrl(req.body?.portfolioUrl),
        termsAccepted: true,
        status: 'applied',
      })
      .returning();

    res.status(201).json({ application: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit application.' });
  }
});

ecosystemMasterRouter.get('/earning/my-applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const apps = await db
      .select()
      .from(earningApplications)
      .where(eq(earningApplications.studentUid, actor.uid))
      .orderBy(desc(earningApplications.createdAt));

    const oppIds = Array.from(new Set(apps.map((a) => a.opportunityId)));
    const opps =
      oppIds.length > 0
        ? await db.select().from(earningOpportunities).where(inArray(earningOpportunities.id, oppIds))
        : [];
    const oppMap = new Map(opps.map((o) => [o.id, o]));

    res.json({
      applications: apps.map((a) => ({
        ...a,
        opportunityTitle: oppMap.get(a.opportunityId)?.title || 'Paid Opportunity',
        rewardAmountInr: oppMap.get(a.opportunityId)?.rewardAmountInr || 0,
        organizationName: oppMap.get(a.opportunityId)?.organizationName || 'NAVARAS',
      })),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load applications.' });
  }
});

// ============================================================================
// 2. STUDENT WALLET & VERIFIED PAYMENTS SUMMARY (NEVER treats XP as money!)
// ============================================================================

ecosystemMasterRouter.get('/wallet/summary', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const [payRows, walletRows] = await Promise.all([
      db
        .select()
        .from(paymentRecords)
        .where(eq(paymentRecords.userUid, actor.uid))
        .orderBy(desc(paymentRecords.createdAt)),
      db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.userUid, actor.uid))
        .orderBy(desc(walletTransactions.createdAt)),
    ]);

    const payIds = payRows.map((p) => p.id);
    const receipts =
      payIds.length > 0
        ? await db.select().from(paymentReceipts).where(inArray(paymentReceipts.paymentRecordId, payIds))
        : [];

    let totalEarningsInr = 0;
    let pendingInr = 0;
    let approvedInr = 0;
    let processingInr = 0;
    let failedOrCancelledInr = 0;

    for (const p of payRows) {
      if (p.status === 'paid') totalEarningsInr += p.amountInr;
      else if (p.status === 'pending_approval') pendingInr += p.amountInr;
      else if (p.status === 'approved') approvedInr += p.amountInr;
      else if (p.status === 'processing') processingInr += p.amountInr;
      else if (p.status === 'failed' || p.status === 'cancelled') failedOrCancelledInr += p.amountInr;
    }

    // Include standalone wallet adjustments (not duplicating payment_record rows)
    for (const w of walletRows) {
      if (w.sourceType === 'payment_record') continue;
      const sign = w.direction === 'debit' ? -1 : 1;
      if (w.status === 'paid') totalEarningsInr += sign * w.amountInr;
      else if (w.status === 'pending_approval') pendingInr += sign * w.amountInr;
      else if (w.status === 'approved') approvedInr += sign * w.amountInr;
      else if (w.status === 'processing') processingInr += sign * w.amountInr;
    }

    totalEarningsInr = Math.max(0, totalEarningsInr);
    const walletBalanceInr = Math.max(0, approvedInr + processingInr);

    res.json({
      summary: {
        totalEarningsInr,
        walletBalanceInr,
        pendingInr: Math.max(0, pendingInr),
        approvedInr: Math.max(0, approvedInr),
        processingInr: Math.max(0, processingInr),
        failedOrCancelledInr,
      },
      payments: payRows.map((p) => ({
        ...p,
        receipts: receipts.filter((r) => r.paymentRecordId === p.id),
      })),
      walletTransactions: walletRows,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load wallet summary.' });
  }
});

// ============================================================================
// 3. CONFIGURABLE XP RULES, 6 LEVELS & DAILY LOGIN XP (Anti-Duplicate!)
// ============================================================================

ecosystemMasterRouter.get('/xp/config', async (_req, res) => {
  try {
    await ensureMasterDefaults();
    const [rules, levels] = await Promise.all([
      db.select().from(xpRules).orderBy(asc(xpRules.ruleKey)),
      db.select().from(levelThresholds).orderBy(asc(levelThresholds.levelNumber)),
    ]);
    res.json({ rules, levels });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load XP configuration.' });
  }
});

ecosystemMasterRouter.get('/xp/my-progress', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMasterDefaults();
    const actor = req.platformUser!;
    const todayIst = getTodayIstKey();

    const [levels, ledger, userRow, todayClaim] = await Promise.all([
      db.select().from(levelThresholds).orderBy(asc(levelThresholds.levelNumber)),
      db
        .select()
        .from(studentXpLedger)
        .where(eq(studentXpLedger.userUid, actor.uid))
        .orderBy(desc(studentXpLedger.createdAt))
        .limit(40),
      db.select({ xpTotal: platformUsers.xpTotal }).from(platformUsers).where(eq(platformUsers.uid, actor.uid)).limit(1),
      db
        .select({ id: studentXpLedger.id })
        .from(studentXpLedger)
        .where(
          and(
            eq(studentXpLedger.userUid, actor.uid),
            eq(studentXpLedger.sourceType, 'daily_login'),
            eq(studentXpLedger.sourceId, todayIst)
          )
        )
        .limit(1),
    ]);

    const [dailyRule] = await db
      .select()
      .from(xpRules)
      .where(eq(xpRules.ruleKey, 'daily_login'))
      .limit(1);

    const ledgerSum = ledger.reduce((s, row) => s + row.amount, 0);
    const totalXp = Math.max(userRow[0]?.xpTotal || 0, ledgerSum);
    const levelInfo = computeLevelFromThresholds(totalXp, levels);

    res.json({
      totalXp,
      level: levelInfo,
      levels,
      dailyLogin: {
        todayIst,
        claimedToday: todayClaim.length > 0,
        enabled: dailyRule ? dailyRule.isEnabled : true,
        xpValue: dailyRule ? dailyRule.xpValue : 10,
      },
      history: ledger,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load XP progress.' });
  }
});

ecosystemMasterRouter.post('/xp/daily-login', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMasterDefaults();
    const actor = req.platformUser!;
    const todayIst = getTodayIstKey();

    const [rule] = await db.select().from(xpRules).where(eq(xpRules.ruleKey, 'daily_login')).limit(1);
    if (!rule || !rule.isEnabled || rule.xpValue <= 0) {
      res.status(400).json({ error: 'Daily Login XP reward is currently disabled.' });
      return;
    }

    const [existing] = await db
      .select({ id: studentXpLedger.id })
      .from(studentXpLedger)
      .where(
        and(
          eq(studentXpLedger.userUid, actor.uid),
          eq(studentXpLedger.sourceType, 'daily_login'),
          eq(studentXpLedger.sourceId, todayIst)
        )
      )
      .limit(1);

    if (existing) {
      res.json({ alreadyClaimed: true, xpAwarded: 0, message: 'Daily check-in XP already claimed today.' });
      return;
    }

    // Protected by unique index student_xp_ledger_unique_reward_uidx (user_uid, source_type, source_id)
    const inserted = await db
      .insert(studentXpLedger)
      .values({
        userUid: actor.uid,
        sourceType: 'daily_login',
        sourceId: todayIst,
        amount: rule.xpValue,
        reason: `Daily Login Check-In (${todayIst})`,
        category: 'Daily Engagement',
        awardedByUid: 'system',
        awardedByName: 'NAVARAS Server',
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length === 0) {
      res.json({ alreadyClaimed: true, xpAwarded: 0, message: 'Daily check-in XP already claimed today.' });
      return;
    }

    const [updatedUser] = await db
      .update(platformUsers)
      .set({
        xpTotal: sql`${platformUsers.xpTotal} + ${rule.xpValue}`,
        updatedAt: new Date(),
      })
      .where(eq(platformUsers.uid, actor.uid))
      .returning({ xpTotal: platformUsers.xpTotal });

    res.status(201).json({
      alreadyClaimed: false,
      xpAwarded: rule.xpValue,
      totalXp: updatedUser?.xpTotal ?? rule.xpValue,
      message: `+${rule.xpValue} Daily Login XP awarded!`,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to claim daily XP.' });
  }
});

// Recommended opportunities aggregator for Student Dashboard
ecosystemMasterRouter.get('/dashboard/recommended', async (_req, res) => {
  try {
    const [paidOpps, internalRoles, comps] = await Promise.all([
      db
        .select({
          id: earningOpportunities.id,
          title: earningOpportunities.title,
          category: earningOpportunities.category,
          rewardAmountInr: earningOpportunities.rewardAmountInr,
          deadline: earningOpportunities.deadline,
        })
        .from(earningOpportunities)
        .where(and(eq(earningOpportunities.status, 'published'), gt(earningOpportunities.rewardAmountInr, 0)))
        .orderBy(desc(earningOpportunities.createdAt))
        .limit(3),
      db
        .select({
          id: hiringOpportunities.id,
          title: hiringOpportunities.title,
          engagementType: hiringOpportunities.engagementType,
          paymentAmountInr: hiringOpportunities.paymentAmountInr,
          deadline: hiringOpportunities.deadline,
        })
        .from(hiringOpportunities)
        .where(eq(hiringOpportunities.status, 'published'))
        .orderBy(desc(hiringOpportunities.createdAt))
        .limit(3),
      db
        .select({
          id: innovationCompetitions.id,
          title: innovationCompetitions.title,
          rewardText: innovationCompetitions.prizeLabel,
          deadline: innovationCompetitions.deadlineDate,
        })
        .from(innovationCompetitions)
        .orderBy(desc(innovationCompetitions.createdAt))
        .limit(2)
        .catch(() => []),
    ]);

    res.json({
      earning: paidOpps,
      internalHiring: internalRoles,
      competitions: comps,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load recommendations.' });
  }
});

// ============================================================================
// 4. ADMIN — EARNING OPPORTUNITIES & WALLET MANAGEMENT
// ============================================================================

ecosystemMasterRouter.get(
  '/admin/earning/overview',
  requireAuth,
  requireAnyPermission(['manage_opportunities', 'manage_hiring', 'manage_finance']),
  async (_req, res) => {
    try {
      const [opps, apps] = await Promise.all([
        db.select().from(earningOpportunities).orderBy(desc(earningOpportunities.createdAt)),
        db.select().from(earningApplications).orderBy(desc(earningApplications.createdAt)),
      ]);
      const oppMap = new Map(opps.map((o) => [o.id, o]));
      res.json({
        opportunities: opps.map(serializeEarningOpp),
        applications: apps.map((a) => ({
          ...a,
          opportunityTitle: oppMap.get(a.opportunityId)?.title || 'Opportunity',
          rewardAmountInr: oppMap.get(a.opportunityId)?.rewardAmountInr || 0,
        })),
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load earning admin overview.' });
    }
  }
);

ecosystemMasterRouter.post(
  '/admin/earning/opportunities',
  requireAuth,
  requireAnyPermission(['manage_opportunities', 'manage_hiring']),
  async (req: AuthRequest, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const title = sanitizeText(b.title, 160);
      const rewardAmountInr = parsePositiveInt(b.rewardAmountInr, 0, 50_000_000);
      if (!title) {
        res.status(400).json({ error: 'Title is required.' });
        return;
      }
      if (rewardAmountInr <= 0) {
        res.status(400).json({ error: 'Earning Hub only accepts verified PAID opportunities (amount must be greater than ₹0).' });
        return;
      }

      const [created] = await db
        .insert(earningOpportunities)
        .values({
          title,
          organizationName: sanitizeText(b.organizationName || 'NAVARAS', 120),
          category: EARNING_CATEGORIES.has(String(b.category)) ? String(b.category) : 'freelance',
          description: sanitizeText(b.description || '', 3000),
          rewardAmountInr,
          rewardType: REWARD_TYPES.has(String(b.rewardType)) ? String(b.rewardType) : 'fixed',
          eligibility: sanitizeText(b.eligibility || '', 600),
          responsibilities: sanitizeText(b.responsibilities || '', 2000),
          deadline: sanitizeText(b.deadline || '', 40),
          termsConditions: sanitizeText(b.termsConditions || '', 1500),
          applicationProcess: sanitizeText(
            b.applicationProcess || 'Apply via NAVARAS Earning Hub with portfolio details.',
            600
          ),
          paymentConditions: sanitizeText(
            b.paymentConditions || 'Payable only after verified deliverable approval and Finance confirmation.',
            600
          ),
          applyUrl: sanitizeExternalUrl(b.applyUrl),
          skillsJson: JSON.stringify(sanitizeStringArray(b.skills, 20, 60)),
          isVerifiedPaid: true,
          status: OPP_STATUSES.has(String(b.status)) ? String(b.status) : 'draft',
          createdByUid: req.platformUser!.uid,
        })
        .returning();

      await writeAuditLog({
        action: 'CREATE_EARNING_OPP',
        entityType: 'earning_opportunity',
        entityId: String(created.id),
        summary: `Created paid opportunity "${created.title}" (₹${created.rewardAmountInr})`,
        actorUid: req.platformUser!.uid,
        actorEmail: req.platformUser!.email,
        actorName: req.platformUser!.displayName,
      });

      res.status(201).json({ opportunity: serializeEarningOpp(created) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create earning opportunity.' });
    }
  }
);

ecosystemMasterRouter.patch(
  '/admin/earning/opportunities/:id',
  requireAuth,
  requireAnyPermission(['manage_opportunities', 'manage_hiring']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
      }
      const b = (req.body || {}) as Record<string, unknown>;
      const patch: Partial<typeof earningOpportunities.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.title === 'string' && b.title.trim()) patch.title = sanitizeText(b.title, 160);
      if (typeof b.status === 'string' && OPP_STATUSES.has(b.status)) patch.status = b.status;
      if (b.rewardAmountInr !== undefined) {
        const amt = parsePositiveInt(b.rewardAmountInr, 0, 50_000_000);
        if (amt <= 0) {
          res.status(400).json({ error: 'Paid amount must be greater than ₹0.' });
          return;
        }
        patch.rewardAmountInr = amt;
      }
      if (typeof b.description === 'string') patch.description = sanitizeText(b.description, 3000);
      if (typeof b.deadline === 'string') patch.deadline = sanitizeText(b.deadline, 40);

      const [updated] = await db
        .update(earningOpportunities)
        .set(patch)
        .where(eq(earningOpportunities.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Opportunity not found.' });
        return;
      }
      res.json({ opportunity: serializeEarningOpp(updated) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update opportunity.' });
    }
  }
);

ecosystemMasterRouter.delete(
  '/admin/earning/opportunities/:id',
  requireAuth,
  requireAnyPermission(['manage_opportunities', 'manage_hiring']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
      }
      await db.delete(earningOpportunities).where(eq(earningOpportunities.id, id));
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete opportunity.' });
    }
  }
);

ecosystemMasterRouter.patch(
  '/admin/earning/applications/:id',
  requireAuth,
  requireAnyPermission(['manage_opportunities', 'manage_hiring']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      const status = String(req.body?.status || '');
      if (!id || !APP_STATUSES.has(status)) {
        res.status(400).json({ error: 'Valid ID and status required.' });
        return;
      }
      const [updated] = await db
        .update(earningApplications)
        .set({
          status,
          reviewerNote: typeof req.body?.reviewerNote === 'string' ? sanitizeText(req.body.reviewerNote, 600) : '',
          updatedAt: new Date(),
        })
        .where(eq(earningApplications.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      res.json({ application: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update application.' });
    }
  }
);

ecosystemMasterRouter.post(
  '/admin/wallet/transactions',
  requireAuth,
  requireAnyPermission(['manage_workforce_payroll', 'approve_workforce_payments']),
  async (req: AuthRequest, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const userUid = sanitizeText(b.userUid, 120);
      const amountInr = parsePositiveInt(b.amountInr, 0, 50_000_000);
      const description = sanitizeText(b.description, 400);
      if (!userUid || amountInr <= 0 || !description) {
        res.status(400).json({ error: 'User, positive amount, and description are required.' });
        return;
      }
      const status = WALLET_STATUSES.has(String(b.status)) ? String(b.status) : 'pending_approval';
      if (status === 'paid' && !hasPermission(req.platformUser, 'approve_workforce_payments')) {
        res.status(403).json({ error: 'Finance payment approval permission required to record a Paid transaction.' });
        return;
      }
      if (status === 'paid' && !sanitizeText(b.referenceCode || '', 100)) {
        res.status(400).json({ error: 'Verified transaction reference code is required for Paid wallet entries.' });
        return;
      }

      const [created] = await db
        .insert(walletTransactions)
        .values({
          userUid,
          direction: b.direction === 'debit' ? 'debit' : 'credit',
          amountInr,
          status,
          sourceType: sanitizeText(b.sourceType || 'earning_reward', 50),
          sourceId: sanitizeText(b.sourceId || '', 80),
          referenceCode: sanitizeText(b.referenceCode || '', 100),
          description,
          recordedByUid: req.platformUser!.uid,
        })
        .returning();

      await writeAuditLog({
        action: 'WALLET_TRANSACTION_RECORDED',
        entityType: 'wallet_transaction',
        entityId: String(created.id),
        summary: `Recorded ${created.direction} ₹${created.amountInr} (${created.status}) for ${userUid}`,
        actorUid: req.platformUser!.uid,
        actorEmail: req.platformUser!.email,
        actorName: req.platformUser!.displayName,
      });

      res.status(201).json({ transaction: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to record wallet transaction.' });
    }
  }
);

// ============================================================================
// 5. ADMIN — XP RULES & LEVEL THRESHOLDS CONFIGURATION
// ============================================================================

ecosystemMasterRouter.put(
  '/admin/xp/rules/:ruleKey',
  requireAuth,
  requireAnyPermission(['manage_xp']),
  async (req: AuthRequest, res) => {
    try {
      await ensureMasterDefaults();
      const ruleKey = sanitizeText(req.params.ruleKey, 60);
      const [existing] = await db.select().from(xpRules).where(eq(xpRules.ruleKey, ruleKey)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'XP rule not found.' });
        return;
      }
      const b = (req.body || {}) as Record<string, unknown>;
      const [updated] = await db
        .update(xpRules)
        .set({
          xpValue: b.xpValue !== undefined ? parsePositiveInt(b.xpValue, existing.xpValue, 10000) : existing.xpValue,
          dailyLimit: b.dailyLimit !== undefined ? parsePositiveInt(b.dailyLimit, existing.dailyLimit, 100) : existing.dailyLimit,
          requiresApproval: b.requiresApproval !== undefined ? Boolean(b.requiresApproval) : existing.requiresApproval,
          isEnabled: b.isEnabled !== undefined ? Boolean(b.isEnabled) : existing.isEnabled,
          updatedByUid: req.platformUser!.uid,
          updatedAt: new Date(),
        })
        .where(eq(xpRules.ruleKey, ruleKey))
        .returning();

      await writeAuditLog({
        action: 'UPDATE_XP_RULE',
        entityType: 'xp_rule',
        entityId: ruleKey,
        summary: `Updated XP rule "${updated.label}": ${updated.xpValue} XP (enabled=${updated.isEnabled})`,
        actorUid: req.platformUser!.uid,
        actorEmail: req.platformUser!.email,
        actorName: req.platformUser!.displayName,
      });

      res.json({ rule: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update XP rule.' });
    }
  }
);

ecosystemMasterRouter.put(
  '/admin/xp/levels',
  requireAuth,
  requireAnyPermission(['manage_xp']),
  async (req: AuthRequest, res) => {
    try {
      await ensureMasterDefaults();
      const incoming = Array.isArray(req.body?.levels) ? req.body.levels : [];
      if (incoming.length === 0) {
        res.status(400).json({ error: 'Levels array is required.' });
        return;
      }
      for (const raw of incoming.slice(0, 12)) {
        const levelNumber = parseIntId(raw?.levelNumber);
        const levelName = sanitizeText(raw?.levelName || '', 60);
        const minXp = parsePositiveInt(raw?.minXp, 0, 1_000_000);
        if (!levelNumber || !levelName) continue;
        await db
          .insert(levelThresholds)
          .values({
            levelNumber,
            levelName,
            minXp,
            accentColor: sanitizeText(raw?.accentColor || '#06B6D4', 20),
            badgeIcon: sanitizeText(raw?.badgeIcon || 'Sparkles', 40),
            updatedByUid: req.platformUser!.uid,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: levelThresholds.levelNumber,
            set: {
              levelName,
              minXp,
              accentColor: sanitizeText(raw?.accentColor || '#06B6D4', 20),
              updatedByUid: req.platformUser!.uid,
              updatedAt: new Date(),
            },
          });
      }

      await writeAuditLog({
        action: 'UPDATE_LEVEL_THRESHOLDS',
        entityType: 'level_thresholds',
        entityId: 'global',
        summary: `Updated ${incoming.length} platform XP level thresholds`,
        actorUid: req.platformUser!.uid,
        actorEmail: req.platformUser!.email,
        actorName: req.platformUser!.displayName,
      });

      const levels = await db.select().from(levelThresholds).orderBy(asc(levelThresholds.levelNumber));
      res.json({ levels });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update levels.' });
    }
  }
);
