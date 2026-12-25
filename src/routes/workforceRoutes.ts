import express, { type NextFunction, type Response } from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminPermissions,
  compensationAgreements,
  hiringApplications,
  hiringOffers,
  hiringOpportunities,
  internalDepartments,
  internalRoles,
  internalTeamMembers,
  interviews,
  paymentReceipts,
  paymentRecords,
  platformUsers,
  workAssignments,
  workforceAuditLogs,
  workReviews,
  workSubmissions,
} from '../db/schema.ts';
import {
  safeJsonArray,
  sanitizeExternalUrl,
  sanitizeStringArray,
  sanitizeText,
} from '../db/platformService.ts';
import { hasPermission, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import type { NavarasPermission } from '../db/permissions.ts';

export const workforceRouter = express.Router();

// ---- Constants & Enums ----
const ENGAGEMENT_TYPES = new Set(['employment', 'internship', 'freelance', 'project_contract']);
const PAYMENT_TYPES = new Set(['fixed', 'hourly', 'milestone', 'monthly']);
const OPPORTUNITY_STATUSES = new Set(['draft', 'published', 'closed']);
const APPLICATION_STATUSES = new Set([
  'applied',
  'under_review',
  'shortlisted',
  'interview',
  'selected',
  'rejected',
  'offer_accepted',
  'offer_declined',
]);
const INTERVIEW_MODES = new Set(['online', 'in_person', 'phone']);
const INTERVIEW_OUTCOMES = new Set(['scheduled', 'completed', 'passed', 'hold', 'rejected', 'no_show']);
const ASSIGNMENT_PRIORITIES = new Set(['low', 'normal', 'high', 'urgent']);
const ASSIGNMENT_STATUSES = new Set([
  'assigned',
  'in_progress',
  'submitted',
  'revision_requested',
  'approved',
  'rejected',
]);
const REVIEW_DECISIONS = new Set(['approved', 'revision_requested', 'rejected']);
const PAYMENT_STATUSES = new Set([
  'not_due',
  'pending_approval',
  'approved',
  'processing',
  'paid',
  'failed',
  'cancelled',
]);
const AGREEMENT_STATUSES = new Set(['active', 'completed', 'terminated']);

const DEFAULT_DEPARTMENTS = [
  { code: 'engineering', name: 'Engineering', description: 'Web, mobile, backend, and platform infrastructure.' },
  { code: 'design', name: 'Design', description: 'UI/UX product design, branding, and visual graphics.' },
  { code: 'content_media', name: 'Content & Media', description: 'Editorial content, video production, and storytelling.' },
  { code: 'marketing_growth', name: 'Marketing & Growth', description: 'Campaigns, social media, partnerships, and growth.' },
  { code: 'community_campus', name: 'Community & Campus', description: 'Campus chapters, student events, and ambassador ops.' },
  { code: 'research_innovation', name: 'Research & Innovation', description: 'Applied research, hackathons, and student innovation labs.' },
];

const DEFAULT_ROLES: { code: string; title: string; deptCode: string; description: string }[] = [
  { code: 'web_developer', title: 'Web Developer', deptCode: 'engineering', description: 'Build and maintain NAVARAS web applications and features.' },
  { code: 'app_developer', title: 'App Developer', deptCode: 'engineering', description: 'Develop mobile and PWA experiences for students.' },
  { code: 'ui_ux_designer', title: 'UI/UX Designer', deptCode: 'design', description: 'Design intuitive user flows, wireframes, and interfaces.' },
  { code: 'graphic_designer', title: 'Graphic Designer', deptCode: 'design', description: 'Create event posters, social creatives, and brand assets.' },
  { code: 'content_creator', title: 'Content Creator', deptCode: 'content_media', description: 'Produce articles, reels, scripts, and educational content.' },
  { code: 'social_media_manager', title: 'Social Media Manager', deptCode: 'marketing_growth', description: 'Plan and grow NAVARAS social channels.' },
  { code: 'marketing_executive', title: 'Marketing Executive', deptCode: 'marketing_growth', description: 'Execute outreach, promotions, and sponsor campaigns.' },
  { code: 'community_manager', title: 'Community Manager', deptCode: 'community_campus', description: 'Engage student communities and moderate discussions.' },
  { code: 'research_assistant', title: 'Research Assistant', deptCode: 'research_innovation', description: 'Conduct market, technical, and educational research.' },
  { code: 'campus_ambassador', title: 'Campus Ambassador', deptCode: 'community_campus', description: 'Represent NAVARAS and organize campus innovation drives.' },
];

let defaultsSeeded = false;

async function ensureWorkforceDefaults() {
  if (defaultsSeeded) return;
  try {
    await db
      .insert(internalDepartments)
      .values(DEFAULT_DEPARTMENTS.map((d) => ({ ...d, isActive: true })))
      .onConflictDoNothing();

    const depts = await db.select().from(internalDepartments);
    const deptByCode = new Map(depts.map((d) => [d.code, d.id]));

    await db
      .insert(internalRoles)
      .values(
        DEFAULT_ROLES.map((r) => ({
          code: r.code,
          title: r.title,
          departmentId: deptByCode.get(r.deptCode) ?? null,
          description: r.description,
          isDefault: true,
          isActive: true,
        }))
      )
      .onConflictDoNothing();

    defaultsSeeded = true;
  } catch (err) {
    console.error('Failed to seed default workforce departments/roles:', err);
  }
}

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function parsePositiveInt(raw: unknown, fallback = 0, max = 10_000_000): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(max, Math.round(n)));
}

function slugCode(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || `item_${Date.now()}`
  );
}

async function logWorkforceAudit(entry: {
  action: string;
  entityType: string;
  entityId: string | number;
  summary: string;
  actor: NonNullable<AuthRequest['platformUser']>;
  previousValue?: string;
  nextValue?: string;
}) {
  try {
    await db.insert(workforceAuditLogs).values({
      action: entry.action.slice(0, 80),
      entityType: entry.entityType.slice(0, 60),
      entityId: String(entry.entityId).slice(0, 80),
      summary: entry.summary.slice(0, 500),
      actorUid: entry.actor.uid,
      actorName: entry.actor.displayName || '',
      actorEmail: entry.actor.email || '',
      previousValue: (entry.previousValue || '').slice(0, 1000),
      nextValue: (entry.nextValue || '').slice(0, 1000),
    });
  } catch (err) {
    console.error('Workforce audit log write failed:', err);
  }
}

type WorkforceCapKey =
  | 'manage_hiring'
  | 'review_hiring_applications'
  | 'manage_internal_team'
  | 'assign_internal_work'
  | 'manage_workforce_payroll'
  | 'approve_workforce_payments';

const CAP_COL_MAP: Record<WorkforceCapKey, keyof typeof adminPermissions.$inferSelect> = {
  manage_hiring: 'canManageHiring',
  review_hiring_applications: 'canReviewApplications',
  manage_internal_team: 'canManageTeam',
  assign_internal_work: 'canAssignWork',
  manage_workforce_payroll: 'canManagePayroll',
  approve_workforce_payments: 'canApprovePayments',
};

async function getEffectiveWorkforceCaps(
  user: AuthRequest['platformUser']
): Promise<Record<WorkforceCapKey, boolean>> {
  const empty: Record<WorkforceCapKey, boolean> = {
    manage_hiring: false,
    review_hiring_applications: false,
    manage_internal_team: false,
    assign_internal_work: false,
    manage_workforce_payroll: false,
    approve_workforce_payments: false,
  };
  if (!user || user.accountStatus !== 'active') return empty;
  if (user.roleKey === 'super_admin' || user.permissions.includes('full_access')) {
    return {
      manage_hiring: true,
      review_hiring_applications: true,
      manage_internal_team: true,
      assign_internal_work: true,
      manage_workforce_payroll: true,
      approve_workforce_payments: true,
    };
  }

  const [override] = await db
    .select()
    .from(adminPermissions)
    .where(eq(adminPermissions.userUid, user.uid))
    .limit(1);

  const keys = Object.keys(CAP_COL_MAP) as WorkforceCapKey[];
  for (const key of keys) {
    const fromRole = hasPermission(user, key as NavarasPermission);
    const fromOverride = override ? Boolean(override[CAP_COL_MAP[key]]) : false;
    empty[key] = fromRole || fromOverride;
  }
  return empty;
}

function requireWorkforceCap(caps: WorkforceCapKey[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const effective = await getEffectiveWorkforceCaps(req.platformUser);
      if (!caps.some((c) => effective[c])) {
        res.status(403).json({
          error: `Forbidden: Missing required workforce permission (${caps.join(' or ')}).`,
        });
        return;
      }
      next();
    } catch (err) {
      console.error('Workforce permission check failed:', err);
      res.status(500).json({ error: 'Permission verification failed.' });
    }
  };
}

function requireSuperAdminOnly(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.platformUser || req.platformUser.roleKey !== 'super_admin') {
    res.status(403).json({ error: 'Forbidden: Super Admin access required.' });
    return;
  }
  next();
}

