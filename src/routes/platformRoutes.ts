import express from 'express';
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  digitalBadges,
  partnerColleges,
  platformUsers,
  projectMentorReviews,
  studentProjects,
  studentTeams,
  teamMembers,
  teamMessages,
  userBadges,
  verifiedCertificates,
} from '../db/schema.ts';
import {
  INDIAN_STATES,
  awardBadgeIfEligible,
  computeCertificateHash,
  csvEscape,
  ensureDefaultBadges,
  formatPlatformUserSafe,
  formatProjectDTO,
  generateCode,
  getActiveCollegeOptions,
  getSuperAdminScaleAnalytics,
  getUserDashboardOverview,
  queryProjectsPaginated,
  queryTeamsPaginated,
  sanitizeExternalUrl,
  sanitizeStringArray,
  sanitizeText,
} from '../db/platformService.ts';
import { writeAuditLog } from '../db/service.ts';
import { ROLE_MAP, type NavarasRoleKey } from '../db/permissions.ts';
import {
  hasPermission,
  requireAnyPermission,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../middleware/auth.ts';

export const platformRouter = express.Router();

function isGlobalAdmin(actor: AuthRequest['platformUser']): boolean {
  return Boolean(actor && (actor.roleKey === 'super_admin' || actor.roleKey === 'admin'));
}

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// =========================================================================
// PUBLIC READ-ONLY ENDPOINTS (Non-PII)
// =========================================================================

platformRouter.get('/platform/meta', (_req, res) => {
  res.json({
    states: INDIAN_STATES,
    categories: [
      'AI & ML',
      'AgriTech',
      'HealthTech',
      'Clean Energy',
      'FinTech',
      'EdTech',
      'Hardware & IoT',
      'CivicTech',
      'Cybersecurity',
      'Web & Mobile',
      'Robotics',
      'Other',
    ],
  });
});

platformRouter.get('/platform/colleges/options', async (_req, res) => {
  try {
    const colleges = await getActiveCollegeOptions();
    res.json({ colleges });
  } catch (error) {
    console.error('Failed to list colleges:', error);
    res.status(500).json({ error: 'Unable to load college directory.' });
  }
});

platformRouter.get('/platform/projects', async (req, res) => {
  try {
    const result = await queryProjectsPaginated({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      collegeId: parseIntId(req.query.collegeId),
      onlyPublic: true,
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 20),
    });
    res.json(result);
  } catch (error) {
    console.error('Failed to fetch public projects:', error);
    res.status(500).json({ error: 'Unable to load projects.' });
  }
});

platformRouter.get('/platform/teams', async (req, res) => {
  try {
    const result = await queryTeamsPaginated({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      domain: typeof req.query.domain === 'string' ? req.query.domain : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : 'open',
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 20),
    });
    res.json(result);
  } catch (error) {
    console.error('Failed to fetch teams:', error);
    res.status(500).json({ error: 'Unable to load teams.' });
  }
});

platformRouter.get('/platform/badges', async (_req, res) => {
  try {
    const badges = await ensureDefaultBadges();
    res.json({ badges });
  } catch (error) {
    console.error('Failed to load badges:', error);
    res.status(500).json({ error: 'Unable to load digital badges.' });
  }
});

// Public non-PII certificate verification endpoint
platformRouter.get('/platform/certificates/verify/:certCode', async (req, res) => {
  try {
    const certCode = sanitizeText(req.params.certCode, 60).toUpperCase();
    if (!certCode) {
      res.status(400).json({ error: 'Invalid certificate code.' });
      return;
    }
    const [cert] = await db
      .select({
        certCode: verifiedCertificates.certCode,
        recipientName: verifiedCertificates.recipientName,
        collegeName: verifiedCertificates.collegeName,
        title: verifiedCertificates.title,
        category: verifiedCertificates.category,
        rankTitle: verifiedCertificates.rankTitle,
        issuedByName: verifiedCertificates.issuedByName,
        periodLabel: verifiedCertificates.periodLabel,
        scorePoints: verifiedCertificates.scorePoints,
        status: verifiedCertificates.status,
        verificationHash: verifiedCertificates.verificationHash,
        issuedAt: verifiedCertificates.issuedAt,
        revokedAt: verifiedCertificates.revokedAt,
      })
      .from(verifiedCertificates)
      .where(eq(verifiedCertificates.certCode, certCode))
      .limit(1);

    if (!cert) {
      res.status(404).json({ error: 'Certificate not found.' });
      return;
    }
    res.json({ certificate: cert });
  } catch (error) {
    console.error('Certificate verification failed:', error);
    res.status(500).json({ error: 'Unable to verify certificate.' });
  }
});

// =========================================================================
// 1. STUDENT PROFILE, PERSONAL DASHBOARD & CONSENT
// =========================================================================

platformRouter.get('/platform/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const overview = await getUserDashboardOverview(req.platformUser!.uid);
    res.json(overview);
  } catch (error) {
    console.error('Failed to load personal dashboard:', error);
    res.status(500).json({ error: 'Unable to load your profile.' });
  }
});

platformRouter.put('/platform/me/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const body = (req.body || {}) as Record<string, unknown>;

    const collegeId = parseIntId(body.collegeId);
    let collegeName = sanitizeText(body.collegeName, 160);
    if (collegeId) {
      const [col] = await db
        .select({ name: partnerColleges.name })
        .from(partnerColleges)
        .where(eq(partnerColleges.id, collegeId))
        .limit(1);
      if (col) collegeName = col.name;
    }

    const patch: Partial<typeof platformUsers.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof body.displayName === 'string' && body.displayName.trim().length >= 2) {
      patch.displayName = sanitizeText(body.displayName, 120);
    }
    if (body.branch !== undefined) patch.branch = sanitizeText(body.branch, 120);
    if (body.yearOfStudy !== undefined) patch.yearOfStudy = sanitizeText(body.yearOfStudy, 40);
    if (body.semester !== undefined) patch.semester = sanitizeText(body.semester, 40);
    if (body.memberId !== undefined) patch.memberId = sanitizeText(body.memberId, 40);
    if (body.collegeId !== undefined) patch.collegeId = collegeId;
    if (collegeName || body.collegeName === '') patch.collegeName = collegeName;
    if (body.state !== undefined) patch.state = sanitizeText(body.state, 80);
    if (body.city !== undefined) patch.city = sanitizeText(body.city, 80);
    if (body.rollNumber !== undefined) patch.rollNumber = sanitizeText(body.rollNumber, 60);
    if (body.phone !== undefined) patch.phone = sanitizeText(body.phone, 24);
    if (body.bio !== undefined) patch.bio = sanitizeText(body.bio, 800);
    if (body.skills !== undefined) patch.skillsJson = JSON.stringify(sanitizeStringArray(body.skills, 20, 40));
    if (body.linkedinUrl !== undefined) patch.linkedinUrl = sanitizeExternalUrl(body.linkedinUrl);
    if (body.githubUrl !== undefined) patch.githubUrl = sanitizeExternalUrl(body.githubUrl);
    if (body.portfolioUrl !== undefined) patch.portfolioUrl = sanitizeExternalUrl(body.portfolioUrl);

    const [updated] = await db
      .update(platformUsers)
      .set(patch)
      .where(eq(platformUsers.uid, uid))
      .returning();

    res.json({ profile: formatPlatformUserSafe(updated) });
  } catch (error) {
    console.error('Failed to update profile:', error);
    res.status(500).json({ error: 'Unable to save profile.' });
  }
});

