import express from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  mentors,
  mentorshipRequests,
  platformUsers,
  savedLearningResources,
  studentRoadmapProgress,
} from '../db/schema.ts';
import {
  safeJsonArray,
  sanitizeExternalUrl,
  sanitizeStringArray,
  sanitizeText,
} from '../db/platformService.ts';
import { writeAuditLog } from '../db/service.ts';
import {
  requireAnyPermission,
  requireAuth,
  type AuthRequest,
} from '../middleware/auth.ts';

export const mentorHubRouter = express.Router();

const ALLOWED_REQUEST_TYPES = new Set([
  'career_guidance',
  'project_feedback',
  'skill_guidance',
  'doubt_solving',
]);

const ALLOWED_ROADMAP_KEYS = new Set([
  'ai',
  'machine_learning',
  'coding',
  'robotics',
  'web_development',
  'app_development',
  'ui_ux_design',
  'digital_marketing',
]);

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function serializeMentor(row: typeof mentors.$inferSelect) {
  const ratingAvg =
    row.ratingCount > 0 ? Number((row.ratingSum / row.ratingCount).toFixed(1)) : 0;
  return {
    id: row.id,
    userUid: row.userUid,
    displayName: row.displayName,
    headline: row.headline,
    bio: row.bio,
    companyOrCollege: row.companyOrCollege,
    roleTitle: row.roleTitle,
    expertise: safeJsonArray(row.expertiseJson),
    sessionTypes: safeJsonArray(row.sessionTypesJson),
    yearsExperience: row.yearsExperience,
    availabilityLabel: row.availabilityLabel,
    linkedinUrl: row.linkedinUrl,
    portfolioUrl: row.portfolioUrl,
    status: row.status,
    verified: row.verified,
    ratingAvg,
    ratingCount: row.ratingCount,
    sessionsCompleted: row.sessionsCompleted,
    adminNote: row.adminNote,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ---- Public Mentor Directory (Approved & Verified Only) ----
mentorHubRouter.get('/mentors', async (req, res) => {
  try {
    const search = sanitizeText(req.query.search, 80).toLowerCase();
    const expertiseFilter = sanitizeText(req.query.expertise, 60).toLowerCase();

    const rows = await db
      .select()
      .from(mentors)
      .where(and(eq(mentors.status, 'approved'), eq(mentors.verified, true)))
      .orderBy(desc(mentors.sessionsCompleted), desc(mentors.createdAt));

    const items = rows
      .map(serializeMentor)
      .filter((m) => {
        if (expertiseFilter && expertiseFilter !== 'all') {
          const hit = m.expertise.some((e) => e.toLowerCase().includes(expertiseFilter));
          if (!hit) return false;
        }
        if (search) {
          const hay = [
            m.displayName,
            m.headline,
            m.bio,
            m.companyOrCollege,
            m.roleTitle,
            ...m.expertise,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    res.json({ mentors: items });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load mentors.' });
  }
});

// ---- Signed-in User's Own Mentor Application / Profile ----
mentorHubRouter.get('/mentors/my-profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [row] = await db
      .select()
      .from(mentors)
      .where(eq(mentors.userUid, req.user!.uid))
      .limit(1);
    res.json({ mentor: row ? serializeMentor(row) : null });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load mentor profile.' });
  }
});

mentorHubRouter.post('/mentors/apply', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const body = (req.body || {}) as Record<string, unknown>;

    const displayName = sanitizeText(body.displayName || req.platformUser?.displayName || 'Mentor', 100);
    const headline = sanitizeText(body.headline, 180);
    const bio = sanitizeText(body.bio, 1200);
    const companyOrCollege = sanitizeText(body.companyOrCollege, 140);
    const roleTitle = sanitizeText(body.roleTitle, 100);
    const expertise = sanitizeStringArray(body.expertise, 10);
    const rawSessions = sanitizeStringArray(body.sessionTypes, 4).filter((s) =>
      ALLOWED_REQUEST_TYPES.has(s)
    );
    const sessionTypes = rawSessions.length > 0 ? rawSessions : ['career_guidance', 'project_feedback'];
    const yearsExperience = Math.min(50, Math.max(0, Math.round(Number(body.yearsExperience) || 1)));
    const availabilityLabel = sanitizeText(body.availabilityLabel, 100) || 'Flexible weekly slots';
    const linkedinUrl = sanitizeExternalUrl(body.linkedinUrl);
    const portfolioUrl = sanitizeExternalUrl(body.portfolioUrl);

    if (!displayName || headline.length < 4 || bio.length < 20 || expertise.length === 0) {
      res.status(400).json({
        error: 'Please provide your name, a concise headline, at least one expertise area, and a short bio (20+ chars).',
      });
      return;
    }

    const [existing] = await db.select().from(mentors).where(eq(mentors.userUid, uid)).limit(1);
    if (existing) {
      const [updated] = await db
        .update(mentors)
        .set({
          displayName,
          headline,
          bio,
          companyOrCollege,
          roleTitle,
          expertiseJson: JSON.stringify(expertise),
          sessionTypesJson: JSON.stringify(sessionTypes),
          yearsExperience,
          availabilityLabel,
          linkedinUrl,
          portfolioUrl,
          // Re-verify if a rejected/unverified profile re-applies
          status: existing.verified ? existing.status : 'pending',
          updatedAt: new Date(),
        })
        .where(eq(mentors.id, existing.id))
        .returning();
      res.json({ mentor: serializeMentor(updated) });
      return;
    }

    const [created] = await db
      .insert(mentors)
      .values({
        userUid: uid,
        displayName,
        headline,
        bio,
        companyOrCollege,
        roleTitle,
        expertiseJson: JSON.stringify(expertise),
        sessionTypesJson: JSON.stringify(sessionTypes),
        yearsExperience,
        availabilityLabel,
        linkedinUrl,
        portfolioUrl,
        status: 'pending',
        verified: false,
      })
      .returning();

    res.status(201).json({ mentor: serializeMentor(created) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit mentor application.' });
  }
});

// ---- Student Mentorship Requests & Mentor Inbox ----
mentorHubRouter.get('/mentors/requests/mine', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;

    const sentRows = await db
      .select()
      .from(mentorshipRequests)
      .where(eq(mentorshipRequests.studentUid, uid))
      .orderBy(desc(mentorshipRequests.createdAt));

    const mentorIds = Array.from(new Set(sentRows.map((r) => r.mentorId)));
    const mentorRows = mentorIds.length
      ? await db.select().from(mentors).where(inArray(mentors.id, mentorIds))
      : [];
    const mentorMap = new Map(mentorRows.map((m) => [m.id, m]));

    const sent = sentRows.map((r) => ({
      ...r,
      mentorName: mentorMap.get(r.mentorId)?.displayName || 'Mentor',
      mentorHeadline: mentorMap.get(r.mentorId)?.headline || '',
    }));

    const [myMentor] = await db.select().from(mentors).where(eq(mentors.userUid, uid)).limit(1);
    const incoming = myMentor
      ? await db
          .select()
          .from(mentorshipRequests)
          .where(eq(mentorshipRequests.mentorId, myMentor.id))
          .orderBy(desc(mentorshipRequests.createdAt))
      : [];

    res.json({ sent, incoming });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load mentorship requests.' });
  }
});

mentorHubRouter.post('/mentors/:id/request', requireAuth, async (req: AuthRequest, res) => {
  try {
    const mentorId = parseIntId(req.params.id);
    if (!mentorId) {
      res.status(400).json({ error: 'Invalid mentor ID.' });
      return;
    }

    const [mentor] = await db.select().from(mentors).where(eq(mentors.id, mentorId)).limit(1);
    if (!mentor || mentor.status !== 'approved' || !mentor.verified) {
      res.status(404).json({ error: 'Verified mentor not found.' });
      return;
    }
    if (mentor.userUid === req.user!.uid) {
      res.status(400).json({ error: 'You cannot send a mentorship request to yourself.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const topic = sanitizeText(body.topic, 140);
    const rawType = sanitizeText(body.requestType, 40);
    const requestType = ALLOWED_REQUEST_TYPES.has(rawType) ? rawType : 'career_guidance';
    const message = sanitizeText(body.message, 1500);
    const consentToShareProfile = Boolean(body.consentToShareProfile);

    if (topic.length < 3 || message.length < 15) {
      res.status(400).json({ error: 'Please include a topic and a short message (15+ characters).' });
      return;
    }
    if (!consentToShareProfile) {
      res.status(400).json({ error: 'Please confirm consent to share your basic student details with this mentor.' });
      return;
    }

    const [studentProfile] = await db
      .select({ displayName: platformUsers.displayName, branch: platformUsers.branch })
      .from(platformUsers)
      .where(eq(platformUsers.uid, req.user!.uid))
      .limit(1);

    const [created] = await db
      .insert(mentorshipRequests)
      .values({
        mentorId,
        studentUid: req.user!.uid,
        studentName: studentProfile?.displayName || req.platformUser?.displayName || 'NAVARAS Student',
        studentBranch: studentProfile?.branch || '',
        topic,
        requestType,
        message,
        consentToShareProfile: true,
        status: 'pending',
      })
      .returning();

    res.status(201).json({ request: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to send request.' });
  }
});

mentorHubRouter.patch('/mentors/requests/:id/respond', requireAuth, async (req: AuthRequest, res) => {
  try {
    const requestId = parseIntId(req.params.id);
    if (!requestId) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const [myMentor] = await db
      .select()
      .from(mentors)
      .where(eq(mentors.userUid, req.user!.uid))
      .limit(1);
    if (!myMentor) {
      res.status(403).json({ error: 'Only the assigned mentor can respond to this request.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(mentorshipRequests)
      .where(and(eq(mentorshipRequests.id, requestId), eq(mentorshipRequests.mentorId, myMentor.id)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Mentorship request not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const nextStatus = sanitizeText(body.status, 20);
    if (!['accepted', 'completed', 'declined'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status transition.' });
      return;
    }
    const mentorReply = sanitizeText(body.mentorReply, 1500);

    const [updated] = await db
      .update(mentorshipRequests)
      .set({
        status: nextStatus,
        mentorReply,
        updatedAt: new Date(),
      })
      .where(eq(mentorshipRequests.id, requestId))
      .returning();

    if (nextStatus === 'completed' && existing.status !== 'completed') {
      await db
        .update(mentors)
        .set({
          sessionsCompleted: myMentor.sessionsCompleted + 1,
          updatedAt: new Date(),
        })
        .where(eq(mentors.id, myMentor.id));
    }

    res.json({ request: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to respond to request.' });
  }
});

mentorHubRouter.patch('/mentors/requests/:id/rate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const requestId = parseIntId(req.params.id);
    if (!requestId) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(mentorshipRequests)
      .where(and(eq(mentorshipRequests.id, requestId), eq(mentorshipRequests.studentUid, req.user!.uid)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    if (existing.status !== 'completed') {
      res.status(400).json({ error: 'You can rate a mentorship session after it is marked completed.' });
      return;
    }
    if (existing.studentRating !== null) {
      res.status(400).json({ error: 'You have already rated this mentorship session.' });
      return;
    }

    const rating = Math.round(Number(req.body?.rating));
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }
    const feedback = sanitizeText(req.body?.feedback, 800);

    const [updated] = await db
      .update(mentorshipRequests)
      .set({
        studentRating: rating,
        studentFeedback: feedback,
        updatedAt: new Date(),
      })
      .where(eq(mentorshipRequests.id, requestId))
      .returning();

    const [mentor] = await db.select().from(mentors).where(eq(mentors.id, existing.mentorId)).limit(1);
    if (mentor) {
      await db
        .update(mentors)
        .set({
          ratingSum: mentor.ratingSum + rating,
          ratingCount: mentor.ratingCount + 1,
          updatedAt: new Date(),
        })
        .where(eq(mentors.id, mentor.id));
    }

    res.json({ request: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save rating.' });
  }
});

// ---- Admin Mentor Verification ----
mentorHubRouter.get(
  '/admin/mentors',
  requireAuth,
  requireAnyPermission(['verify_students', 'mentor_projects', 'manage_settings']),
  async (_req: AuthRequest, res) => {
    try {
      const rows = await db.select().from(mentors).orderBy(desc(mentors.createdAt));
      const allReqs = await db.select({ status: mentorshipRequests.status }).from(mentorshipRequests);
      res.json({
        mentors: rows.map(serializeMentor),
        stats: {
          total: rows.length,
          pending: rows.filter((r) => r.status === 'pending').length,
          approved: rows.filter((r) => r.status === 'approved' && r.verified).length,
          totalRequests: allReqs.length,
          completedSessions: allReqs.filter((r) => r.status === 'completed').length,
        },
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load mentors.' });
    }
  }
);

mentorHubRouter.patch(
  '/admin/mentors/:id/verify',
  requireAuth,
  requireAnyPermission(['verify_students', 'mentor_projects', 'manage_settings']),
  async (req: AuthRequest, res) => {
    try {
      const mentorId = parseIntId(req.params.id);
      if (!mentorId) {
        res.status(400).json({ error: 'Invalid mentor ID.' });
        return;
      }

      const [existing] = await db.select().from(mentors).where(eq(mentors.id, mentorId)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Mentor application not found.' });
        return;
      }

      const status = sanitizeText(req.body?.status, 20);
      if (!['approved', 'rejected', 'pending'].includes(status)) {
        res.status(400).json({ error: 'Invalid verification status.' });
        return;
      }
      const adminNote = sanitizeText(req.body?.adminNote, 500);
      const verified = status === 'approved';

      const [updated] = await db
        .update(mentors)
        .set({
          status,
          verified,
          adminNote,
          reviewedByUid: req.platformUser!.uid,
          updatedAt: new Date(),
        })
        .where(eq(mentors.id, mentorId))
        .returning();

      await writeAuditLog({
        action: verified ? 'VERIFY_MENTOR' : 'REVIEW_MENTOR',
        entityType: 'mentor',
        entityId: String(mentorId),
        summary: `Set mentor ${existing.displayName} to ${status}`,
        actorUid: req.platformUser!.uid,
        actorEmail: req.platformUser!.email,
        actorName: req.platformUser!.displayName,
        previousValue: existing.status,
        nextValue: status,
      });

      res.json({ mentor: serializeMentor(updated) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update mentor status.' });
    }
  }
);

// ---- Skill Hub Saved Resources & Learning Roadmaps ----
mentorHubRouter.get('/learning/saved', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const [savedRows, roadmapRows] = await Promise.all([
      db
        .select({ courseId: savedLearningResources.courseId })
        .from(savedLearningResources)
        .where(eq(savedLearningResources.userUid, uid)),
      db
        .select()
        .from(studentRoadmapProgress)
        .where(eq(studentRoadmapProgress.userUid, uid)),
    ]);

    const roadmaps: Record<string, string[]> = {};
    for (const r of roadmapRows) {
      roadmaps[r.roadmapKey] = safeJsonArray(r.completedStepsJson);
    }

    res.json({
      savedCourseIds: savedRows.map((s) => s.courseId),
      roadmaps,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load saved learning items.' });
  }
});

mentorHubRouter.post('/learning/saved/:courseId/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const courseId = parseIntId(req.params.courseId);
    if (!courseId) {
      res.status(400).json({ error: 'Invalid course ID.' });
      return;
    }
    const uid = req.user!.uid;
    const [existing] = await db
      .select()
      .from(savedLearningResources)
      .where(and(eq(savedLearningResources.userUid, uid), eq(savedLearningResources.courseId, courseId)))
      .limit(1);

    if (existing) {
      await db.delete(savedLearningResources).where(eq(savedLearningResources.id, existing.id));
      res.json({ saved: false, courseId });
      return;
    }

    await db.insert(savedLearningResources).values({ userUid: uid, courseId });
    res.json({ saved: true, courseId });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to toggle bookmark.' });
  }
});

mentorHubRouter.put('/learning/roadmaps/:roadmapKey', requireAuth, async (req: AuthRequest, res) => {
  try {
    const roadmapKey = sanitizeText(req.params.roadmapKey, 40).toLowerCase();
    if (!ALLOWED_ROADMAP_KEYS.has(roadmapKey)) {
      res.status(400).json({ error: 'Unknown roadmap track.' });
      return;
    }
    const completedSteps = sanitizeStringArray(req.body?.completedSteps, 25);
    const uid = req.user!.uid;

    const [existing] = await db
      .select()
      .from(studentRoadmapProgress)
      .where(
        and(
          eq(studentRoadmapProgress.userUid, uid),
          eq(studentRoadmapProgress.roadmapKey, roadmapKey)
        )
      )
      .limit(1);

    if (existing) {
      await db
        .update(studentRoadmapProgress)
        .set({
          completedStepsJson: JSON.stringify(completedSteps),
          updatedAt: new Date(),
        })
        .where(eq(studentRoadmapProgress.id, existing.id));
    } else {
      await db.insert(studentRoadmapProgress).values({
        userUid: uid,
        roadmapKey,
        completedStepsJson: JSON.stringify(completedSteps),
      });
    }

    res.json({ roadmapKey, completedSteps });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save roadmap progress.' });
  }
});