function serializeOpportunity(
  row: typeof hiringOpportunities.$inferSelect,
  deptMap: Map<number, string>,
  roleMap: Map<number, string>
) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    departmentId: row.departmentId,
    departmentName: row.departmentId ? deptMap.get(row.departmentId) || '' : '',
    roleId: row.roleId,
    roleTitle: row.roleId ? roleMap.get(row.roleId) || '' : '',
    skills: safeJsonArray(row.skillsJson),
    responsibilities: row.responsibilities,
    positionsTotal: row.positionsTotal,
    positionsFilled: row.positionsFilled,
    workingHours: row.workingHours,
    durationLabel: row.durationLabel,
    engagementType: row.engagementType,
    paymentAmountInr: row.paymentAmountInr,
    paymentType: row.paymentType,
    paymentTerms: row.paymentTerms,
    eligibility: row.eligibility,
    minAge: row.minAge,
    deadline: row.deadline,
    status: row.status,
    createdByUid: row.createdByUid,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function getMetaMaps() {
  await ensureWorkforceDefaults();
  const [depts, roles] = await Promise.all([
    db.select().from(internalDepartments).orderBy(internalDepartments.name),
    db.select().from(internalRoles).orderBy(internalRoles.title),
  ]);
  return {
    departments: depts,
    roles,
    deptMap: new Map(depts.map((d) => [d.id, d.name])),
    roleMap: new Map(roles.map((r) => [r.id, r.title])),
  };
}

// ============================================================================
// 1. PUBLIC ENDPOINTS (Non-PII metadata, published roles, consented profiles)
// ============================================================================