platformRouter.put('/platform/me/consent', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const body = (req.body || {}) as Record<string, unknown>;
    const acceptPrivacy = Boolean(body.consentPrivacyAccepted);

    const [updated] = await db
      .update(platformUsers)
      .set({
        consentPrivacyAccepted: acceptPrivacy,
        consentAcceptedAt: acceptPrivacy ? new Date() : null,
        consentPublicProfile:
          typeof body.consentPublicProfile === 'boolean' ? body.consentPublicProfile : true,
        consentMentorContact:
          typeof body.consentMentorContact === 'boolean' ? body.consentMentorContact : true,
        consentAnalytics:
          typeof body.consentAnalytics === 'boolean' ? body.consentAnalytics : true,
        consentVersion: '1.0',
        updatedAt: new Date(),
      })
      .where(eq(platformUsers.uid, uid))
      .returning();

    await writeAuditLog({
      action: 'UPDATE_CONSENT',
      entityType: 'user',
      entityId: uid,
      summary: `Student ${acceptPrivacy ? 'accepted' : 'updated'} privacy & data consent preferences`,
      actorUid: uid,
      actorEmail: req.platformUser!.email,
      actorName: req.platformUser!.displayName,
    });

    res.json({ profile: formatPlatformUserSafe(updated) });
  } catch (error) {
    console.error('Failed to update consent:', error);
    res.status(500).json({ error: 'Unable to save consent preferences.' });
  }
});

platformRouter.get('/platform/me/export', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const [profile] = await db.select().from(platformUsers).where(eq(platformUsers.uid, uid)).limit(1);
    const projects = await db.select().from(studentProjects).where(eq(studentProjects.ownerUid, uid));
    const memberships = await db.select().from(teamMembers).where(eq(teamMembers.userUid, uid));
    const badges = await db
      .select({
        title: digitalBadges.title,
        category: digitalBadges.category,
        awardedAt: userBadges.awardedAt,
        reason: userBadges.reason,
      })
      .from(userBadges)
      .innerJoin(digitalBadges, eq(userBadges.badgeId, digitalBadges.id))
      .where(eq(userBadges.userUid, uid));
    const certificates = await db
      .select()
      .from(verifiedCertificates)
      .where(eq(verifiedCertificates.userUid, uid));

    res.setHeader('Content-Disposition', 'attachment; filename="navaras-my-data.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      profile: profile ? formatPlatformUserSafe(profile) : null,
      projects: projects.map(formatProjectDTO),
      teamMemberships: memberships,
      badges,
      certificates,
    });
  } catch (error) {
    console.error('Data export failed:', error);
    res.status(500).json({ error: 'Unable to export account data.' });
  }
});

// =========================================================================
// 2. PROJECT UPLOAD & PROJECT MANAGEMENT (+ MENTOR REVIEWS)
// =========================================================================

platformRouter.get('/platform/me/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.ownerUid, req.platformUser!.uid))
      .orderBy(desc(studentProjects.updatedAt));
    res.json({ projects: rows.map(formatProjectDTO) });
  } catch (error) {
    console.error('Failed to fetch user projects:', error);
    res.status(500).json({ error: 'Unable to load your projects.' });
  }
});

platformRouter.post('/platform/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const body = (req.body || {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 160);
    const summary = sanitizeText(body.summary, 600);
    if (title.length < 3 || summary.length < 10) {
      res.status(400).json({ error: 'Title (min 3 chars) and summary (min 10 chars) are required.' });
      return;
    }

    const [owner] = await db.select().from(platformUsers).where(eq(platformUsers.uid, actor.uid)).limit(1);
    const statusRaw = String(body.status || 'submitted');
    const status = statusRaw === 'draft' ? 'draft' : 'submitted';

    const mediaUrls = Array.isArray(body.mediaUrls)
      ? body.mediaUrls.map(sanitizeExternalUrl).filter(Boolean).slice(0, 6)
      : [];

    const [created] = await db
      .insert(studentProjects)
      .values({
        projectCode: generateCode('PRJ'),
        ownerUid: actor.uid,
        ownerName: owner?.displayName || actor.displayName,
        collegeId: owner?.collegeId ?? null,
        collegeName: owner?.collegeName || '',
        title,
        summary,
        problemStatement: sanitizeText(body.problemStatement, 2000),
        solutionOverview: sanitizeText(body.solutionOverview, 2500),
        category: sanitizeText(body.category, 60) || 'AI & ML',
        techStackJson: JSON.stringify(sanitizeStringArray(body.techStack, 15, 40)),
        repositoryUrl: sanitizeExternalUrl(body.repositoryUrl),
        demoUrl: sanitizeExternalUrl(body.demoUrl),
        mediaUrlsJson: JSON.stringify(mediaUrls),
        status,
      })
      .returning();

    if (status === 'submitted') {
      await awardBadgeIfEligible(actor.uid, 'FIRST_PROJECT', `Submitted project "${title}"`);
    }

    res.status(201).json({ project: formatProjectDTO(created) });
  } catch (error) {
    console.error('Failed to create project:', error);
    res.status(500).json({ error: 'Unable to create project.' });
  }
});