workforceRouter.get('/workforce/meta', async (_req, res) => {
  try {
    const { departments, roles } = await getMetaMaps();
    res.json({
      departments: departments.filter((d) => d.isActive),
      roles: roles.filter((r) => r.isActive),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load workforce metadata.' });
  }
});

workforceRouter.get('/workforce/opportunities', async (_req, res) => {
  try {
    const { deptMap, roleMap } = await getMetaMaps();
    const rows = await db
      .select()
      .from(hiringOpportunities)
      .where(eq(hiringOpportunities.status, 'published'))
      .orderBy(desc(hiringOpportunities.createdAt));

    res.json({
      opportunities: rows.map((r) => serializeOpportunity(r, deptMap, roleMap)),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load opportunities.' });
  }
});

// Privacy-protected public work profile (NEVER returns payment amounts, receipts, emails, or bank info)
workforceRouter.get('/workforce/public/:uid', async (req, res) => {
  try {
    const targetUid = String(req.params.uid || '').trim();
    if (!targetUid) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const [member] = await db
      .select()
      .from(internalTeamMembers)
      .where(eq(internalTeamMembers.userUid, targetUid))
      .limit(1);

    if (!member || !member.publicWorkConsent) {
      res.json({ profile: null });
      return;
    }

    const { deptMap, roleMap } = await getMetaMaps();
    const completedWork = await db
      .select({
        id: workAssignments.id,
        projectName: workAssignments.projectName,
        title: workAssignments.title,
        updatedAt: workAssignments.updatedAt,
      })
      .from(workAssignments)
      .where(and(eq(workAssignments.assigneeUid, targetUid), eq(workAssignments.status, 'approved')))
      .orderBy(desc(workAssignments.updatedAt));

    res.json({
      profile: {
        userUid: member.userUid,
        displayName: member.displayName,
        departmentName: member.departmentId ? deptMap.get(member.departmentId) || '' : '',
        roleTitle: member.customRoleTitle || (member.roleId ? roleMap.get(member.roleId) || '' : 'Team Member'),
        status: member.status,
        bio: member.bio,
        joinedAt: member.joinedAt,
        completedCount: completedWork.length,
        completedContributions: completedWork.slice(0, 12),
      },
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load work profile.' });
  }
});

// ============================================================================
// 2. STUDENT / TEAM MEMBER SELF-SERVICE ENDPOINTS
// ============================================================================

workforceRouter.get('/workforce/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const { deptMap, roleMap } = await getMetaMaps();
    const caps = await getEffectiveWorkforceCaps(actor);

    const [apps, offers, memberRows, assignments, agreements, payments] = await Promise.all([
      db
        .select()
        .from(hiringApplications)
        .where(eq(hiringApplications.studentUid, actor.uid))
        .orderBy(desc(hiringApplications.createdAt)),
      db
        .select()
        .from(hiringOffers)
        .where(eq(hiringOffers.studentUid, actor.uid))
        .orderBy(desc(hiringOffers.createdAt)),
      db
        .select()
        .from(internalTeamMembers)
        .where(eq(internalTeamMembers.userUid, actor.uid))
        .limit(1),
      db
        .select()
        .from(workAssignments)
        .where(eq(workAssignments.assigneeUid, actor.uid))
        .orderBy(desc(workAssignments.createdAt)),
      db
        .select()
        .from(compensationAgreements)
        .where(eq(compensationAgreements.userUid, actor.uid))
        .orderBy(desc(compensationAgreements.createdAt)),
      db
        .select()
        .from(paymentRecords)
        .where(eq(paymentRecords.userUid, actor.uid))
        .orderBy(desc(paymentRecords.createdAt)),
    ]);

    const appIds = apps.map((a) => a.id);
    const oppIds = Array.from(new Set([...apps.map((a) => a.opportunityId), ...offers.map((o) => o.opportunityId)]));
    const assignmentIds = assignments.map((a) => a.id);
    const paymentIds = payments.map((p) => p.id);

    const [interviewRows, oppRows, subRows, reviewRows, receiptRows] = await Promise.all([
      appIds.length > 0
        ? db.select().from(interviews).where(inArray(interviews.applicationId, appIds)).orderBy(desc(interviews.createdAt))
        : Promise.resolve([]),
      oppIds.length > 0
        ? db.select().from(hiringOpportunities).where(inArray(hiringOpportunities.id, oppIds))
        : Promise.resolve([]),
      assignmentIds.length > 0
        ? db.select().from(workSubmissions).where(inArray(workSubmissions.assignmentId, assignmentIds)).orderBy(desc(workSubmissions.submittedAt))
        : Promise.resolve([]),
      assignmentIds.length > 0
        ? db.select().from(workReviews).where(inArray(workReviews.assignmentId, assignmentIds)).orderBy(desc(workReviews.createdAt))
        : Promise.resolve([]),
      paymentIds.length > 0
        ? db.select().from(paymentReceipts).where(inArray(paymentReceipts.paymentRecordId, paymentIds))
        : Promise.resolve([]),
    ]);

    const oppMap = new Map(oppRows.map((o) => [o.id, o]));
    const member = memberRows[0] || null;
    let managerName = '';
    if (member?.managerUid) {
      const [mgr] = await db
        .select({ displayName: platformUsers.displayName })
        .from(platformUsers)
        .where(eq(platformUsers.uid, member.managerUid))
        .limit(1);
      managerName = mgr?.displayName || '';
    }

    res.json({
      capabilities: caps,
      applications: apps.map((a) => ({
        ...a,
        opportunityTitle: oppMap.get(a.opportunityId)?.title || 'Internal Role',
        engagementType: oppMap.get(a.opportunityId)?.engagementType || '',
        interviews: interviewRows.filter((iv) => iv.applicationId === a.id),
      })),
      offers: offers.map((o) => ({
        ...o,
        opportunityTitle: oppMap.get(o.opportunityId)?.title || 'Internal Role',
        departmentName: o.departmentId ? deptMap.get(o.departmentId) || '' : '',
        roleTitle: o.customRoleTitle || (o.roleId ? roleMap.get(o.roleId) || '' : 'Team Member'),
      })),
      teamMembership: member
        ? {
            ...member,
            departmentName: member.departmentId ? deptMap.get(member.departmentId) || '' : '',
            roleTitle: member.customRoleTitle || (member.roleId ? roleMap.get(member.roleId) || '' : 'Team Member'),
            managerName,
          }
        : null,
      assignments: assignments.map((a) => ({
        ...a,
        departmentName: a.departmentId ? deptMap.get(a.departmentId) || '' : '',
        submissions: subRows
          .filter((s) => s.assignmentId === a.id)
          .map((s) => ({ ...s, attachments: safeJsonArray(s.attachmentsJson) })),
        reviews: reviewRows.filter((r) => r.assignmentId === a.id),
      })),
      agreements,
      payments: payments.map((p) => ({
        ...p,
        receipts: receiptRows.filter((r) => r.paymentRecordId === p.id),
      })),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load your workforce portal.' });
  }
});

workforceRouter.post('/workforce/opportunities/:id/apply', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const oppId = parseIntId(req.params.id);
    if (!oppId) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }

    const [opp] = await db
      .select()
      .from(hiringOpportunities)
      .where(eq(hiringOpportunities.id, oppId))
      .limit(1);

    if (!opp || opp.status !== 'published') {
      res.status(404).json({ error: 'This hiring opportunity is not open for applications.' });
      return;
    }
    if (opp.positionsTotal > 0 && opp.positionsFilled >= opp.positionsTotal) {
      res.status(400).json({ error: 'All positions for this opportunity have been filled.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const ageConfirmed = Boolean(body.ageConfirmed);
    const consentGiven = Boolean(body.consentGiven);
    if (!ageConfirmed || !consentGiven) {
      res.status(400).json({
        error: `Please confirm eligibility (minimum age ${opp.minAge}) and accept the application terms.`,
      });
      return;
    }

    const [existing] = await db
      .select({ id: hiringApplications.id })
      .from(hiringApplications)
      .where(and(eq(hiringApplications.opportunityId, oppId), eq(hiringApplications.studentUid, actor.uid)))
      .limit(1);
    if (existing) {
      res.status(409).json({ error: 'You have already applied for this opportunity.' });
      return;
    }

    const [userRow] = await db
      .select({ branch: platformUsers.branch })
      .from(platformUsers)
      .where(eq(platformUsers.uid, actor.uid))
      .limit(1);

    const [created] = await db
      .insert(hiringApplications)
      .values({
        opportunityId: oppId,
        studentUid: actor.uid,
        studentName: sanitizeText(body.studentName || actor.displayName || 'Student', 120),
        studentEmail: actor.email || '',
        studentBranch: sanitizeText(body.studentBranch || userRow?.branch || '', 120),
        resumeUrl: sanitizeExternalUrl(body.resumeUrl),
        portfolioUrl: sanitizeExternalUrl(body.portfolioUrl),
        skillsSummary: sanitizeText(body.skillsSummary || '', 500),
        coverNote: sanitizeText(body.coverNote || '', 2000),
        ageConfirmed: true,
        consentGiven: true,
        status: 'applied',
      })
      .returning();

    await logWorkforceAudit({
      action: 'APPLICATION_SUBMITTED',
      entityType: 'hiring_application',
      entityId: created.id,
      summary: `${actor.displayName} applied to "${opp.title}"`,
      actor,
      nextValue: 'applied',
    });

    res.status(201).json({ application: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit application.' });
  }
});

workforceRouter.patch('/workforce/offers/:id/respond', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const offerId = parseIntId(req.params.id);
    const decision = req.body?.decision === 'accepted' ? 'accepted' : req.body?.decision === 'declined' ? 'declined' : null;
    if (!offerId || !decision) {
      res.status(400).json({ error: 'Valid offer ID and decision (accepted or declined) required.' });
      return;
    }

    const [offer] = await db.select().from(hiringOffers).where(eq(hiringOffers.id, offerId)).limit(1);
    if (!offer || offer.studentUid !== actor.uid) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    if (offer.status !== 'sent') {
      res.status(400).json({ error: `Offer is already ${offer.status}.` });
      return;
    }

    const now = new Date();
    const [updatedOffer] = await db
      .update(hiringOffers)
      .set({ status: decision, respondedAt: now, updatedAt: now })
      .where(eq(hiringOffers.id, offerId))
      .returning();

    await db
      .update(hiringApplications)
      .set({
        status: decision === 'accepted' ? 'offer_accepted' : 'offer_declined',
        updatedAt: now,
      })
      .where(eq(hiringApplications.id, offer.applicationId));

    if (decision === 'accepted') {
      const [opp] = await db
        .select()
        .from(hiringOpportunities)
        .where(eq(hiringOpportunities.id, offer.opportunityId))
        .limit(1);
      if (opp) {
        await db
          .update(hiringOpportunities)
          .set({ positionsFilled: opp.positionsFilled + 1, updatedAt: now })
          .where(eq(hiringOpportunities.id, opp.id));
      }

      const [existingMember] = await db
        .select()
        .from(internalTeamMembers)
        .where(eq(internalTeamMembers.userUid, actor.uid))
        .limit(1);

      let teamMemberId: number;
      if (existingMember) {
        const [updatedMember] = await db
          .update(internalTeamMembers)
          .set({
            departmentId: offer.departmentId ?? existingMember.departmentId,
            roleId: offer.roleId ?? existingMember.roleId,
            customRoleTitle: offer.customRoleTitle || existingMember.customRoleTitle,
            managerUid: offer.reportingManagerUid || existingMember.managerUid,
            offerId: offer.id,
            status: 'active',
            deactivatedAt: null,
            updatedAt: now,
          })
          .where(eq(internalTeamMembers.id, existingMember.id))
          .returning();
        teamMemberId = updatedMember.id;
      } else {
        const [insertedMember] = await db
          .insert(internalTeamMembers)
          .values({
            userUid: actor.uid,
            displayName: actor.displayName || 'NAVARAS Member',
            departmentId: offer.departmentId,
            roleId: offer.roleId,
            customRoleTitle: offer.customRoleTitle || '',
            managerUid: offer.reportingManagerUid || '',
            offerId: offer.id,
            status: 'active',
            publicWorkConsent: false,
          })
          .returning();
        teamMemberId = insertedMember.id;
      }

      if (offer.compensationAmountInr > 0) {
        await db.insert(compensationAgreements).values({
          teamMemberId,
          userUid: actor.uid,
          offerId: offer.id,
          engagementType: offer.engagementType,
          paymentType: offer.compensationType,
          amountInr: offer.compensationAmountInr,
          currency: 'INR',
          termsSummary: offer.termsText || `Per written offer #${offer.id}`,
          status: 'active',
          approvedByUid: offer.issuedByUid,
        });
      }
    }

    await logWorkforceAudit({
      action: decision === 'accepted' ? 'OFFER_ACCEPTED' : 'OFFER_DECLINED',
      entityType: 'hiring_offer',
      entityId: offerId,
      summary: `${actor.displayName} ${decision} offer #${offerId}`,
      actor,
      previousValue: 'sent',
      nextValue: decision,
    });

    res.json({ offer: updatedOffer });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to respond to offer.' });
  }
});

workforceRouter.patch('/workforce/assignments/:id/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid assignment ID.' });
      return;
    }

    const [task] = await db.select().from(workAssignments).where(eq(workAssignments.id, id)).limit(1);
    if (!task || task.assigneeUid !== actor.uid) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }

    const [updated] = await db
      .update(workAssignments)
      .set({ status: 'in_progress', updatedAt: new Date() })
      .where(eq(workAssignments.id, id))
      .returning();

    res.json({ assignment: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update assignment.' });
  }
});

workforceRouter.post('/workforce/assignments/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid assignment ID.' });
      return;
    }

    const [task] = await db.select().from(workAssignments).where(eq(workAssignments.id, id)).limit(1);
    if (!task || task.assigneeUid !== actor.uid) {
      res.status(404).json({ error: 'Assignment not found.' });
      return;
    }
    if (task.status === 'approved') {
      res.status(400).json({ error: 'This assignment is already approved.' });
      return;
    }

    const summary = sanitizeText(req.body?.summary, 3000);
    if (!summary) {
      res.status(400).json({ error: 'Submission summary is required.' });
      return;
    }

    const deliverableUrl = sanitizeExternalUrl(req.body?.deliverableUrl);
    const attachments = sanitizeStringArray(req.body?.attachments, 10, 500)
      .map((u) => sanitizeExternalUrl(u))
      .filter(Boolean);

    const [submission] = await db
      .insert(workSubmissions)
      .values({
        assignmentId: id,
        submittedByUid: actor.uid,
        summary,
        deliverableUrl,
        attachmentsJson: JSON.stringify(attachments),
      })
      .returning();

    // NOTE: Submitting work NEVER auto-marks any payment as Paid.
    const [updated] = await db
      .update(workAssignments)
      .set({ status: 'submitted', updatedAt: new Date() })
      .where(eq(workAssignments.id, id))
      .returning();

    await logWorkforceAudit({
      action: 'WORK_SUBMITTED',
      entityType: 'work_assignment',
      entityId: id,
      summary: `${actor.displayName} submitted work for "${task.title}"`,
      actor,
      previousValue: task.status,
      nextValue: 'submitted',
    });

    res.status(201).json({ submission, assignment: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit work.' });
  }
});

workforceRouter.patch('/workforce/me/profile-consent', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const [member] = await db
      .select()
      .from(internalTeamMembers)
      .where(eq(internalTeamMembers.userUid, actor.uid))
      .limit(1);

    if (!member) {
      res.status(404).json({ error: 'You are not currently registered as an internal team member.' });
      return;
    }

    const publicWorkConsent = Boolean(req.body?.publicWorkConsent);
    const bio = typeof req.body?.bio === 'string' ? sanitizeText(req.body.bio, 500) : member.bio;

    const [updated] = await db
      .update(internalTeamMembers)
      .set({ publicWorkConsent, bio, updatedAt: new Date() })
      .where(eq(internalTeamMembers.id, member.id))
      .returning();

    res.json({ teamMembership: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update privacy consent.' });
  }
});