platformRouter.put('/platform/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const actor = req.platformUser!;
    const [existing] = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const canManage =
      existing.ownerUid === actor.uid ||
      isGlobalAdmin(actor) ||
      (hasPermission(actor, 'verify_college_projects') &&
        actor.collegeId &&
        existing.collegeId === actor.collegeId);
    if (!canManage) {
      res.status(403).json({ error: 'You do not have permission to edit this project.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const patch: Partial<typeof studentProjects.$inferInsert> = { updatedAt: new Date() };
    if (typeof body.title === 'string' && body.title.trim().length >= 3) {
      patch.title = sanitizeText(body.title, 160);
    }
    if (typeof body.summary === 'string' && body.summary.trim().length >= 5) {
      patch.summary = sanitizeText(body.summary, 600);
    }
    if (body.problemStatement !== undefined) patch.problemStatement = sanitizeText(body.problemStatement, 2000);
    if (body.solutionOverview !== undefined) patch.solutionOverview = sanitizeText(body.solutionOverview, 2500);
    if (body.category !== undefined) patch.category = sanitizeText(body.category, 60) || existing.category;
    if (body.techStack !== undefined) patch.techStackJson = JSON.stringify(sanitizeStringArray(body.techStack, 15, 40));
    if (body.repositoryUrl !== undefined) patch.repositoryUrl = sanitizeExternalUrl(body.repositoryUrl);
    if (body.demoUrl !== undefined) patch.demoUrl = sanitizeExternalUrl(body.demoUrl);
    if (body.mediaUrls !== undefined) {
      patch.mediaUrlsJson = JSON.stringify(
        Array.isArray(body.mediaUrls) ? body.mediaUrls.map(sanitizeExternalUrl).filter(Boolean).slice(0, 6) : []
      );
    }
    if (body.status === 'draft' || body.status === 'submitted') {
      patch.status = body.status;
    }

    const [updated] = await db
      .update(studentProjects)
      .set(patch)
      .where(eq(studentProjects.id, id))
      .returning();

    if (patch.status === 'submitted') {
      await awardBadgeIfEligible(existing.ownerUid, 'FIRST_PROJECT', `Submitted project "${updated.title}"`);
    }

    res.json({ project: formatProjectDTO(updated) });
  } catch (error) {
    console.error('Failed to update project:', error);
    res.status(500).json({ error: 'Unable to update project.' });
  }
});

platformRouter.delete('/platform/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const actor = req.platformUser!;
    const [existing] = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (existing.ownerUid !== actor.uid && !isGlobalAdmin(actor)) {
      res.status(403).json({ error: 'Only the project owner or an administrator can delete this project.' });
      return;
    }
    await db.delete(projectMentorReviews).where(eq(projectMentorReviews.projectId, id));
    await db.delete(studentProjects).where(eq(studentProjects.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete project:', error);
    res.status(500).json({ error: 'Unable to delete project.' });
  }
});

platformRouter.post('/platform/projects/:id/like', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const [updated] = await db
      .update(studentProjects)
      .set({ likesCount: sql`${studentProjects.likesCount} + 1` })
      .where(eq(studentProjects.id, id))
      .returning({ id: studentProjects.id, likesCount: studentProjects.likesCount });
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error) {
    console.error('Failed to like project:', error);
    res.status(500).json({ error: 'Unable to like project.' });
  }
});

platformRouter.get(
  '/platform/mentor/projects',
  requireAuth,
  requireAnyPermission(['mentor_projects', 'review_projects', 'verify_college_projects']),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const scopedCollegeId =
        isGlobalAdmin(actor) || hasPermission(actor, 'mentor_projects')
          ? parseIntId(req.query.collegeId)
          : actor.collegeId;
      const result = await queryProjectsPaginated({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : 'all',
        collegeId: scopedCollegeId,
        onlyPublic: false,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 25),
      });
      res.json(result);
    } catch (error) {
      console.error('Failed to list mentor projects:', error);
      res.status(500).json({ error: 'Unable to load review queue.' });
    }
  }
);

platformRouter.get('/platform/projects/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const reviews = await db
      .select()
      .from(projectMentorReviews)
      .where(eq(projectMentorReviews.projectId, id))
      .orderBy(desc(projectMentorReviews.createdAt));
    res.json({ reviews });
  } catch (error) {
    console.error('Failed to fetch project reviews:', error);
    res.status(500).json({ error: 'Unable to load reviews.' });
  }
});

platformRouter.post(
  '/platform/projects/:id/review',
  requireAuth,
  requireAnyPermission(['mentor_projects', 'review_projects', 'verify_college_projects']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid project ID.' });
        return;
      }
      const actor = req.platformUser!;
      const [proj] = await db.select().from(studentProjects).where(eq(studentProjects.id, id)).limit(1);
      if (!proj) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      if (
        !isGlobalAdmin(actor) &&
        !hasPermission(actor, 'mentor_projects') &&
        !hasPermission(actor, 'review_projects') &&
        (!actor.collegeId || proj.collegeId !== actor.collegeId)
      ) {
        res.status(403).json({ error: 'You can only review projects belonging to your college.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const innovationScore = Math.min(10, Math.max(0, Math.round(Number(body.innovationScore || 0))));
      const feasibilityScore = Math.min(10, Math.max(0, Math.round(Number(body.feasibilityScore || 0))));
      const designScore = Math.min(10, Math.max(0, Math.round(Number(body.designScore || 0))));
      const totalScore = innovationScore + feasibilityScore + designScore;
      const feedback = sanitizeText(body.feedback, 1500);
      const allowedRecs = ['approved', 'featured', 'revision_requested', 'rejected', 'under_review'];
      const recommendation = allowedRecs.includes(String(body.recommendation))
        ? String(body.recommendation)
        : 'under_review';

      const [review] = await db
        .insert(projectMentorReviews)
        .values({
          projectId: id,
          mentorUid: actor.uid,
          mentorName: actor.displayName,
          innovationScore,
          feasibilityScore,
          designScore,
          totalScore,
          feedback,
          recommendation,
        })
        .returning();

      const [updated] = await db
        .update(studentProjects)
        .set({
          status: recommendation,
          mentorUid: actor.uid,
          mentorName: actor.displayName,
          mentorFeedback: feedback,
          reviewScore: totalScore,
          updatedAt: new Date(),
        })
        .where(eq(studentProjects.id, id))
        .returning();

      if (recommendation === 'featured') {
        await awardBadgeIfEligible(
          proj.ownerUid,
          'FEATURED_INNOVATOR',
          `Project "${proj.title}" featured by ${actor.displayName}`,
          actor.uid,
          actor.displayName
        );
      }

      await awardBadgeIfEligible(
        actor.uid,
        'CAMPUS_MENTOR',
        `Completed mentor evaluation on "${proj.title}"`
      );

      await writeAuditLog({
        action: 'REVIEW_PROJECT',
        entityType: 'project',
        entityId: String(id),
        summary: `Reviewed project "${proj.title}" → ${recommendation} (${totalScore}/30)`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
        previousValue: proj.status,
        nextValue: recommendation,
      });

      res.json({ review, project: formatProjectDTO(updated) });
    } catch (error) {
      console.error('Failed to review project:', error);
      res.status(500).json({ error: 'Unable to submit review.' });
    }
  }
);

// =========================================================================
// 3. STUDENT TEAM FORMATION & COLLABORATION
// =========================================================================

platformRouter.get('/platform/me/teams', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const myMemberships = await db
      .select()
      .from(teamMembers)
      .where(eq(teamMembers.userUid, uid));
    const memberTeamIds = myMemberships.map((m) => m.teamId);

    const createdTeams = await db
      .select()
      .from(studentTeams)
      .where(eq(studentTeams.creatorUid, uid))
      .orderBy(desc(studentTeams.createdAt));

    const allTeamIds = Array.from(new Set([...createdTeams.map((t) => t.id), ...memberTeamIds]));
    if (allTeamIds.length === 0) {
      res.json({ teams: [] });
      return;
    }

    const teams = await db
      .select()
      .from(studentTeams)
      .where(inArray(studentTeams.id, allTeamIds))
      .orderBy(desc(studentTeams.createdAt));

    const members = await db
      .select()
      .from(teamMembers)
      .where(inArray(teamMembers.teamId, allTeamIds))
      .orderBy(teamMembers.createdAt);

    const result = teams.map((t) => ({
      ...t,
      lookingForSkills: (() => {
        try {
          const p = JSON.parse(t.lookingForSkillsJson || '[]');
          return Array.isArray(p) ? p : [];
        } catch {
          return [];
        }
      })(),
      members: members.filter((m) => m.teamId === t.id),
      isCreator: t.creatorUid === uid,
    }));

    res.json({ teams: result });
  } catch (error) {
    console.error('Failed to fetch user teams:', error);
    res.status(500).json({ error: 'Unable to load your teams.' });
  }
});