// ============================================================================
// 3. ADMIN — NAVARAS TALENT & WORKFORCE (Hiring, Applications, Team, Work)
// ============================================================================

workforceRouter.get(
  '/admin/workforce/overview',
  requireAuth,
  requireWorkforceCap([
    'manage_hiring',
    'review_hiring_applications',
    'manage_internal_team',
    'assign_internal_work',
  ]),
  async (req: AuthRequest, res) => {
    try {
      const caps = await getEffectiveWorkforceCaps(req.platformUser);
      const { departments, roles, deptMap, roleMap } = await getMetaMaps();

      const [opps, apps, interviewRows, offerRows, teamRows, assignmentRows, subRows, reviewRows, users] =
        await Promise.all([
          db.select().from(hiringOpportunities).orderBy(desc(hiringOpportunities.createdAt)),
          caps.review_hiring_applications || caps.manage_hiring
            ? db.select().from(hiringApplications).orderBy(desc(hiringApplications.createdAt))
            : Promise.resolve([]),
          caps.review_hiring_applications || caps.manage_hiring
            ? db.select().from(interviews).orderBy(desc(interviews.createdAt))
            : Promise.resolve([]),
          caps.review_hiring_applications || caps.manage_hiring
            ? db.select().from(hiringOffers).orderBy(desc(hiringOffers.createdAt))
            : Promise.resolve([]),
          db.select().from(internalTeamMembers).orderBy(desc(internalTeamMembers.joinedAt)),
          caps.assign_internal_work || caps.manage_internal_team
            ? db.select().from(workAssignments).orderBy(desc(workAssignments.createdAt))
            : Promise.resolve([]),
          caps.assign_internal_work || caps.manage_internal_team
            ? db.select().from(workSubmissions).orderBy(desc(workSubmissions.submittedAt))
            : Promise.resolve([]),
          caps.assign_internal_work || caps.manage_internal_team
            ? db.select().from(workReviews).orderBy(desc(workReviews.createdAt))
            : Promise.resolve([]),
          db
            .select({
              uid: platformUsers.uid,
              displayName: platformUsers.displayName,
              email: platformUsers.email,
              roleKey: platformUsers.roleKey,
              branch: platformUsers.branch,
            })
            .from(platformUsers),
        ]);

      const userMap = new Map(users.map((u) => [u.uid, u]));
      const oppMap = new Map(opps.map((o) => [o.id, o]));

      res.json({
        capabilities: caps,
        departments,
        roles,
        users,
        opportunities: opps.map((o) => serializeOpportunity(o, deptMap, roleMap)),
        applications: apps.map((a) => ({
          ...a,
          opportunityTitle: oppMap.get(a.opportunityId)?.title || 'Internal Role',
          interviews: interviewRows.filter((iv) => iv.applicationId === a.id),
          offers: offerRows.filter((of) => of.applicationId === a.id),
        })),
        interviews: interviewRows,
        offers: offerRows.map((o) => ({
          ...o,
          studentName: userMap.get(o.studentUid)?.displayName || o.studentUid,
          opportunityTitle: oppMap.get(o.opportunityId)?.title || 'Internal Role',
          departmentName: o.departmentId ? deptMap.get(o.departmentId) || '' : '',
          roleTitle: o.customRoleTitle || (o.roleId ? roleMap.get(o.roleId) || '' : 'Team Member'),
        })),
        teamMembers: teamRows.map((m) => ({
          ...m,
          email: userMap.get(m.userUid)?.email || '',
          departmentName: m.departmentId ? deptMap.get(m.departmentId) || '' : '',
          roleTitle: m.customRoleTitle || (m.roleId ? roleMap.get(m.roleId) || '' : 'Team Member'),
          managerName: m.managerUid ? userMap.get(m.managerUid)?.displayName || '' : '',
        })),
        assignments: assignmentRows.map((a) => ({
          ...a,
          assigneeName: userMap.get(a.assigneeUid)?.displayName || a.assigneeUid,
          departmentName: a.departmentId ? deptMap.get(a.departmentId) || '' : '',
          submissions: subRows
            .filter((s) => s.assignmentId === a.id)
            .map((s) => ({ ...s, attachments: safeJsonArray(s.attachmentsJson) })),
          reviews: reviewRows.filter((r) => r.assignmentId === a.id),
        })),
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load workforce console.' });
    }
  }
);

// Departments & Roles
workforceRouter.post(
  '/admin/workforce/departments',
  requireAuth,
  requireWorkforceCap(['manage_internal_team']),
  async (req: AuthRequest, res) => {
    try {
      const name = sanitizeText(req.body?.name, 100);
      if (!name) {
        res.status(400).json({ error: 'Department name is required.' });
        return;
      }
      const [created] = await db
        .insert(internalDepartments)
        .values({
          code: slugCode(req.body?.code || name),
          name,
          description: sanitizeText(req.body?.description || '', 400),
          headUid: sanitizeText(req.body?.headUid || '', 120),
          isActive: true,
        })
        .returning();

      await logWorkforceAudit({
        action: 'CREATE_DEPARTMENT',
        entityType: 'internal_department',
        entityId: created.id,
        summary: `Created department "${created.name}"`,
        actor: req.platformUser!,
      });
      res.status(201).json({ department: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create department.' });
    }
  }
);

workforceRouter.post(
  '/admin/workforce/roles',
  requireAuth,
  requireWorkforceCap(['manage_internal_team']),
  async (req: AuthRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 100);
      if (!title) {
        res.status(400).json({ error: 'Role title is required.' });
        return;
      }
      const [created] = await db
        .insert(internalRoles)
        .values({
          code: slugCode(req.body?.code || title),
          title,
          departmentId: parseIntId(req.body?.departmentId),
          description: sanitizeText(req.body?.description || '', 400),
          isDefault: false,
          isActive: true,
        })
        .returning();

      await logWorkforceAudit({
        action: 'CREATE_INTERNAL_ROLE',
        entityType: 'internal_role',
        entityId: created.id,
        summary: `Created internal role "${created.title}"`,
        actor: req.platformUser!,
      });
      res.status(201).json({ role: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create internal role.' });
    }
  }
);

// Hiring Opportunities CRUD
workforceRouter.post(
  '/admin/workforce/opportunities',
  requireAuth,
  requireWorkforceCap(['manage_hiring']),
  async (req: AuthRequest, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const title = sanitizeText(b.title, 160);
      if (!title) {
        res.status(400).json({ error: 'Job title is required.' });
        return;
      }
      const engagementType = ENGAGEMENT_TYPES.has(String(b.engagementType)) ? String(b.engagementType) : 'internship';
      const paymentType = PAYMENT_TYPES.has(String(b.paymentType)) ? String(b.paymentType) : 'fixed';
      const status = OPPORTUNITY_STATUSES.has(String(b.status)) ? String(b.status) : 'draft';

      const [created] = await db
        .insert(hiringOpportunities)
        .values({
          title,
          description: sanitizeText(b.description || '', 3000),
          departmentId: parseIntId(b.departmentId),
          roleId: parseIntId(b.roleId),
          skillsJson: JSON.stringify(sanitizeStringArray(b.skills, 20, 60)),
          responsibilities: sanitizeText(b.responsibilities || '', 3000),
          positionsTotal: Math.max(1, parsePositiveInt(b.positionsTotal, 1, 500)),
          workingHours: sanitizeText(b.workingHours || '', 120),
          durationLabel: sanitizeText(b.durationLabel || '', 120),
          engagementType,
          paymentAmountInr: parsePositiveInt(b.paymentAmountInr, 0, 5_000_000),
          paymentType,
          paymentTerms: sanitizeText(b.paymentTerms || '', 600),
          eligibility: sanitizeText(b.eligibility || '', 600),
          minAge: Math.max(16, Math.min(25, parsePositiveInt(b.minAge, 18, 25))),
          deadline: sanitizeText(b.deadline || '', 40),
          status,
          createdByUid: req.platformUser!.uid,
        })
        .returning();

      await logWorkforceAudit({
        action: 'CREATE_OPPORTUNITY',
        entityType: 'hiring_opportunity',
        entityId: created.id,
        summary: `Created hiring opportunity "${created.title}" (${created.status})`,
        actor: req.platformUser!,
        nextValue: created.status,
      });

      const { deptMap, roleMap } = await getMetaMaps();
      res.status(201).json({ opportunity: serializeOpportunity(created, deptMap, roleMap) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create hiring opportunity.' });
    }
  }
);

workforceRouter.patch(
  '/admin/workforce/opportunities/:id',
  requireAuth,
  requireWorkforceCap(['manage_hiring']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid opportunity ID.' });
        return;
      }
      const [existing] = await db.select().from(hiringOpportunities).where(eq(hiringOpportunities.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Opportunity not found.' });
        return;
      }

      const b = (req.body || {}) as Record<string, unknown>;
      const patch: Partial<typeof hiringOpportunities.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.title === 'string' && b.title.trim()) patch.title = sanitizeText(b.title, 160);
      if (typeof b.description === 'string') patch.description = sanitizeText(b.description, 3000);
      if (b.departmentId !== undefined) patch.departmentId = parseIntId(b.departmentId);
      if (b.roleId !== undefined) patch.roleId = parseIntId(b.roleId);
      if (Array.isArray(b.skills)) patch.skillsJson = JSON.stringify(sanitizeStringArray(b.skills, 20, 60));
      if (typeof b.responsibilities === 'string') patch.responsibilities = sanitizeText(b.responsibilities, 3000);
      if (b.positionsTotal !== undefined) patch.positionsTotal = Math.max(1, parsePositiveInt(b.positionsTotal, 1, 500));
      if (typeof b.workingHours === 'string') patch.workingHours = sanitizeText(b.workingHours, 120);
      if (typeof b.durationLabel === 'string') patch.durationLabel = sanitizeText(b.durationLabel, 120);
      if (typeof b.engagementType === 'string' && ENGAGEMENT_TYPES.has(b.engagementType)) patch.engagementType = b.engagementType;
      if (b.paymentAmountInr !== undefined) patch.paymentAmountInr = parsePositiveInt(b.paymentAmountInr, 0, 5_000_000);
      if (typeof b.paymentType === 'string' && PAYMENT_TYPES.has(b.paymentType)) patch.paymentType = b.paymentType;
      if (typeof b.paymentTerms === 'string') patch.paymentTerms = sanitizeText(b.paymentTerms, 600);
      if (typeof b.eligibility === 'string') patch.eligibility = sanitizeText(b.eligibility, 600);
      if (b.minAge !== undefined) patch.minAge = Math.max(16, Math.min(25, parsePositiveInt(b.minAge, 18, 25)));
      if (typeof b.deadline === 'string') patch.deadline = sanitizeText(b.deadline, 40);
      if (typeof b.status === 'string' && OPPORTUNITY_STATUSES.has(b.status)) patch.status = b.status;

      const [updated] = await db
        .update(hiringOpportunities)
        .set(patch)
        .where(eq(hiringOpportunities.id, id))
        .returning();

      await logWorkforceAudit({
        action: 'UPDATE_OPPORTUNITY',
        entityType: 'hiring_opportunity',
        entityId: id,
        summary: `Updated opportunity "${updated.title}" (status: ${updated.status})`,
        actor: req.platformUser!,
        previousValue: existing.status,
        nextValue: updated.status,
      });

      const { deptMap, roleMap } = await getMetaMaps();
      res.json({ opportunity: serializeOpportunity(updated, deptMap, roleMap) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update opportunity.' });
    }
  }
);

workforceRouter.delete(
  '/admin/workforce/opportunities/:id',
  requireAuth,
  requireWorkforceCap(['manage_hiring']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid opportunity ID.' });
        return;
      }
      const [deleted] = await db.delete(hiringOpportunities).where(eq(hiringOpportunities.id, id)).returning();
      if (!deleted) {
        res.status(404).json({ error: 'Opportunity not found.' });
        return;
      }
      await logWorkforceAudit({
        action: 'DELETE_OPPORTUNITY',
        entityType: 'hiring_opportunity',
        entityId: id,
        summary: `Deleted opportunity "${deleted.title}"`,
        actor: req.platformUser!,
      });
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete opportunity.' });
    }
  }
);

// Applications Review, Interviews & Offers
workforceRouter.patch(
  '/admin/workforce/applications/:id/status',
  requireAuth,
  requireWorkforceCap(['review_hiring_applications']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      const status = String(req.body?.status || '');
      if (!id || !APPLICATION_STATUSES.has(status)) {
        res.status(400).json({ error: 'Valid application ID and status required.' });
        return;
      }
      const [existing] = await db.select().from(hiringApplications).where(eq(hiringApplications.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const [updated] = await db
        .update(hiringApplications)
        .set({
          status,
          reviewerUid: req.platformUser!.uid,
          reviewerNote:
            typeof req.body?.reviewerNote === 'string'
              ? sanitizeText(req.body.reviewerNote, 1000)
              : existing.reviewerNote,
          updatedAt: new Date(),
        })
        .where(eq(hiringApplications.id, id))
        .returning();

      await logWorkforceAudit({
        action: 'APPLICATION_STATUS_CHANGED',
        entityType: 'hiring_application',
        entityId: id,
        summary: `${existing.studentName}: ${existing.status} → ${status}`,
        actor: req.platformUser!,
        previousValue: existing.status,
        nextValue: status,
      });

      res.json({ application: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update application status.' });
    }
  }
);

workforceRouter.post(
  '/admin/workforce/applications/:id/interviews',
  requireAuth,
  requireWorkforceCap(['review_hiring_applications']),
  async (req: AuthRequest, res) => {
    try {
      const appId = parseIntId(req.params.id);
      const scheduledAt = sanitizeText(req.body?.scheduledAt, 80);
      if (!appId || !scheduledAt) {
        res.status(400).json({ error: 'Application ID and scheduled date/time are required.' });
        return;
      }
      const [app] = await db.select().from(hiringApplications).where(eq(hiringApplications.id, appId)).limit(1);
      if (!app) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const mode = INTERVIEW_MODES.has(String(req.body?.mode)) ? String(req.body.mode) : 'online';
      const [created] = await db
        .insert(interviews)
        .values({
          applicationId: appId,
          scheduledAt,
          mode,
          meetingLink: sanitizeExternalUrl(req.body?.meetingLink),
          interviewerUid: sanitizeText(req.body?.interviewerUid || req.platformUser!.uid, 120),
          interviewerName: sanitizeText(req.body?.interviewerName || req.platformUser!.displayName, 120),
          notes: sanitizeText(req.body?.notes || '', 1000),
          outcome: 'scheduled',
        })
        .returning();

      await db
        .update(hiringApplications)
        .set({ status: 'interview', updatedAt: new Date() })
        .where(eq(hiringApplications.id, appId));

      await logWorkforceAudit({
        action: 'INTERVIEW_SCHEDULED',
        entityType: 'interview',
        entityId: created.id,
        summary: `Scheduled ${mode} interview for ${app.studentName} on ${scheduledAt}`,
        actor: req.platformUser!,
      });

      res.status(201).json({ interview: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to schedule interview.' });
    }
  }
);

workforceRouter.patch(
  '/admin/workforce/interviews/:id',
  requireAuth,
  requireWorkforceCap(['review_hiring_applications']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid interview ID.' });
        return;
      }
      const patch: Partial<typeof interviews.$inferInsert> = { updatedAt: new Date() };
      if (typeof req.body?.outcome === 'string' && INTERVIEW_OUTCOMES.has(req.body.outcome)) {
        patch.outcome = req.body.outcome;
      }
      if (typeof req.body?.notes === 'string') patch.notes = sanitizeText(req.body.notes, 1000);
      if (typeof req.body?.scheduledAt === 'string' && req.body.scheduledAt.trim()) {
        patch.scheduledAt = sanitizeText(req.body.scheduledAt, 80);
      }

      const [updated] = await db.update(interviews).set(patch).where(eq(interviews.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Interview not found.' });
        return;
      }
      await logWorkforceAudit({
        action: 'INTERVIEW_UPDATED',
        entityType: 'interview',
        entityId: id,
        summary: `Updated interview #${id} outcome to ${updated.outcome}`,
        actor: req.platformUser!,
        nextValue: updated.outcome,
      });
      res.json({ interview: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update interview.' });
    }
  }
);

workforceRouter.post(
  '/admin/workforce/applications/:id/offers',
  requireAuth,
  requireWorkforceCap(['review_hiring_applications']),
  async (req: AuthRequest, res) => {
    try {
      const appId = parseIntId(req.params.id);
      if (!appId) {
        res.status(400).json({ error: 'Invalid application ID.' });
        return;
      }
      const [app] = await db.select().from(hiringApplications).where(eq(hiringApplications.id, appId)).limit(1);
      if (!app) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      const [opp] = await db.select().from(hiringOpportunities).where(eq(hiringOpportunities.id, app.opportunityId)).limit(1);

      const b = (req.body || {}) as Record<string, unknown>;
      const [offer] = await db
        .insert(hiringOffers)
        .values({
          applicationId: appId,
          opportunityId: app.opportunityId,
          studentUid: app.studentUid,
          departmentId: parseIntId(b.departmentId) ?? opp?.departmentId ?? null,
          roleId: parseIntId(b.roleId) ?? opp?.roleId ?? null,
          customRoleTitle: sanitizeText(b.customRoleTitle || '', 120),
          reportingManagerUid: sanitizeText(b.reportingManagerUid || req.platformUser!.uid, 120),
          engagementType: ENGAGEMENT_TYPES.has(String(b.engagementType))
            ? String(b.engagementType)
            : opp?.engagementType || 'internship',
          compensationAmountInr: parsePositiveInt(b.compensationAmountInr, opp?.paymentAmountInr || 0, 5_000_000),
          compensationType: PAYMENT_TYPES.has(String(b.compensationType))
            ? String(b.compensationType)
            : opp?.paymentType || 'fixed',
          workingHours: sanitizeText(b.workingHours || opp?.workingHours || '', 120),
          durationLabel: sanitizeText(b.durationLabel || opp?.durationLabel || '', 120),
          termsText: sanitizeText(
            b.termsText ||
              'Written NAVARAS engagement terms: Compensation is subject to approved work verification and Finance approval.',
            3000
          ),
          status: 'sent',
          issuedByUid: req.platformUser!.uid,
        })
        .returning();

      await db
        .update(hiringApplications)
        .set({ status: 'selected', updatedAt: new Date() })
        .where(eq(hiringApplications.id, appId));

      await logWorkforceAudit({
        action: 'OFFER_ISSUED',
        entityType: 'hiring_offer',
        entityId: offer.id,
        summary: `Issued written offer #${offer.id} to ${app.studentName} (${offer.engagementType}, ₹${offer.compensationAmountInr} ${offer.compensationType})`,
        actor: req.platformUser!,
        nextValue: 'sent',
      });

      res.status(201).json({ offer });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to issue offer.' });
    }
  }
);

workforceRouter.patch(
  '/admin/workforce/offers/:id/withdraw',
  requireAuth,
  requireWorkforceCap(['review_hiring_applications']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid offer ID.' });
        return;
      }
      const [updated] = await db
        .update(hiringOffers)
        .set({ status: 'withdrawn', updatedAt: new Date() })
        .where(eq(hiringOffers.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Offer not found.' });
        return;
      }
      await logWorkforceAudit({
        action: 'OFFER_WITHDRAWN',
        entityType: 'hiring_offer',
        entityId: id,
        summary: `Withdrew offer #${id}`,
        actor: req.platformUser!,
        nextValue: 'withdrawn',
      });
      res.json({ offer: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to withdraw offer.' });
    }
  }
);

// Internal Team Members Management
workforceRouter.post(
  '/admin/workforce/team',
  requireAuth,
  requireWorkforceCap(['manage_internal_team']),
  async (req: AuthRequest, res) => {
    try {
      const userUid = sanitizeText(req.body?.userUid, 120);
      if (!userUid) {
        res.status(400).json({ error: 'Student UID is required.' });
        return;
      }
      const [user] = await db.select().from(platformUsers).where(eq(platformUsers.uid, userUid)).limit(1);
      if (!user) {
        res.status(404).json({ error: 'User not found in platform directory.' });
        return;
      }
      const [existing] = await db
        .select()
        .from(internalTeamMembers)
        .where(eq(internalTeamMembers.userUid, userUid))
        .limit(1);

      const now = new Date();
      let member;
      if (existing) {
        [member] = await db
          .update(internalTeamMembers)
          .set({
            departmentId: parseIntId(req.body?.departmentId) ?? existing.departmentId,
            roleId: parseIntId(req.body?.roleId) ?? existing.roleId,
            customRoleTitle: sanitizeText(req.body?.customRoleTitle ?? existing.customRoleTitle, 120),
            managerUid: sanitizeText(req.body?.managerUid ?? existing.managerUid, 120),
            status: 'active',
            deactivatedAt: null,
            updatedAt: now,
          })
          .where(eq(internalTeamMembers.id, existing.id))
          .returning();
      } else {
        [member] = await db
          .insert(internalTeamMembers)
          .values({
            userUid,
            displayName: user.displayName,
            departmentId: parseIntId(req.body?.departmentId),
            roleId: parseIntId(req.body?.roleId),
            customRoleTitle: sanitizeText(req.body?.customRoleTitle || '', 120),
            managerUid: sanitizeText(req.body?.managerUid || req.platformUser!.uid, 120),
            status: 'active',
          })
          .returning();
      }

      await logWorkforceAudit({
        action: 'TEAM_MEMBER_ASSIGNED',
        entityType: 'internal_team_member',
        entityId: member.id,
        summary: `Added/activated ${user.displayName} on internal team`,
        actor: req.platformUser!,
      });
      res.status(201).json({ teamMember: member });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update team roster.' });
    }
  }
);

workforceRouter.patch(
  '/admin/workforce/team/:id',
  requireAuth,
  requireWorkforceCap(['manage_internal_team']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid team member ID.' });
        return;
      }
      const [existing] = await db.select().from(internalTeamMembers).where(eq(internalTeamMembers.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }

      const patch: Partial<typeof internalTeamMembers.$inferInsert> = { updatedAt: new Date() };
      if (req.body?.departmentId !== undefined) patch.departmentId = parseIntId(req.body.departmentId);
      if (req.body?.roleId !== undefined) patch.roleId = parseIntId(req.body.roleId);
      if (typeof req.body?.customRoleTitle === 'string') patch.customRoleTitle = sanitizeText(req.body.customRoleTitle, 120);
      if (typeof req.body?.managerUid === 'string') patch.managerUid = sanitizeText(req.body.managerUid, 120);
      if (req.body?.status === 'active' || req.body?.status === 'inactive') {
        patch.status = req.body.status;
        patch.deactivatedAt = req.body.status === 'inactive' ? new Date() : null;
      }

      const [updated] = await db
        .update(internalTeamMembers)
        .set(patch)
        .where(eq(internalTeamMembers.id, id))
        .returning();

      await logWorkforceAudit({
        action: 'TEAM_MEMBER_UPDATED',
        entityType: 'internal_team_member',
        entityId: id,
        summary: `Updated internal team member ${existing.displayName} (status: ${updated.status})`,
        actor: req.platformUser!,
        previousValue: existing.status,
        nextValue: updated.status,
      });
      res.json({ teamMember: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update team member.' });
    }
  }
);

// Work Assignments & Reviews (Project Manager)
workforceRouter.post(
  '/admin/workforce/assignments',
  requireAuth,
  requireWorkforceCap(['assign_internal_work']),
  async (req: AuthRequest, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const teamMemberId = parseIntId(b.teamMemberId);
      const title = sanitizeText(b.title, 180);
      if (!teamMemberId || !title) {
        res.status(400).json({ error: 'Team member and task title are required.' });
        return;
      }
      const [member] = await db
        .select()
        .from(internalTeamMembers)
        .where(eq(internalTeamMembers.id, teamMemberId))
        .limit(1);
      if (!member) {
        res.status(404).json({ error: 'Internal team member not found.' });
        return;
      }

      const [created] = await db
        .insert(workAssignments)
        .values({
          teamMemberId: member.id,
          assigneeUid: member.userUid,
          departmentId: parseIntId(b.departmentId) ?? member.departmentId ?? null,
          projectName: sanitizeText(b.projectName || 'NAVARAS Operations', 120),
          title,
          description: sanitizeText(b.description || '', 2500),
          deliverables: sanitizeText(b.deliverables || '', 1500),
          deadline: sanitizeText(b.deadline || '', 40),
          paymentAmountInr: parsePositiveInt(b.paymentAmountInr, 0, 2_000_000),
          paymentType: PAYMENT_TYPES.has(String(b.paymentType)) ? String(b.paymentType) : 'fixed',
          priority: ASSIGNMENT_PRIORITIES.has(String(b.priority)) ? String(b.priority) : 'normal',
          status: 'assigned',
          createdByUid: req.platformUser!.uid,
        })
        .returning();

      await logWorkforceAudit({
        action: 'ASSIGNMENT_CREATED',
        entityType: 'work_assignment',
        entityId: created.id,
        summary: `Assigned "${created.title}" to ${member.displayName}`,
        actor: req.platformUser!,
      });
      res.status(201).json({ assignment: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create work assignment.' });
    }
  }
);

workforceRouter.patch(
  '/admin/workforce/assignments/:id',
  requireAuth,
  requireWorkforceCap(['assign_internal_work']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid assignment ID.' });
        return;
      }
      const b = (req.body || {}) as Record<string, unknown>;
      const patch: Partial<typeof workAssignments.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.title === 'string' && b.title.trim()) patch.title = sanitizeText(b.title, 180);
      if (typeof b.projectName === 'string') patch.projectName = sanitizeText(b.projectName, 120);
      if (typeof b.description === 'string') patch.description = sanitizeText(b.description, 2500);
      if (typeof b.deliverables === 'string') patch.deliverables = sanitizeText(b.deliverables, 1500);
      if (typeof b.deadline === 'string') patch.deadline = sanitizeText(b.deadline, 40);
      if (b.paymentAmountInr !== undefined) patch.paymentAmountInr = parsePositiveInt(b.paymentAmountInr, 0, 2_000_000);
      if (typeof b.priority === 'string' && ASSIGNMENT_PRIORITIES.has(b.priority)) patch.priority = b.priority;
      if (typeof b.status === 'string' && ASSIGNMENT_STATUSES.has(b.status)) patch.status = b.status;

      const [updated] = await db.update(workAssignments).set(patch).where(eq(workAssignments.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Assignment not found.' });
        return;
      }
      res.json({ assignment: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update assignment.' });
    }
  }
);

workforceRouter.post(
  '/admin/workforce/assignments/:id/review',
  requireAuth,
  requireWorkforceCap(['assign_internal_work']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      const decision = String(req.body?.decision || '');
      if (!id || !REVIEW_DECISIONS.has(decision)) {
        res.status(400).json({ error: 'Valid assignment ID and decision (approved, revision_requested, rejected) required.' });
        return;
      }

      const [task] = await db.select().from(workAssignments).where(eq(workAssignments.id, id)).limit(1);
      if (!task) {
        res.status(404).json({ error: 'Assignment not found.' });
        return;
      }

      const feedback = sanitizeText(req.body?.feedback || '', 2000);
      const submissionId = parseIntId(req.body?.submissionId);

      const [review] = await db
        .insert(workReviews)
        .values({
          assignmentId: id,
          submissionId,
          reviewerUid: req.platformUser!.uid,
          reviewerName: req.platformUser!.displayName,
          decision,
          feedback,
        })
        .returning();

      const [updated] = await db
        .update(workAssignments)
        .set({ status: decision, updatedAt: new Date() })
        .where(eq(workAssignments.id, id))
        .returning();

      // Critical business rule: approving work creates a PENDING_APPROVAL payment draft only — NEVER auto-marks Paid!
      let queuedPayment = null;
      if (decision === 'approved' && task.paymentAmountInr > 0) {
        const [existingPay] = await db
          .select({ id: paymentRecords.id })
          .from(paymentRecords)
          .where(eq(paymentRecords.assignmentId, task.id))
          .limit(1);

        if (!existingPay) {
          const [agreement] = await db
            .select({ id: compensationAgreements.id })
            .from(compensationAgreements)
            .where(and(eq(compensationAgreements.userUid, task.assigneeUid), eq(compensationAgreements.status, 'active')))
            .limit(1);

          const [createdPay] = await db
            .insert(paymentRecords)
            .values({
              agreementId: agreement?.id ?? null,
              assignmentId: task.id,
              teamMemberId: task.teamMemberId,
              userUid: task.assigneeUid,
              periodLabel: `Deliverable: ${task.title.slice(0, 80)}`,
              amountInr: task.paymentAmountInr,
              paymentType: task.paymentType,
              status: 'pending_approval',
              notes: 'Queued automatically upon manager work approval. Awaits Finance Admin review and confirmation.',
            })
            .returning();
          queuedPayment = createdPay;
        }
      }

      await logWorkforceAudit({
        action: `WORK_${decision.toUpperCase()}`,
        entityType: 'work_assignment',
        entityId: id,
        summary: `Reviewed "${task.title}" → ${decision}${queuedPayment ? ` (queued ₹${task.paymentAmountInr} pending_approval)` : ''}`,
        actor: req.platformUser!,
        previousValue: task.status,
        nextValue: decision,
      });

      res.json({ review, assignment: updated, queuedPayment });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit review.' });
    }
  }
);

// Super Admin Granular Permissions & Audit Logs
workforceRouter.get('/admin/workforce/permissions', requireAuth, requireSuperAdminOnly, async (_req, res) => {
  try {
    const [rows, users] = await Promise.all([
      db.select().from(adminPermissions),
      db
        .select({
          uid: platformUsers.uid,
          displayName: platformUsers.displayName,
          email: platformUsers.email,
          roleKey: platformUsers.roleKey,
        })
        .from(platformUsers),
    ]);
    res.json({ overrides: rows, users });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load workforce permissions.' });
  }
});

workforceRouter.put('/admin/workforce/permissions/:uid', requireAuth, requireSuperAdminOnly, async (req: AuthRequest, res) => {
  try {
    const targetUid = String(req.params.uid || '').trim();
    if (!targetUid) {
      res.status(400).json({ error: 'Target UID required.' });
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const values = {
      userUid: targetUid,
      canManageHiring: Boolean(b.canManageHiring),
      canReviewApplications: Boolean(b.canReviewApplications),
      canManageTeam: Boolean(b.canManageTeam),
      canAssignWork: Boolean(b.canAssignWork),
      canManagePayroll: Boolean(b.canManagePayroll),
      canApprovePayments: Boolean(b.canApprovePayments),
      grantedByUid: req.platformUser!.uid,
      updatedAt: new Date(),
    };

    const [saved] = await db
      .insert(adminPermissions)
      .values(values)
      .onConflictDoUpdate({
        target: adminPermissions.userUid,
        set: {
          canManageHiring: values.canManageHiring,
          canReviewApplications: values.canReviewApplications,
          canManageTeam: values.canManageTeam,
          canAssignWork: values.canAssignWork,
          canManagePayroll: values.canManagePayroll,
          canApprovePayments: values.canApprovePayments,
          grantedByUid: values.grantedByUid,
          updatedAt: values.updatedAt,
        },
      })
      .returning();

    await logWorkforceAudit({
      action: 'UPDATE_ADMIN_PERMISSIONS',
      entityType: 'admin_permissions',
      entityId: targetUid,
      summary: `Updated granular workforce permissions for ${targetUid}`,
      actor: req.platformUser!,
      nextValue: JSON.stringify({
        hiring: values.canManageHiring,
        review: values.canReviewApplications,
        team: values.canManageTeam,
        work: values.canAssignWork,
        payroll: values.canManagePayroll,
        payApprove: values.canApprovePayments,
      }),
    });

    res.json({ permissions: saved });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update permissions.' });
  }
});

workforceRouter.get(
  '/admin/workforce/audit-logs',
  requireAuth,
  requireWorkforceCap([
    'manage_hiring',
    'review_hiring_applications',
    'manage_internal_team',
    'assign_internal_work',
    'manage_workforce_payroll',
    'approve_workforce_payments',
  ]),
  async (_req, res) => {
    try {
      const logs = await db
        .select()
        .from(workforceAuditLogs)
        .orderBy(desc(workforceAuditLogs.createdAt))
        .limit(200);
      res.json({ logs });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load audit logs.' });
    }
  }
);

// ============================================================================
// 4. ADMIN — NAVARAS TEAM PAYROLL & PAYMENTS (Strictly separated!)
// ============================================================================

workforceRouter.get(
  '/admin/payroll/overview',
  requireAuth,
  requireWorkforceCap(['manage_workforce_payroll', 'approve_workforce_payments']),
  async (req: AuthRequest, res) => {
    try {
      const caps = await getEffectiveWorkforceCaps(req.platformUser);
      const { deptMap, roleMap } = await getMetaMaps();

      const [agreements, records, receipts, members, assignments, users] = await Promise.all([
        db.select().from(compensationAgreements).orderBy(desc(compensationAgreements.createdAt)),
        db.select().from(paymentRecords).orderBy(desc(paymentRecords.createdAt)),
        db.select().from(paymentReceipts).orderBy(desc(paymentReceipts.issuedAt)),
        db.select().from(internalTeamMembers).orderBy(desc(internalTeamMembers.joinedAt)),
        db.select({ id: workAssignments.id, title: workAssignments.title }).from(workAssignments),
        db.select({ uid: platformUsers.uid, displayName: platformUsers.displayName, email: platformUsers.email }).from(platformUsers),
      ]);

      const userMap = new Map(users.map((u) => [u.uid, u]));
      const memberMap = new Map(members.map((m) => [m.id, m]));
      const assignMap = new Map(assignments.map((a) => [a.id, a.title]));

      const summary = {
        pendingApprovalCount: 0,
        pendingApprovalInr: 0,
        approvedOrProcessingInr: 0,
        paidTotalInr: 0,
        paidCount: 0,
        cancelledOrFailedInr: 0,
      };
      for (const r of records) {
        if (r.status === 'pending_approval') {
          summary.pendingApprovalCount += 1;
          summary.pendingApprovalInr += r.amountInr;
        } else if (r.status === 'approved' || r.status === 'processing') {
          summary.approvedOrProcessingInr += r.amountInr;
        } else if (r.status === 'paid') {
          summary.paidTotalInr += r.amountInr;
          summary.paidCount += 1;
        } else if (r.status === 'cancelled' || r.status === 'failed') {
          summary.cancelledOrFailedInr += r.amountInr;
        }
      }

      res.json({
        capabilities: caps,
        summary,
        teamMembers: members.map((m) => ({
          ...m,
          departmentName: m.departmentId ? deptMap.get(m.departmentId) || '' : '',
          roleTitle: m.customRoleTitle || (m.roleId ? roleMap.get(m.roleId) || '' : 'Team Member'),
        })),
        agreements: agreements.map((ag) => ({
          ...ag,
          memberName: memberMap.get(ag.teamMemberId)?.displayName || userMap.get(ag.userUid)?.displayName || ag.userUid,
          memberEmail: userMap.get(ag.userUid)?.email || '',
        })),
        payments: records.map((r) => ({
          ...r,
          memberName: memberMap.get(r.teamMemberId)?.displayName || userMap.get(r.userUid)?.displayName || r.userUid,
          memberEmail: userMap.get(r.userUid)?.email || '',
          assignmentTitle: r.assignmentId ? assignMap.get(r.assignmentId) || '' : '',
          receipts: receipts.filter((rc) => rc.paymentRecordId === r.id),
        })),
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load payroll dashboard.' });
    }
  }
);

workforceRouter.post(
  '/admin/payroll/agreements',
  requireAuth,
  requireWorkforceCap(['manage_workforce_payroll']),
  async (req: AuthRequest, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const teamMemberId = parseIntId(b.teamMemberId);
      const amountInr = parsePositiveInt(b.amountInr, 0, 5_000_000);
      if (!teamMemberId || amountInr <= 0) {
        res.status(400).json({ error: 'Team member and positive compensation amount required.' });
        return;
      }
      const [member] = await db
        .select()
        .from(internalTeamMembers)
        .where(eq(internalTeamMembers.id, teamMemberId))
        .limit(1);
      if (!member) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }

      const [created] = await db
        .insert(compensationAgreements)
        .values({
          teamMemberId: member.id,
          userUid: member.userUid,
          engagementType: ENGAGEMENT_TYPES.has(String(b.engagementType)) ? String(b.engagementType) : 'internship',
          paymentType: PAYMENT_TYPES.has(String(b.paymentType)) ? String(b.paymentType) : 'fixed',
          amountInr,
          currency: 'INR',
          termsSummary: sanitizeText(b.termsSummary || '', 1500),
          status: 'active',
          approvedByUid: req.platformUser!.uid,
        })
        .returning();

      await logWorkforceAudit({
        action: 'AGREEMENT_CREATED',
        entityType: 'compensation_agreement',
        entityId: created.id,
        summary: `Created ${created.paymentType} agreement of ₹${created.amountInr} for ${member.displayName}`,
        actor: req.platformUser!,
      });

      res.status(201).json({ agreement: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create agreement.' });
    }
  }
);

workforceRouter.patch(
  '/admin/payroll/agreements/:id',
  requireAuth,
  requireWorkforceCap(['manage_workforce_payroll']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      const status = String(req.body?.status || '');
      if (!id || !AGREEMENT_STATUSES.has(status)) {
        res.status(400).json({ error: 'Valid agreement ID and status required.' });
        return;
      }
      const [updated] = await db
        .update(compensationAgreements)
        .set({ status, updatedAt: new Date() })
        .where(eq(compensationAgreements.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Agreement not found.' });
        return;
      }
      await logWorkforceAudit({
        action: 'AGREEMENT_STATUS_UPDATED',
        entityType: 'compensation_agreement',
        entityId: id,
        summary: `Updated agreement #${id} status to ${status}`,
        actor: req.platformUser!,
        nextValue: status,
      });
      res.json({ agreement: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update agreement.' });
    }
  }
);

workforceRouter.post(
  '/admin/payroll/payments',
  requireAuth,
  requireWorkforceCap(['manage_workforce_payroll']),
  async (req: AuthRequest, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const teamMemberId = parseIntId(b.teamMemberId);
      const amountInr = parsePositiveInt(b.amountInr, 0, 5_000_000);
      if (!teamMemberId || amountInr <= 0) {
        res.status(400).json({ error: 'Team member and positive payment amount required.' });
        return;
      }
      const [member] = await db
        .select()
        .from(internalTeamMembers)
        .where(eq(internalTeamMembers.id, teamMemberId))
        .limit(1);
      if (!member) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }

      const initialStatus = b.status === 'not_due' ? 'not_due' : 'pending_approval';
      const [created] = await db
        .insert(paymentRecords)
        .values({
          agreementId: parseIntId(b.agreementId),
          assignmentId: parseIntId(b.assignmentId),
          teamMemberId: member.id,
          userUid: member.userUid,
          periodLabel: sanitizeText(b.periodLabel || 'Stipend / Milestone Payment', 140),
          amountInr,
          paymentType: PAYMENT_TYPES.has(String(b.paymentType)) ? String(b.paymentType) : 'fixed',
          status: initialStatus,
          paymentMethodLabel: sanitizeText(b.paymentMethodLabel || '', 120),
          notes: sanitizeText(b.notes || '', 1000),
        })
        .returning();

      await logWorkforceAudit({
        action: 'PAYMENT_RECORD_CREATED',
        entityType: 'payment_record',
        entityId: created.id,
        summary: `Created payment record #${created.id} (₹${created.amountInr}, ${created.status}) for ${member.displayName}`,
        actor: req.platformUser!,
        nextValue: created.status,
      });

      res.status(201).json({ payment: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create payment record.' });
    }
  }
);

workforceRouter.patch(
  '/admin/payroll/payments/:id/status',
  requireAuth,
  requireWorkforceCap(['approve_workforce_payments']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      const nextStatus = String(req.body?.status || '');
      if (!id || !PAYMENT_STATUSES.has(nextStatus)) {
        res.status(400).json({ error: 'Valid payment ID and status required.' });
        return;
      }

      const [existing] = await db.select().from(paymentRecords).where(eq(paymentRecords.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Payment record not found.' });
        return;
      }

      const transactionId =
        typeof req.body?.transactionId === 'string' ? sanitizeText(req.body.transactionId, 120) : existing.transactionId;
      const paymentDate =
        typeof req.body?.paymentDate === 'string' ? sanitizeText(req.body.paymentDate, 40) : existing.paymentDate;
      const paymentMethodLabel =
        typeof req.body?.paymentMethodLabel === 'string'
          ? sanitizeText(req.body.paymentMethodLabel, 120)
          : existing.paymentMethodLabel;

      if (nextStatus === 'paid' && (!transactionId || !paymentDate)) {
        res.status(400).json({
          error: 'Transaction ID and confirmed payment date are strictly required before marking a payment as Paid.',
        });
        return;
      }

      const now = new Date();
      const patch: Partial<typeof paymentRecords.$inferInsert> = {
        status: nextStatus,
        paymentMethodLabel,
        transactionId,
        paymentDate,
        notes: typeof req.body?.notes === 'string' ? sanitizeText(req.body.notes, 1000) : existing.notes,
        updatedAt: now,
      };
      if (nextStatus === 'approved' && !existing.approvedByUid) {
        patch.approvedByUid = req.platformUser!.uid;
        patch.approvedAt = now;
      }
      if (nextStatus === 'processing' || nextStatus === 'paid') {
        if (!existing.approvedByUid) {
          patch.approvedByUid = req.platformUser!.uid;
          patch.approvedAt = now;
        }
        patch.processedByUid = req.platformUser!.uid;
      }

      const [updated] = await db.update(paymentRecords).set(patch).where(eq(paymentRecords.id, id)).returning();

      await logWorkforceAudit({
        action: `PAYMENT_${nextStatus.toUpperCase()}`,
        entityType: 'payment_record',
        entityId: id,
        summary: `Payment #${id} (₹${existing.amountInr}): ${existing.status} → ${nextStatus}${transactionId ? ` [TXN: ${transactionId}]` : ''}`,
        actor: req.platformUser!,
        previousValue: existing.status,
        nextValue: nextStatus,
      });

      res.json({ payment: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update payment status.' });
    }
  }
);

workforceRouter.post(
  '/admin/payroll/payments/:id/receipts',
  requireAuth,
  requireWorkforceCap(['manage_workforce_payroll', 'approve_workforce_payments']),
  async (req: AuthRequest, res) => {
    try {
      const paymentRecordId = parseIntId(req.params.id);
      if (!paymentRecordId) {
        res.status(400).json({ error: 'Invalid payment ID.' });
        return;
      }
      const [payment] = await db.select().from(paymentRecords).where(eq(paymentRecords.id, paymentRecordId)).limit(1);
      if (!payment) {
        res.status(404).json({ error: 'Payment record not found.' });
        return;
      }
      if (payment.status !== 'paid') {
        res.status(400).json({ error: 'Receipts can only be issued for confirmed Paid records.' });
        return;
      }

      const receiptCode =
        sanitizeText(req.body?.receiptCode || '', 60) || `NVR-PAY-${paymentRecordId}-${Date.now().toString().slice(-5)}`;

      const [created] = await db
        .insert(paymentReceipts)
        .values({
          paymentRecordId,
          receiptCode,
          receiptUrl: sanitizeExternalUrl(req.body?.receiptUrl),
          issuedByUid: req.platformUser!.uid,
          notes: sanitizeText(req.body?.notes || '', 500),
        })
        .returning();

      await logWorkforceAudit({
        action: 'RECEIPT_ISSUED',
        entityType: 'payment_receipt',
        entityId: created.id,
        summary: `Issued receipt ${created.receiptCode} for payment #${paymentRecordId}`,
        actor: req.platformUser!,
      });

      res.status(201).json({ receipt: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to issue receipt.' });
    }
  }
);