platformRouter.post('/platform/teams', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const body = (req.body || {}) as Record<string, unknown>;
    const name = sanitizeText(body.name, 120);
    const description = sanitizeText(body.description, 800);
    if (name.length < 3) {
      res.status(400).json({ error: 'Team name (min 3 characters) is required.' });
      return;
    }
    const maxMembers = Math.min(12, Math.max(2, Math.round(Number(body.maxMembers || 5))));
    const [owner] = await db.select().from(platformUsers).where(eq(platformUsers.uid, actor.uid)).limit(1);

    const [team] = await db
      .insert(studentTeams)
      .values({
        teamCode: generateCode('TEAM'),
        name,
        projectId: parseIntId(body.projectId),
        collegeId: owner?.collegeId ?? null,
        collegeName: owner?.collegeName || '',
        creatorUid: actor.uid,
        creatorName: owner?.displayName || actor.displayName,
        description,
        domain: sanitizeText(body.domain, 60) || 'AI & ML',
        maxMembers,
        lookingForSkillsJson: JSON.stringify(sanitizeStringArray(body.lookingForSkills, 12, 36)),
        status: 'open',
      })
      .returning();

    await db.insert(teamMembers).values({
      teamId: team.id,
      userUid: actor.uid,
      userName: owner?.displayName || actor.displayName,
      userBranch: owner?.branch || '',
      roleInTeam: 'Team Lead',
      status: 'accepted',
      joinedAt: new Date(),
    });

    await awardBadgeIfEligible(actor.uid, 'TEAM_BUILDER', `Created team "${name}"`);

    res.status(201).json({ team });
  } catch (error) {
    console.error('Failed to create team:', error);
    res.status(500).json({ error: 'Unable to create team.' });
  }
});

platformRouter.post('/platform/teams/:id/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teamId = parseIntId(req.params.id);
    if (!teamId) {
      res.status(400).json({ error: 'Invalid team ID.' });
      return;
    }
    const actor = req.platformUser!;
    const [team] = await db.select().from(studentTeams).where(eq(studentTeams.id, teamId)).limit(1);
    if (!team) {
      res.status(404).json({ error: 'Team not found.' });
      return;
    }
    if (team.status !== 'open') {
      res.status(400).json({ error: 'This team is no longer accepting requests.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userUid, actor.uid)))
      .limit(1);
    if (existing && (existing.status === 'accepted' || existing.status === 'requested')) {
      res.status(409).json({ error: 'You already have an active membership or pending request for this team.' });
      return;
    }

    const [profile] = await db.select().from(platformUsers).where(eq(platformUsers.uid, actor.uid)).limit(1);
    const body = (req.body || {}) as Record<string, unknown>;
    const roleInTeam = sanitizeText(body.roleInTeam, 60) || 'Contributor';
    const message = sanitizeText(body.message, 400);

    const [member] = await db
      .insert(teamMembers)
      .values({
        teamId,
        userUid: actor.uid,
        userName: profile?.displayName || actor.displayName,
        userBranch: profile?.branch || '',
        roleInTeam,
        status: 'requested',
        message,
      })
      .onConflictDoUpdate({
        target: [teamMembers.teamId, teamMembers.userUid],
        set: { roleInTeam, message, status: 'requested' },
      })
      .returning();

    res.status(201).json({ member });
  } catch (error) {
    console.error('Failed to request joining team:', error);
    res.status(500).json({ error: 'Unable to send join request.' });
  }
});

platformRouter.patch(
  '/platform/teams/:id/members/:memberId',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const teamId = parseIntId(req.params.id);
      const memberId = parseIntId(req.params.memberId);
      if (!teamId || !memberId) {
        res.status(400).json({ error: 'Invalid team or member ID.' });
        return;
      }
      const actor = req.platformUser!;
      const [team] = await db.select().from(studentTeams).where(eq(studentTeams.id, teamId)).limit(1);
      if (!team) {
        res.status(404).json({ error: 'Team not found.' });
        return;
      }

      const [member] = await db
        .select()
        .from(teamMembers)
        .where(and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, teamId)))
        .limit(1);
      if (!member) {
        res.status(404).json({ error: 'Membership record not found.' });
        return;
      }

      const isManager = team.creatorUid === actor.uid || isGlobalAdmin(actor) || hasPermission(actor, 'manage_teams');
      const nextStatus = String(req.body?.status || '');
      if (nextStatus === 'left' && member.userUid === actor.uid && team.creatorUid !== actor.uid) {
        const [updated] = await db
          .update(teamMembers)
          .set({ status: 'left' })
          .where(eq(teamMembers.id, memberId))
          .returning();
        await db.update(studentTeams).set({ status: 'open', updatedAt: new Date() }).where(eq(studentTeams.id, teamId));
        res.json({ member: updated });
        return;
      }

      if (!isManager) {
        res.status(403).json({ error: 'Only the team creator or a mentor can manage join requests.' });
        return;
      }
      if (!['accepted', 'rejected', 'left'].includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid membership status.' });
        return;
      }

      const [updated] = await db
        .update(teamMembers)
        .set({
          status: nextStatus,
          joinedAt: nextStatus === 'accepted' ? new Date() : member.joinedAt,
        })
        .where(eq(teamMembers.id, memberId))
        .returning();

      if (nextStatus === 'accepted') {
        const [{ count }] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(teamMembers)
          .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.status, 'accepted')));
        if ((count || 0) >= team.maxMembers) {
          await db.update(studentTeams).set({ status: 'full', updatedAt: new Date() }).where(eq(studentTeams.id, teamId));
        }
        await awardBadgeIfEligible(member.userUid, 'TEAM_BUILDER', `Joined team "${team.name}"`);
      }

      res.json({ member: updated });
    } catch (error) {
      console.error('Failed to update team member:', error);
      res.status(500).json({ error: 'Unable to update team member.' });
    }
  }
);

async function canAccessTeamChat(teamId: number, actor: AuthRequest['platformUser']): Promise<boolean> {
  if (!actor) return false;
  if (isGlobalAdmin(actor) || hasPermission(actor, 'manage_teams')) return true;
  const [team] = await db.select().from(studentTeams).where(eq(studentTeams.id, teamId)).limit(1);
  if (!team) return false;
  if (team.creatorUid === actor.uid) return true;
  const [mem] = await db
    .select({ status: teamMembers.status })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userUid, actor.uid)))
    .limit(1);
  return mem?.status === 'accepted';
}

platformRouter.get('/platform/teams/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teamId = parseIntId(req.params.id);
    if (!teamId) {
      res.status(400).json({ error: 'Invalid team ID.' });
      return;
    }
    const allowed = await canAccessTeamChat(teamId, req.platformUser);
    if (!allowed) {
      res.status(403).json({ error: 'Join this team to view collaboration messages.' });
      return;
    }
    const messages = await db
      .select()
      .from(teamMessages)
      .where(eq(teamMessages.teamId, teamId))
      .orderBy(teamMessages.createdAt)
      .limit(120);
    res.json({ messages });
  } catch (error) {
    console.error('Failed to fetch team messages:', error);
    res.status(500).json({ error: 'Unable to load team messages.' });
  }
});

platformRouter.post('/platform/teams/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teamId = parseIntId(req.params.id);
    if (!teamId) {
      res.status(400).json({ error: 'Invalid team ID.' });
      return;
    }
    const allowed = await canAccessTeamChat(teamId, req.platformUser);
    if (!allowed) {
      res.status(403).json({ error: 'Only accepted team members can post messages.' });
      return;
    }
    const body = sanitizeText(req.body?.body, 1200);
    if (!body) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    const [message] = await db
      .insert(teamMessages)
      .values({
        teamId,
        authorUid: req.platformUser!.uid,
        authorName: req.platformUser!.displayName,
        body,
      })
      .returning();
    res.status(201).json({ message });
  } catch (error) {
    console.error('Failed to post team message:', error);
    res.status(500).json({ error: 'Unable to send message.' });
  }
});

// =========================================================================
// 4. COLLEGE MANAGEMENT DASHBOARD (Strictly Scoped to Assigned College)
// =========================================================================

function resolveCollegeScope(actor: AuthRequest['platformUser'], requestedCollegeId: unknown): number | null {
  if (!actor) return null;
  if (isGlobalAdmin(actor)) {
    return parseIntId(requestedCollegeId) ?? actor.collegeId ?? null;
  }
  return actor.collegeId ?? null;
}

platformRouter.get(
  '/platform/college/overview',
  requireAuth,
  requireAnyPermission(['manage_own_college', 'view_college_students', 'verify_college_projects']),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const collegeId = resolveCollegeScope(actor, req.query.collegeId);
      if (!collegeId) {
        res.json({ assigned: false, college: null, stats: null, branchDistribution: [] });
        return;
      }

      const [college] = await db
        .select()
        .from(partnerColleges)
        .where(eq(partnerColleges.id, collegeId))
        .limit(1);

      const [userAgg] = await db
        .select({
          totalStudents: sql<number>`count(*)::int`,
          verifiedStudents: sql<number>`count(*) filter (where ${platformUsers.verified} = true)::int`,
          consentedStudents: sql<number>`count(*) filter (where ${platformUsers.consentPrivacyAccepted} = true)::int`,
          totalXp: sql<number>`coalesce(sum(${platformUsers.xpTotal}), 0)::bigint`,
        })
        .from(platformUsers)
        .where(eq(platformUsers.collegeId, collegeId));

      const [projAgg] = await db
        .select({
          totalProjects: sql<number>`count(*)::int`,
          approvedProjects: sql<number>`count(*) filter (where ${studentProjects.status} in ('approved','featured'))::int`,
          pendingProjects: sql<number>`count(*) filter (where ${studentProjects.status} in ('submitted','under_review'))::int`,
        })
        .from(studentProjects)
        .where(eq(studentProjects.collegeId, collegeId));

      const [teamAgg] = await db
        .select({ totalTeams: sql<number>`count(*)::int` })
        .from(studentTeams)
        .where(eq(studentTeams.collegeId, collegeId));

      const [certAgg] = await db
        .select({ issuedCertificates: sql<number>`count(*)::int` })
        .from(verifiedCertificates)
        .where(and(eq(verifiedCertificates.collegeId, collegeId), eq(verifiedCertificates.status, 'issued')));

      const branchDistribution = await db
        .select({
          branch: sql<string>`coalesce(nullif(${platformUsers.branch}, ''), 'Unspecified')`,
          count: sql<number>`count(*)::int`,
        })
        .from(platformUsers)
        .where(eq(platformUsers.collegeId, collegeId))
        .groupBy(sql`coalesce(nullif(${platformUsers.branch}, ''), 'Unspecified')`)
        .orderBy(sql`count(*) desc`)
        .limit(10);

      res.json({
        assigned: true,
        college: college || null,
        stats: {
          totalStudents: userAgg?.totalStudents || 0,
          verifiedStudents: userAgg?.verifiedStudents || 0,
          consentedStudents: userAgg?.consentedStudents || 0,
          totalXp: Number(userAgg?.totalXp || 0),
          totalProjects: projAgg?.totalProjects || 0,
          approvedProjects: projAgg?.approvedProjects || 0,
          pendingProjects: projAgg?.pendingProjects || 0,
          totalTeams: teamAgg?.totalTeams || 0,
          issuedCertificates: certAgg?.issuedCertificates || 0,
        },
        branchDistribution,
      });
    } catch (error) {
      console.error('College overview failed:', error);
      res.status(500).json({ error: 'Unable to load college dashboard.' });
    }
  }
);

platformRouter.get(
  '/platform/college/students',
  requireAuth,
  requireAnyPermission(['manage_own_college', 'view_college_students']),
  async (req: AuthRequest, res) => {
    try {
      const collegeId = resolveCollegeScope(req.platformUser, req.query.collegeId);
      if (!collegeId) {
        res.json({ items: [], total: 0, page: 1, limit: 25, totalPages: 1 });
        return;
      }
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
      const offset = (page - 1) * limit;

      const conds: SQL[] = [eq(platformUsers.collegeId, collegeId)];
      if (req.query.verified === 'true') conds.push(eq(platformUsers.verified, true));
      if (req.query.verified === 'false') conds.push(eq(platformUsers.verified, false));
      if (typeof req.query.search === 'string' && req.query.search.trim()) {
        const q = `%${req.query.search.trim()}%`;
        conds.push(
          or(
            ilike(platformUsers.displayName, q),
            ilike(platformUsers.email, q),
            ilike(platformUsers.rollNumber, q),
            ilike(platformUsers.branch, q)
          )!
        );
      }

      const whereClause = and(...conds);
      const [{ total }] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(platformUsers)
        .where(whereClause);

      const rows = await db
        .select()
        .from(platformUsers)
        .where(whereClause)
        .orderBy(desc(platformUsers.createdAt))
        .limit(limit)
        .offset(offset);

      res.json({
        items: rows.map((u) => {
          const safe = formatPlatformUserSafe(u);
          return {
            ...safe,
            phone: u.consentMentorContact ? u.phone || '' : '',
          };
        }),
        total: total || 0,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil((total || 0) / limit)),
      });
    } catch (error) {
      console.error('College students query failed:', error);
      res.status(500).json({ error: 'Unable to load college students.' });
    }
  }
);

platformRouter.patch(
  '/platform/college/students/:uid/verify',
  requireAuth,
  requireAnyPermission(['manage_own_college', 'verify_students']),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const targetUid = sanitizeText(req.params.uid, 128);
      const [target] = await db
        .select()
        .from(platformUsers)
        .where(eq(platformUsers.uid, targetUid))
        .limit(1);
      if (!target) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }
      if (!isGlobalAdmin(actor) && (!actor.collegeId || target.collegeId !== actor.collegeId)) {
        res.status(403).json({ error: 'You can only verify students from your assigned college.' });
        return;
      }

      const verified = Boolean(req.body?.verified);
      const [updated] = await db
        .update(platformUsers)
        .set({ verified, updatedAt: new Date() })
        .where(eq(platformUsers.uid, targetUid))
        .returning();

      if (verified) {
        await awardBadgeIfEligible(
          targetUid,
          'VERIFIED_STUDENT',
          `Verified by ${actor.displayName}`,
          actor.uid,
          actor.displayName
        );
      }

      await writeAuditLog({
        action: verified ? 'COLLEGE_VERIFY_STUDENT' : 'COLLEGE_UNVERIFY_STUDENT',
        entityType: 'user',
        entityId: targetUid,
        summary: `${verified ? 'Verified' : 'Unverified'} student ${target.displayName} (${target.collegeName || 'Campus'})`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });

      res.json({ student: formatPlatformUserSafe(updated) });
    } catch (error) {
      console.error('College student verification failed:', error);
      res.status(500).json({ error: 'Unable to update verification.' });
    }
  }
);

platformRouter.get(
  '/platform/college/projects',
  requireAuth,
  requireAnyPermission(['manage_own_college', 'verify_college_projects']),
  async (req: AuthRequest, res) => {
    try {
      const collegeId = resolveCollegeScope(req.platformUser, req.query.collegeId);
      if (!collegeId) {
        res.json({ items: [], total: 0, page: 1, limit: 25, totalPages: 1 });
        return;
      }
      const result = await queryProjectsPaginated({
        collegeId,
        status: typeof req.query.status === 'string' ? req.query.status : 'all',
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        onlyPublic: false,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 25),
      });
      res.json(result);
    } catch (error) {
      console.error('College projects query failed:', error);
      res.status(500).json({ error: 'Unable to load college projects.' });
    }
  }
);

platformRouter.get(
  '/platform/college/export.csv',
  requireAuth,
  requireAnyPermission(['manage_own_college', 'view_college_students']),
  async (req: AuthRequest, res) => {
    try {
      const collegeId = resolveCollegeScope(req.platformUser, req.query.collegeId);
      if (!collegeId) {
        res.status(400).json({ error: 'No college assigned for export.' });
        return;
      }
      const rows = await db
        .select({
          displayName: platformUsers.displayName,
          email: platformUsers.email,
          memberId: platformUsers.memberId,
          rollNumber: platformUsers.rollNumber,
          branch: platformUsers.branch,
          yearOfStudy: platformUsers.yearOfStudy,
          verified: platformUsers.verified,
          consentPrivacyAccepted: platformUsers.consentPrivacyAccepted,
          xpTotal: platformUsers.xpTotal,
          createdAt: platformUsers.createdAt,
        })
        .from(platformUsers)
        .where(eq(platformUsers.collegeId, collegeId))
        .orderBy(desc(platformUsers.createdAt))
        .limit(5000);

      const header = [
        'Name', 'Email', 'Member ID', 'Roll Number', 'Branch', 'Year',
        'Verified', 'Privacy Consent', 'XP', 'Joined At',
      ].join(',');
      const lines = rows.map((r) =>
        [
          csvEscape(r.displayName),
          csvEscape(r.email),
          csvEscape(r.memberId),
          csvEscape(r.rollNumber),
          csvEscape(r.branch),
          csvEscape(r.yearOfStudy),
          csvEscape(r.verified ? 'Yes' : 'No'),
          csvEscape(r.consentPrivacyAccepted ? 'Accepted' : 'Pending'),
          csvEscape(r.xpTotal),
          csvEscape(r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : ''),
        ].join(',')
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="navaras-college-${collegeId}-students.csv"`);
      res.send([header, ...lines].join('\n'));
    } catch (error) {
      console.error('College CSV export failed:', error);
      res.status(500).json({ error: 'Unable to export CSV.' });
    }
  }
);

// =========================================================================
// 5. SUPER ADMIN SCALE ANALYTICS & PAGINATED NATIONAL USER DIRECTORY
// =========================================================================

platformRouter.get(
  '/platform/admin/analytics',
  requireAuth,
  requireAnyPermission(['view_platform_scale_analytics', 'view_analytics']),
  async (_req: AuthRequest, res) => {
    try {
      const analytics = await getSuperAdminScaleAnalytics();
      res.json(analytics);
    } catch (error) {
      console.error('Super admin scale analytics failed:', error);
      res.status(500).json({ error: 'Unable to load scale analytics.' });
    }
  }
);

platformRouter.get(
  '/platform/admin/users',
  requireAuth,
  requireAnyPermission(['view_users', 'manage_users', 'manage_roles']),
  async (req: AuthRequest, res) => {
    try {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
      const offset = (page - 1) * limit;

      const conds: SQL[] = [];
      if (typeof req.query.roleKey === 'string' && req.query.roleKey !== 'all') {
        conds.push(eq(platformUsers.roleKey, req.query.roleKey));
      }
      if (typeof req.query.state === 'string' && req.query.state !== 'all' && req.query.state.trim()) {
        conds.push(eq(platformUsers.state, req.query.state.trim()));
      }
      const collegeId = parseIntId(req.query.collegeId);
      if (collegeId) conds.push(eq(platformUsers.collegeId, collegeId));
      if (req.query.verified === 'true') conds.push(eq(platformUsers.verified, true));
      if (req.query.verified === 'false') conds.push(eq(platformUsers.verified, false));
      if (typeof req.query.status === 'string' && (req.query.status === 'active' || req.query.status === 'suspended')) {
        conds.push(eq(platformUsers.accountStatus, req.query.status));
      }
      if (typeof req.query.search === 'string' && req.query.search.trim()) {
        const q = `%${req.query.search.trim()}%`;
        conds.push(
          or(
            ilike(platformUsers.displayName, q),
            ilike(platformUsers.email, q),
            ilike(platformUsers.memberId, q),
            ilike(platformUsers.collegeName, q),
            ilike(platformUsers.branch, q)
          )!
        );
      }

      const whereClause = conds.length > 0 ? and(...conds) : undefined;
      const [{ total }] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(platformUsers)
        .where(whereClause);

      const rows = await db
        .select()
        .from(platformUsers)
        .where(whereClause)
        .orderBy(desc(platformUsers.createdAt))
        .limit(limit)
        .offset(offset);

      res.json({
        items: rows.map(formatPlatformUserSafe),
        total: total || 0,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil((total || 0) / limit)),
      });
    } catch (error) {
      console.error('Paginated admin users failed:', error);
      res.status(500).json({ error: 'Unable to query student directory.' });
    }
  }
);

platformRouter.patch(
  '/platform/admin/users/:uid/college',
  requireAuth,
  requireAnyPermission(['manage_users', 'manage_roles']),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const targetUid = sanitizeText(req.params.uid, 128);
      const collegeId = parseIntId(req.body?.collegeId);
      let collegeName = '';
      if (collegeId) {
        const [col] = await db
          .select({ name: partnerColleges.name })
          .from(partnerColleges)
          .where(eq(partnerColleges.id, collegeId))
          .limit(1);
        if (!col) {
          res.status(404).json({ error: 'Selected college not found.' });
          return;
        }
        collegeName = col.name;
      }

      const [updated] = await db
        .update(platformUsers)
        .set({ collegeId, collegeName, updatedAt: new Date() })
        .where(eq(platformUsers.uid, targetUid))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      await writeAuditLog({
        action: 'ASSIGN_COLLEGE',
        entityType: 'user',
        entityId: targetUid,
        summary: `Assigned ${updated.displayName} to college: ${collegeName || 'None'}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });

      res.json({ user: formatPlatformUserSafe(updated) });
    } catch (error) {
      console.error('Assign college failed:', error);
      res.status(500).json({ error: 'Unable to assign college.' });
    }
  }
);

// =========================================================================
// 6. ACHIEVEMENTS, DIGITAL BADGES & VERIFIED CERTIFICATES
// =========================================================================

platformRouter.get('/platform/me/badges', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureDefaultBadges();
    const earned = await db
      .select({
        id: userBadges.id,
        badgeId: digitalBadges.id,
        code: digitalBadges.code,
        title: digitalBadges.title,
        description: digitalBadges.description,
        category: digitalBadges.category,
        iconKey: digitalBadges.iconKey,
        colorHex: digitalBadges.colorHex,
        xpBonus: digitalBadges.xpBonus,
        awardedByName: userBadges.awardedByName,
        reason: userBadges.reason,
        awardedAt: userBadges.awardedAt,
      })
      .from(userBadges)
      .innerJoin(digitalBadges, eq(userBadges.badgeId, digitalBadges.id))
      .where(eq(userBadges.userUid, req.platformUser!.uid))
      .orderBy(desc(userBadges.awardedAt));

    res.json({ badges: earned });
  } catch (error) {
    console.error('Failed to fetch earned badges:', error);
    res.status(500).json({ error: 'Unable to load earned badges.' });
  }
});

platformRouter.post(
  '/platform/admin/badges',
  requireAuth,
  requirePermission('issue_badges'),
  async (req: AuthRequest, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 80);
      const code = sanitizeText(body.code, 40).toUpperCase().replace(/[^A-Z0-9_]/g, '_') || `BADGE_${Date.now()}`;
      if (title.length < 3) {
        res.status(400).json({ error: 'Badge title is required.' });
        return;
      }
      const colorHex = /^#[0-9a-fA-F]{6}$/.test(String(body.colorHex || ''))
        ? String(body.colorHex)
        : '#FF9933';
      const [created] = await db
        .insert(digitalBadges)
        .values({
          code,
          title,
          description: sanitizeText(body.description, 300),
          category: sanitizeText(body.category, 40) || 'Innovation',
          iconKey: sanitizeText(body.iconKey, 30) || 'award',
          colorHex,
          xpBonus: Math.min(2000, Math.max(0, Math.round(Number(body.xpBonus || 100)))),
          criteriaText: sanitizeText(body.criteriaText, 240),
          active: true,
        })
        .returning();
      res.status(201).json({ badge: created });
    } catch (error) {
      console.error('Failed to create badge:', error);
      res.status(500).json({ error: 'Unable to create badge (code may already exist).' });
    }
  }
);

platformRouter.post(
  '/platform/admin/badges/award',
  requireAuth,
  requirePermission('issue_badges'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const userUid = sanitizeText(req.body?.userUid, 128);
      const badgeId = parseIntId(req.body?.badgeId);
      const reason = sanitizeText(req.body?.reason, 300);
      const evidenceUrl = sanitizeExternalUrl(req.body?.evidenceUrl);

      if (!userUid || !badgeId) {
        res.status(400).json({ error: 'Student UID and badge ID are required.' });
        return;
      }

      const [badge] = await db.select().from(digitalBadges).where(eq(digitalBadges.id, badgeId)).limit(1);
      const [student] = await db.select().from(platformUsers).where(eq(platformUsers.uid, userUid)).limit(1);
      if (!badge || !student) {
        res.status(404).json({ error: 'Badge or student not found.' });
        return;
      }

      const [awarded] = await db
        .insert(userBadges)
        .values({
          badgeId,
          userUid,
          awardedByUid: actor.uid,
          awardedByName: actor.displayName,
          reason,
          evidenceUrl,
        })
        .onConflictDoNothing()
        .returning();

      if (!awarded) {
        res.status(409).json({ error: 'This student already owns this badge.' });
        return;
      }

      if (badge.xpBonus > 0) {
        await db
          .update(platformUsers)
          .set({ xpTotal: sql`${platformUsers.xpTotal} + ${badge.xpBonus}`, updatedAt: new Date() })
          .where(eq(platformUsers.uid, userUid));
      }

      await writeAuditLog({
        action: 'AWARD_BADGE',
        entityType: 'badge',
        entityId: String(badgeId),
        summary: `Awarded badge "${badge.title}" to ${student.displayName}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });

      res.status(201).json({ awarded });
    } catch (error) {
      console.error('Failed to award badge:', error);
      res.status(500).json({ error: 'Unable to award badge.' });
    }
  }
);

platformRouter.get('/platform/me/certificates', requireAuth, async (req: AuthRequest, res) => {
  try {
    const certs = await db
      .select()
      .from(verifiedCertificates)
      .where(eq(verifiedCertificates.userUid, req.platformUser!.uid))
      .orderBy(desc(verifiedCertificates.issuedAt));
    res.json({ certificates: certs });
  } catch (error) {
    console.error('Failed to load certificates:', error);
    res.status(500).json({ error: 'Unable to load your certificates.' });
  }
});

platformRouter.get(
  '/platform/admin/certificates',
  requireAuth,
  requireAnyPermission(['manage_certificates', 'view_analytics']),
  async (req: AuthRequest, res) => {
    try {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 30)));
      const offset = (page - 1) * limit;
      const [{ total }] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(verifiedCertificates);
      const items = await db
        .select()
        .from(verifiedCertificates)
        .orderBy(desc(verifiedCertificates.issuedAt))
        .limit(limit)
        .offset(offset);
      res.json({ items, total: total || 0, page, limit, totalPages: Math.max(1, Math.ceil((total || 0) / limit)) });
    } catch (error) {
      console.error('Failed to list certificates:', error);
      res.status(500).json({ error: 'Unable to load issued certificates.' });
    }
  }
);

platformRouter.post(
  '/platform/admin/certificates/issue',
  requireAuth,
  requirePermission('manage_certificates'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const body = (req.body || {}) as Record<string, unknown>;
      const userUid = sanitizeText(body.userUid, 128);
      const title = sanitizeText(body.title, 160);
      if (!userUid || title.length < 3) {
        res.status(400).json({ error: 'Recipient student and certificate title are required.' });
        return;
      }

      const [student] = await db.select().from(platformUsers).where(eq(platformUsers.uid, userUid)).limit(1);
      if (!student) {
        res.status(404).json({ error: 'Recipient student not found in directory.' });
        return;
      }

      const certCode = generateCode('NVR');
      const issuedAt = new Date();
      const verificationHash = computeCertificateHash({
        certCode,
        recipientName: student.displayName,
        title,
        userUid,
        issuedAtIso: issuedAt.toISOString(),
      });

      const [certificate] = await db
        .insert(verifiedCertificates)
        .values({
          certCode,
          userUid,
          recipientName: student.displayName,
          collegeId: student.collegeId ?? null,
          collegeName: student.collegeName || '',
          title,
          category: sanitizeText(body.category, 60) || 'Innovation',
          rankTitle: sanitizeText(body.rankTitle, 80) || 'Verified Achiever',
          issuedByUid: actor.uid,
          issuedByName: actor.displayName,
          periodLabel: sanitizeText(body.periodLabel, 40) || `${issuedAt.getFullYear()}`,
          scorePoints: Math.max(0, Math.round(Number(body.scorePoints || student.xpTotal || 0))),
          status: 'issued',
          verificationHash,
          issuedAt,
        })
        .returning();

      await writeAuditLog({
        action: 'ISSUE_CERTIFICATE',
        entityType: 'certificate',
        entityId: certCode,
        summary: `Issued verified certificate "${title}" (${certCode}) to ${student.displayName}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });

      res.status(201).json({ certificate });
    } catch (error) {
      console.error('Failed to issue certificate:', error);
      res.status(500).json({ error: 'Unable to issue certificate.' });
    }
  }
);

platformRouter.patch(
  '/platform/admin/certificates/:id/revoke',
  requireAuth,
  requirePermission('manage_certificates'),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid certificate ID.' });
        return;
      }
      const actor = req.platformUser!;
      const [updated] = await db
        .update(verifiedCertificates)
        .set({ status: 'revoked', revokedAt: new Date() })
        .where(eq(verifiedCertificates.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Certificate not found.' });
        return;
      }

      await writeAuditLog({
        action: 'REVOKE_CERTIFICATE',
        entityType: 'certificate',
        entityId: updated.certCode,
        summary: `Revoked certificate ${updated.certCode} (${updated.recipientName})`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });

      res.json({ certificate: updated });
    } catch (error) {
      console.error('Failed to revoke certificate:', error);
      res.status(500).json({ error: 'Unable to revoke certificate.' });
    }
  }
);
