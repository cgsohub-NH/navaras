import express from 'express';
import { and, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  businessVentures,
  careerFreelanceGigs,
  careerResumes,
  communityGroups,
  competitionEntries,
  contentReports,
  courseEnrollments,
  directMessages,
  groupMembers,
  innovationCompetitions,
  learningCourses,
  monetizationPlans,
  partnerOpportunities,
  platformUsers,
  projectAttachments,
  studentProjects,
  userFollows,
} from '../db/schema.ts';
import {
  safeJsonArray,
  sanitizeExternalUrl,
  sanitizeStringArray,
  sanitizeText,
} from '../db/platformService.ts';
import { writeAuditLog } from '../db/service.ts';
import {
  hasPermission,
  requireAnyPermission,
  requireAuth,
  type AuthRequest,
} from '../middleware/auth.ts';

export const ecosystemRouter = express.Router();

export const USER_PERSONAS = [
  { key: 'school_student', label: 'School Student', group: 'Learner' },
  { key: 'college_student', label: 'College Student', group: 'Learner' },
  { key: 'teacher', label: 'Teacher / Educator', group: 'Academic' },
  { key: 'institution', label: 'College / Institution', group: 'Academic' },
  { key: 'job_seeker', label: 'Job Seeker', group: 'Career' },
  { key: 'employee', label: 'Working Employee', group: 'Career' },
  { key: 'freelancer', label: 'Freelancer', group: 'Career' },
  { key: 'entrepreneur', label: 'Entrepreneur', group: 'Business' },
  { key: 'business_owner', label: 'Business Owner', group: 'Business' },
  { key: 'researcher', label: 'Researcher', group: 'Innovation' },
  { key: 'general_user', label: 'General User', group: 'Community' },
  { key: 'administrator', label: 'Administrator', group: 'System' },
] as const;

const ALLOWED_SELF_PERSONAS = new Set(
  USER_PERSONAS.filter((p) => p.key !== 'administrator').map((p) => p.key)
);

function isGlobalAdmin(actor: AuthRequest['platformUser']): boolean {
  return Boolean(actor && (actor.roleKey === 'super_admin' || actor.roleKey === 'admin'));
}

function parseIntId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

let seedPromise: Promise<void> | null = null;
async function ensureEcosystemSeeds(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const [{ c: courseCount }] = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(learningCourses);
      if (courseCount === 0) {
        await db
          .insert(learningCourses)
          .values([
            {
              slug: 'fullstack-typescript-bootcamp',
              title: 'Full-Stack Web Engineering with React & PostgreSQL',
              category: 'Technology',
              level: 'Intermediate',
              format: 'course',
              instructorName: 'NAVARAS Tech Faculty',
              description: 'Build production APIs, secure authentication, relational schemas, and modern responsive UIs from scratch.',
              modulesJson: JSON.stringify(['Architecture & REST APIs', 'Database Indexing & SQL', 'React State & Forms', 'Security & Deployment']),
              resourceUrl: 'https://react.dev/learn',
              durationMinutes: 360,
              priceInr: 0,
              isPremium: false,
            },
            {
              slug: 'applied-ai-india-guide',
              title: 'Applied AI & Data Science Study Notes',
              category: 'AI & ML',
              level: 'Beginner',
              format: 'notes',
              instructorName: 'Dr. Ananya Kulkarni',
              description: 'Concise study notes covering Python fundamentals, supervised learning, evaluation metrics, and Indian dataset examples.',
              modulesJson: JSON.stringify(['Python for Data', 'Linear & Tree Models', 'Metrics & Bias Checks', 'Deployment Basics']),
              resourceUrl: 'https://scikit-learn.org/stable/user_guide.html',
              durationMinutes: 180,
              priceInr: 0,
              isPremium: false,
            },
            {
              slug: 'startup-finance-101',
              title: 'Startup Validation, Pitching & Unit Economics',
              category: 'Business',
              level: 'Beginner',
              format: 'video',
              instructorName: 'Rohan Deshmukh',
              description: 'Practical video workshop for student founders covering customer discovery, pricing models, and seed pitching in India.',
              modulesJson: JSON.stringify(['Problem Validation', 'MVP Pricing', 'Unit Economics', 'Pitch Deck Craft']),
              resourceUrl: 'https://www.startupschool.org/curriculum',
              durationMinutes: 140,
              priceInr: 499,
              isPremium: true,
            },
            {
              slug: 'ui-ux-product-design-kit',
              title: 'Product Design & Accessibility Resource Pack',
              category: 'Design',
              level: 'Beginner',
              format: 'resource',
              instructorName: 'Meera Nair',
              description: 'Curated wireframing checklists, contrast testing guides, and responsive layout patterns for web and mobile apps.',
              modulesJson: JSON.stringify(['Hierarchy & Grids', 'WCAG Contrast', 'Interactive States', 'Design Systems']),
              resourceUrl: 'https://web.dev/learn/design',
              durationMinutes: 120,
              priceInr: 0,
              isPremium: false,
            },
          ])
          .onConflictDoNothing();
      }

      const [{ c: gigCount }] = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(careerFreelanceGigs);
      if (gigCount === 0) {
        await db.insert(careerFreelanceGigs).values([
          {
            title: 'Build Responsive Landing Page for Campus Startup',
            companyOrClient: 'KisanLink Labs',
            gigType: 'freelance',
            budgetLabel: '₹12,000 fixed',
            skillsJson: JSON.stringify(['React', 'Tailwind CSS', 'Responsive UI']),
            description: 'Design and implement a fast bilingual product showcase site with contact inquiry workflow.',
            status: 'open',
          },
          {
            title: 'Technical Interview Prep Playbook (DSA + System Design)',
            companyOrClient: 'NAVARAS Career Cell',
            gigType: 'interview_guide',
            budgetLabel: 'Free Guide',
            skillsJson: JSON.stringify(['Algorithms', 'SQL', 'APIs', 'Communication']),
            description: 'Structured 6-week roadmap covering arrays, graphs, relational database design, and mock interview rubrics.',
            applyUrl: 'https://roadmap.sh',
            status: 'open',
          },
          {
            title: 'Data Cleaning & Dashboarding Freelance Assignment',
            companyOrClient: 'Swasthya Analytics',
            gigType: 'freelance',
            budgetLabel: '₹8,500 fixed',
            skillsJson: JSON.stringify(['Python', 'SQL', 'Visualization']),
            description: 'Clean regional healthcare survey CSV files and produce an interactive summary report.',
            status: 'open',
          },
        ]);
      }

      const [{ c: ventureCount }] = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(businessVentures);
      if (ventureCount === 0) {
        await db.insert(businessVentures).values([
          {
            title: 'Smart Solar Cold-Storage Sharing for Rural Farmers',
            ventureType: 'business_idea',
            stage: 'Validation',
            industry: 'AgriTech',
            seekingRolesJson: JSON.stringify(['IoT Engineer', 'Operations Lead']),
            summary: 'Pay-per-crate solar cooling units near mandis to cut post-harvest vegetable spoilage by up to 35%.',
            investmentLabel: '₹3L–₹8L pilot grant',
            ownerName: 'NAVARAS Innovation Desk',
          },
          {
            title: 'Seeking Technical Co-Founder — Vernacular EdTech Platform',
            ventureType: 'cofounder',
            stage: 'MVP',
            industry: 'EdTech',
            seekingRolesJson: JSON.stringify(['Full-Stack Lead', 'Mobile Engineer']),
            summary: 'Built initial curriculum with 40 teachers across Maharashtra; looking for a product-focused engineering co-founder.',
            investmentLabel: 'Equity split (30–40%)',
            ownerName: 'NAVARAS Founder Circle',
          },
          {
            title: 'Campus Merch & Print-on-Demand Micro-Agency',
            ventureType: 'earning',
            stage: 'Revenue',
            industry: 'E-Commerce',
            seekingRolesJson: JSON.stringify(['Graphic Designer', 'Campus Ambassador']),
            summary: 'Zero-inventory club merchandise fulfillment model that earns student teams ₹15k–₹40k per semester fest.',
            investmentLabel: 'Commission based',
            ownerName: 'NAVARAS Business Hub',
          },
        ]);
      }

      const [{ c: groupCount }] = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(communityGroups);
      if (groupCount === 0) {
        await db.insert(communityGroups).values([
          {
            name: 'AI Builders India',
            category: 'AI & ML',
            description: 'Weekly paper discussions, model evaluations, and collaborative project sprints.',
            creatorName: 'NAVARAS Community',
            membersCount: 1,
          },
          {
            name: 'Founders & Co-Founder Lounge',
            category: 'Entrepreneurship',
            description: 'Connect with student founders, business owners, and early mentors to validate ideas.',
            creatorName: 'NAVARAS Community',
            membersCount: 1,
          },
          {
            name: 'Placements & Career Prep Circle',
            category: 'Career',
            description: 'Share resume feedback, interview experiences, referrals, and freelance leads.',
            creatorName: 'NAVARAS Career Cell',
            membersCount: 1,
          },
        ]);
      }

      const [{ c: compCount }] = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(innovationCompetitions);
      if (compCount === 0) {
        await db.insert(innovationCompetitions).values([
          {
            title: 'NAVARAS Bharat Innovation Challenge 2026',
            organizer: 'NAVARAS National Board',
            category: 'Innovation Challenge',
            prizeLabel: '₹1,00,000 + Verified Certificates',
            deadlineDate: '2026-08-31',
            description: 'Submit practical solutions addressing sustainability, education, healthcare, or rural empowerment across India.',
            rulesText: 'Open to school students, college teams, researchers, and solo builders. Original work required.',
            isSponsored: true,
            status: 'open',
          },
          {
            title: '30-Day Full-Stack Product Sprint',
            organizer: 'NAVARAS Tech Guild',
            category: 'Hackathon',
            prizeLabel: '₹40,000 + Internship Fast-Track',
            deadlineDate: '2026-07-15',
            description: 'Ship a live web or mobile MVP solving a real community problem with clean UX and real database persistence.',
            rulesText: 'Teams of 1–4 members. Must submit live link and source summary.',
            isSponsored: false,
            status: 'open',
          },
        ]);
      }

      const [{ c: planCount }] = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(monetizationPlans);
      if (planCount === 0) {
        await db
          .insert(monetizationPlans)
          .values([
            {
              code: 'FREE_COMMUNITY',
              name: 'Community Explorer',
              category: 'membership',
              priceInr: 0,
              billingCycle: 'monthly',
              description: 'Full access to core learning resources, project showcase, networking, and innovation challenges.',
              featuresJson: JSON.stringify(['Public profile & portfolio', 'Unlimited free courses', 'Join teams & groups', 'Standard competition entries']),
              paymentEnabled: false,
            },
            {
              code: 'PRO_INNOVATOR',
              name: 'Pro Innovator Pass',
              category: 'membership',
              priceInr: 299,
              billingCycle: 'monthly',
              description: 'Designed for serious builders, job seekers, and freelancers seeking accelerated visibility.',
              featuresJson: JSON.stringify(['Premium workshops & video tracks', 'Featured project showcase slot', 'Priority mentor reviews', 'Verified digital resume badges']),
              paymentEnabled: false,
            },
            {
              code: 'BUSINESS_PROMO',
              name: 'Business & Hiring Boost',
              category: 'promotion',
              priceInr: 2499,
              billingCycle: 'monthly',
              description: 'Promote startups, sponsored competitions, and verified hiring pipelines across the NAVARAS network.',
              featuresJson: JSON.stringify(['Featured venture or job listing', 'Direct talent discovery tools', 'Campaign impression tracking', 'Sponsored challenge banner']),
              paymentEnabled: false,
            },
            {
              code: 'INSTITUTION_HUB',
              name: 'College & Institution License',
              category: 'institution',
              priceInr: 14999,
              billingCycle: 'annual',
              description: 'Dedicated chapter dashboard, bulk student verification, analytics exports, and institutional branding.',
              featuresJson: JSON.stringify(['College Administrator console', 'Bulk verification & CSV exports', 'Custom branded certificates', 'Up to 5,000 student seats']),
              paymentEnabled: false,
            },
          ])
          .onConflictDoNothing();
      }
    } catch (err) {
      console.error('Ecosystem seed skipped/failed:', err);
      seedPromise = null;
    }
  })();
  return seedPromise;
}

// =========================================================================
// PUBLIC META & ROLE-PERSONALIZED DASHBOARD FEED
// =========================================================================

ecosystemRouter.get('/ecosystem/meta', async (_req, res) => {
  await ensureEcosystemSeeds();
  res.json({ personas: USER_PERSONAS });
});

ecosystemRouter.get('/ecosystem/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureEcosystemSeeds();
    const uid = req.platformUser!.uid;
    const [user] = await db.select().from(platformUsers).where(eq(platformUsers.uid, uid)).limit(1);

    const fields = [
      user?.displayName,
      user?.headline,
      user?.qualification,
      user?.bio,
      user?.city,
      user?.state,
      safeJsonArray(user?.skillsJson).length > 0 ? 'skills' : '',
      safeJsonArray(user?.interestsJson).length > 0 ? 'interests' : '',
      user?.githubUrl || user?.linkedinUrl || user?.portfolioUrl,
      user?.consentPrivacyAccepted ? 'consent' : '',
    ];
    const completionPct = Math.round((fields.filter(Boolean).length / fields.length) * 100);

    const [courses, opps, projects, competitions, suggestedUsers, enrollments] = await Promise.all([
      db.select().from(learningCourses).where(eq(learningCourses.status, 'published')).orderBy(desc(learningCourses.enrollmentsCount)).limit(4),
      db.select().from(partnerOpportunities).where(eq(partnerOpportunities.status, 'open')).orderBy(desc(partnerOpportunities.createdAt)).limit(4),
      db.select().from(studentProjects).where(or(eq(studentProjects.status, 'approved'), eq(studentProjects.status, 'featured'))).orderBy(desc(studentProjects.likesCount)).limit(4),
      db.select().from(innovationCompetitions).where(eq(innovationCompetitions.status, 'open')).orderBy(desc(innovationCompetitions.createdAt)).limit(4),
      db
        .select({
          uid: platformUsers.uid,
          displayName: platformUsers.displayName,
          persona: platformUsers.persona,
          headline: platformUsers.headline,
          collegeName: platformUsers.collegeName,
          verified: platformUsers.verified,
        })
        .from(platformUsers)
        .where(and(eq(platformUsers.consentPublicProfile, true), sql`${platformUsers.uid} != ${uid}`))
        .orderBy(desc(platformUsers.xpTotal))
        .limit(5),
      db.select().from(courseEnrollments).where(eq(courseEnrollments.userUid, uid)).limit(20),
    ]);

    res.json({
      profile: user
        ? {
            uid: user.uid,
            displayName: user.displayName,
            persona: user.persona,
            username: user.username || '',
            headline: user.headline || '',
            qualification: user.qualification || '',
            interests: safeJsonArray(user.interestsJson),
            experience: (() => {
              try {
                const parsed = JSON.parse(user.experienceJson || '[]');
                return Array.isArray(parsed) ? parsed : [];
              } catch {
                return [];
              }
            })(),
            monetizationTier: user.monetizationTier,
          }
        : null,
      completionPct,
      recommendedCourses: courses.map((c) => ({ ...c, modules: safeJsonArray(c.modulesJson) })),
      recommendedOpportunities: opps,
      trendingProjects: projects,
      upcomingCompetitions: competitions,
      suggestedConnections: suggestedUsers,
      enrollmentsCount: enrollments.length,
      completedCoursesCount: enrollments.filter((e) => e.completed).length,
    });
  } catch (error) {
    console.error('Ecosystem dashboard failed:', error);
    res.status(500).json({ error: 'Unable to load dashboard feed.' });
  }
});

ecosystemRouter.put('/ecosystem/me/persona', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const body = (req.body || {}) as Record<string, unknown>;
    const patch: Partial<typeof platformUsers.$inferInsert> = { updatedAt: new Date() };

    if (typeof body.persona === 'string' && ALLOWED_SELF_PERSONAS.has(body.persona as never)) {
      patch.persona = body.persona;
    }
    if (body.username !== undefined) {
      patch.username = sanitizeText(body.username, 40).toLowerCase().replace(/[^a-z0-9._-]/g, '');
    }
    if (body.headline !== undefined) patch.headline = sanitizeText(body.headline, 140);
    if (body.qualification !== undefined) patch.qualification = sanitizeText(body.qualification, 140);
    if (body.interests !== undefined) {
      patch.interestsJson = JSON.stringify(sanitizeStringArray(body.interests, 20, 40));
    }
    if (Array.isArray(body.experience)) {
      const cleanedExp = body.experience.slice(0, 12).map((item) => ({
        role: sanitizeText((item as Record<string, unknown>)?.role, 100),
        org: sanitizeText((item as Record<string, unknown>)?.org, 100),
        period: sanitizeText((item as Record<string, unknown>)?.period, 60),
      }));
      patch.experienceJson = JSON.stringify(cleanedExp);
    }

    const [updated] = await db
      .update(platformUsers)
      .set(patch)
      .where(eq(platformUsers.uid, uid))
      .returning({
        uid: platformUsers.uid,
        persona: platformUsers.persona,
        username: platformUsers.username,
        headline: platformUsers.headline,
        qualification: platformUsers.qualification,
        interestsJson: platformUsers.interestsJson,
      });
    res.json({ profile: updated });
  } catch (error) {
    console.error('Failed to update persona:', error);
    res.status(500).json({ error: 'Unable to save persona details.' });
  }
});

// =========================================================================
// 1. EDUCATION & LEARNING
// =========================================================================

ecosystemRouter.get('/ecosystem/courses', async (req, res) => {
  try {
    await ensureEcosystemSeeds();
    const conds: SQL[] = [eq(learningCourses.status, 'published')];
    if (typeof req.query.format === 'string' && req.query.format !== 'all') {
      conds.push(eq(learningCourses.format, req.query.format));
    }
    if (typeof req.query.category === 'string' && req.query.category !== 'all') {
      conds.push(eq(learningCourses.category, req.query.category));
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const q = `%${req.query.search.trim()}%`;
      conds.push(or(ilike(learningCourses.title, q), ilike(learningCourses.description, q))!);
    }
    const rows = await db
      .select()
      .from(learningCourses)
      .where(and(...conds))
      .orderBy(desc(learningCourses.createdAt))
      .limit(60);
    res.json({ courses: rows.map((c) => ({ ...c, modules: safeJsonArray(c.modulesJson) })) });
  } catch (error) {
    console.error('Courses query failed:', error);
    res.status(500).json({ error: 'Unable to load courses.' });
  }
});

ecosystemRouter.post('/ecosystem/courses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    const body = (req.body || {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 160);
    const description = sanitizeText(body.description, 1500);
    if (title.length < 4 || description.length < 10) {
      res.status(400).json({ error: 'Course title and description are required.' });
      return;
    }
    const format = ['course', 'notes', 'video', 'resource'].includes(String(body.format))
      ? String(body.format)
      : 'course';
    const priceInr = isGlobalAdmin(actor) ? Math.max(0, Math.round(Number(body.priceInr || 0))) : 0;

    const [created] = await db
      .insert(learningCourses)
      .values({
        slug: `course-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        title,
        category: sanitizeText(body.category, 60) || 'Technology',
        level: ['Beginner', 'Intermediate', 'Advanced'].includes(String(body.level))
          ? String(body.level)
          : 'Beginner',
        format,
        instructorUid: actor.uid,
        instructorName: actor.displayName,
        description,
        modulesJson: JSON.stringify(sanitizeStringArray(body.modules, 12, 80)),
        resourceUrl: sanitizeExternalUrl(body.resourceUrl),
        durationMinutes: Math.min(2000, Math.max(5, Math.round(Number(body.durationMinutes || 60)))),
        priceInr,
        isPremium: priceInr > 0,
        status: 'published',
      })
      .returning();
    res.status(201).json({ course: { ...created, modules: safeJsonArray(created.modulesJson) } });
  } catch (error) {
    console.error('Create course failed:', error);
    res.status(500).json({ error: 'Unable to publish learning content.' });
  }
});

ecosystemRouter.get('/ecosystem/me/enrollments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(courseEnrollments)
      .where(eq(courseEnrollments.userUid, req.platformUser!.uid));
    res.json({ enrollments: rows });
  } catch (error) {
    console.error('Enrollments fetch failed:', error);
    res.status(500).json({ error: 'Unable to load enrollments.' });
  }
});

ecosystemRouter.post('/ecosystem/courses/:id/enroll', requireAuth, async (req: AuthRequest, res) => {
  try {
    const courseId = parseIntId(req.params.id);
    if (!courseId) {
      res.status(400).json({ error: 'Invalid course ID.' });
      return;
    }
    const uid = req.platformUser!.uid;
    const [course] = await db.select().from(learningCourses).where(eq(learningCourses.id, courseId)).limit(1);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const [enrollment] = await db
      .insert(courseEnrollments)
      .values({ userUid: uid, courseId, progressPct: 0, completed: false })
      .onConflictDoNothing()
      .returning();
    if (enrollment) {
      await db
        .update(learningCourses)
        .set({ enrollmentsCount: sql`${learningCourses.enrollmentsCount} + 1` })
        .where(eq(learningCourses.id, courseId));
    }
    res.status(201).json({ enrolled: true });
  } catch (error) {
    console.error('Enroll failed:', error);
    res.status(500).json({ error: 'Unable to enroll.' });
  }
});

ecosystemRouter.patch('/ecosystem/courses/:id/progress', requireAuth, async (req: AuthRequest, res) => {
  try {
    const courseId = parseIntId(req.params.id);
    if (!courseId) {
      res.status(400).json({ error: 'Invalid course ID.' });
      return;
    }
    const pct = Math.min(100, Math.max(0, Math.round(Number(req.body?.progressPct || 0))));
    const completed = pct >= 100;
    const [updated] = await db
      .update(courseEnrollments)
      .set({
        progressPct: pct,
        completed,
        completedAt: completed ? new Date() : null,
      })
      .where(and(eq(courseEnrollments.courseId, courseId), eq(courseEnrollments.userUid, req.platformUser!.uid)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Please enroll in this course first.' });
      return;
    }
    res.json({ enrollment: updated });
  } catch (error) {
    console.error('Progress update failed:', error);
    res.status(500).json({ error: 'Unable to update progress.' });
  }
});

// =========================================================================
// 2. CAREER, FREELANCING & RESUME BUILDER
// =========================================================================

ecosystemRouter.get('/ecosystem/career/gigs', async (req, res) => {
  try {
    await ensureEcosystemSeeds();
    const conds: SQL[] = [eq(careerFreelanceGigs.status, 'open')];
    if (typeof req.query.gigType === 'string' && req.query.gigType !== 'all') {
      conds.push(eq(careerFreelanceGigs.gigType, req.query.gigType));
    }
    const [gigs, jobs] = await Promise.all([
      db.select().from(careerFreelanceGigs).where(and(...conds)).orderBy(desc(careerFreelanceGigs.createdAt)).limit(50),
      db.select().from(partnerOpportunities).where(eq(partnerOpportunities.status, 'open')).orderBy(desc(partnerOpportunities.createdAt)).limit(30),
    ]);
    res.json({
      gigs: gigs.map((g) => ({ ...g, skills: safeJsonArray(g.skillsJson) })),
      jobs,
    });
  } catch (error) {
    console.error('Career gigs failed:', error);
    res.status(500).json({ error: 'Unable to load career listings.' });
  }
});

ecosystemRouter.post('/ecosystem/career/gigs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 150);
    const description = sanitizeText(body.description, 1500);
    if (title.length < 4 || description.length < 10) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }
    const gigType = ['freelance', 'interview_guide', 'guidance'].includes(String(body.gigType))
      ? String(body.gigType)
      : 'freelance';
    const [created] = await db
      .insert(careerFreelanceGigs)
      .values({
        title,
        companyOrClient: sanitizeText(body.companyOrClient, 100) || req.platformUser!.displayName,
        gigType,
        budgetLabel: sanitizeText(body.budgetLabel, 60),
        skillsJson: JSON.stringify(sanitizeStringArray(body.skills, 10, 36)),
        description,
        applyUrl: sanitizeExternalUrl(body.applyUrl),
        postedByUid: req.platformUser!.uid,
        status: 'open',
      })
      .returning();
    res.status(201).json({ gig: { ...created, skills: safeJsonArray(created.skillsJson) } });
  } catch (error) {
    console.error('Create gig failed:', error);
    res.status(500).json({ error: 'Unable to post listing.' });
  }
});

ecosystemRouter.get('/ecosystem/me/resume', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [row] = await db
      .select()
      .from(careerResumes)
      .where(eq(careerResumes.userUid, req.platformUser!.uid))
      .limit(1);
    if (!row) {
      res.json({ resume: null });
      return;
    }
    const safeParse = (s: string | null) => {
      try {
        const p = JSON.parse(s || '[]');
        return Array.isArray(p) ? p : [];
      } catch {
        return [];
      }
    };
    res.json({
      resume: {
        ...row,
        skills: safeJsonArray(row.skillsJson),
        education: safeParse(row.educationJson),
        experience: safeParse(row.experienceJson),
        projects: safeParse(row.projectsJson),
      },
    });
  } catch (error) {
    console.error('Fetch resume failed:', error);
    res.status(500).json({ error: 'Unable to load resume.' });
  }
});

ecosystemRouter.put('/ecosystem/me/resume', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.platformUser!.uid;
    const body = (req.body || {}) as Record<string, unknown>;
    const payload = {
      userUid: uid,
      fullName: sanitizeText(body.fullName, 120) || req.platformUser!.displayName,
      headline: sanitizeText(body.headline, 160),
      summary: sanitizeText(body.summary, 1500),
      email: sanitizeText(body.email, 160),
      phone: sanitizeText(body.phone, 40),
      location: sanitizeText(body.location, 100),
      skillsJson: JSON.stringify(sanitizeStringArray(body.skills, 30, 40)),
      educationJson: JSON.stringify(Array.isArray(body.education) ? body.education.slice(0, 10) : []),
      experienceJson: JSON.stringify(Array.isArray(body.experience) ? body.experience.slice(0, 12) : []),
      projectsJson: JSON.stringify(Array.isArray(body.projects) ? body.projects.slice(0, 12) : []),
      updatedAt: new Date(),
    };

    const [saved] = await db
      .insert(careerResumes)
      .values(payload)
      .onConflictDoUpdate({
        target: careerResumes.userUid,
        set: {
          fullName: payload.fullName,
          headline: payload.headline,
          summary: payload.summary,
          email: payload.email,
          phone: payload.phone,
          location: payload.location,
          skillsJson: payload.skillsJson,
          educationJson: payload.educationJson,
          experienceJson: payload.experienceJson,
          projectsJson: payload.projectsJson,
          updatedAt: new Date(),
        },
      })
      .returning();
    res.json({ resume: saved });
  } catch (error) {
    console.error('Save resume failed:', error);
    res.status(500).json({ error: 'Unable to save resume.' });
  }
});

// =========================================================================
// 3. MONEY, BUSINESS IDEAS, STARTUPS & CO-FOUNDER DISCOVERY
// =========================================================================

ecosystemRouter.get('/ecosystem/ventures', async (req, res) => {
  try {
    await ensureEcosystemSeeds();
    const conds: SQL[] = [eq(businessVentures.status, 'published')];
    if (typeof req.query.ventureType === 'string' && req.query.ventureType !== 'all') {
      conds.push(eq(businessVentures.ventureType, req.query.ventureType));
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const q = `%${req.query.search.trim()}%`;
      conds.push(or(ilike(businessVentures.title, q), ilike(businessVentures.summary, q))!);
    }
    const rows = await db
      .select()
      .from(businessVentures)
      .where(and(...conds))
      .orderBy(desc(businessVentures.upvotes), desc(businessVentures.createdAt))
      .limit(60);
    res.json({ ventures: rows.map((v) => ({ ...v, seekingRoles: safeJsonArray(v.seekingRolesJson) })) });
  } catch (error) {
    console.error('Ventures fetch failed:', error);
    res.status(500).json({ error: 'Unable to load business ventures.' });
  }
});

ecosystemRouter.post('/ecosystem/ventures', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const title = sanitizeText(body.title, 160);
    const summary = sanitizeText(body.summary, 1500);
    if (title.length < 4 || summary.length < 10) {
      res.status(400).json({ error: 'Title and summary are required.' });
      return;
    }
    const ventureType = ['business_idea', 'startup', 'cofounder', 'earning'].includes(String(body.ventureType))
      ? String(body.ventureType)
      : 'business_idea';
    const [created] = await db
      .insert(businessVentures)
      .values({
        title,
        ventureType,
        stage: sanitizeText(body.stage, 40) || 'Idea',
        industry: sanitizeText(body.industry, 60) || 'Technology',
        seekingRolesJson: JSON.stringify(sanitizeStringArray(body.seekingRoles, 10, 40)),
        summary,
        investmentLabel: sanitizeText(body.investmentLabel, 80),
        contactUrl: sanitizeExternalUrl(body.contactUrl),
        ownerUid: req.platformUser!.uid,
        ownerName: req.platformUser!.displayName,
        status: 'published',
      })
      .returning();
    res.status(201).json({ venture: { ...created, seekingRoles: safeJsonArray(created.seekingRolesJson) } });
  } catch (error) {
    console.error('Create venture failed:', error);
    res.status(500).json({ error: 'Unable to publish venture.' });
  }
});

ecosystemRouter.post('/ecosystem/ventures/:id/upvote', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid venture ID.' });
      return;
    }
    const [updated] = await db
      .update(businessVentures)
      .set({ upvotes: sql`${businessVentures.upvotes} + 1` })
      .where(eq(businessVentures.id, id))
      .returning({ id: businessVentures.id, upvotes: businessVentures.upvotes });
    res.json({ venture: updated });
  } catch (error) {
    console.error('Venture upvote failed:', error);
    res.status(500).json({ error: 'Unable to upvote.' });
  }
});

// =========================================================================
// 4. NETWORKING, FOLLOWS, GROUPS & PRIVATE 1:1 MESSAGING
// =========================================================================

ecosystemRouter.get('/ecosystem/network/people', async (req, res) => {
  try {
    const conds: SQL[] = [eq(platformUsers.consentPublicProfile, true)];
    if (typeof req.query.persona === 'string' && req.query.persona !== 'all') {
      conds.push(eq(platformUsers.persona, req.query.persona));
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const q = `%${req.query.search.trim()}%`;
      conds.push(or(ilike(platformUsers.displayName, q), ilike(platformUsers.headline, q), ilike(platformUsers.collegeName, q))!);
    }
    const rows = await db
      .select({
        uid: platformUsers.uid,
        displayName: platformUsers.displayName,
        persona: platformUsers.persona,
        headline: platformUsers.headline,
        collegeName: platformUsers.collegeName,
        state: platformUsers.state,
        skillsJson: platformUsers.skillsJson,
        roleKey: platformUsers.roleKey,
        verified: platformUsers.verified,
        xpTotal: platformUsers.xpTotal,
      })
      .from(platformUsers)
      .where(and(...conds))
      .orderBy(desc(platformUsers.xpTotal))
      .limit(60);
    res.json({ people: rows.map((p) => ({ ...p, skills: safeJsonArray(p.skillsJson) })) });
  } catch (error) {
    console.error('Network people failed:', error);
    res.status(500).json({ error: 'Unable to load community members.' });
  }
});

ecosystemRouter.get('/ecosystem/me/following', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({ followingUid: userFollows.followingUid })
      .from(userFollows)
      .where(eq(userFollows.followerUid, req.platformUser!.uid));
    res.json({ followingUids: rows.map((r) => r.followingUid) });
  } catch (error) {
    console.error('Fetch following failed:', error);
    res.status(500).json({ error: 'Unable to load following list.' });
  }
});

ecosystemRouter.post('/ecosystem/network/follow/:targetUid', requireAuth, async (req: AuthRequest, res) => {
  try {
    const followerUid = req.platformUser!.uid;
    const followingUid = sanitizeText(req.params.targetUid, 128);
    if (!followingUid || followerUid === followingUid) {
      res.status(400).json({ error: 'Invalid follow target.' });
      return;
    }
    const existing = await db
      .select({ id: userFollows.id })
      .from(userFollows)
      .where(and(eq(userFollows.followerUid, followerUid), eq(userFollows.followingUid, followingUid)))
      .limit(1);
    if (existing.length > 0) {
      await db.delete(userFollows).where(eq(userFollows.id, existing[0].id));
      res.json({ following: false });
      return;
    }
    await db.insert(userFollows).values({ followerUid, followingUid }).onConflictDoNothing();
    res.json({ following: true });
  } catch (error) {
    console.error('Follow toggle failed:', error);
    res.status(500).json({ error: 'Unable to update follow status.' });
  }
});

ecosystemRouter.get('/ecosystem/groups', async (_req, res) => {
  try {
    await ensureEcosystemSeeds();
    const groups = await db.select().from(communityGroups).orderBy(desc(communityGroups.membersCount)).limit(50);
    res.json({ groups });
  } catch (error) {
    console.error('Groups query failed:', error);
    res.status(500).json({ error: 'Unable to load groups.' });
  }
});

ecosystemRouter.post('/ecosystem/groups', requireAuth, async (req: AuthRequest, res) => {
  try {
    const name = sanitizeText(req.body?.name, 100);
    const description = sanitizeText(req.body?.description, 500);
    if (name.length < 3) {
      res.status(400).json({ error: 'Group name is required.' });
      return;
    }
    const [group] = await db
      .insert(communityGroups)
      .values({
        name,
        category: sanitizeText(req.body?.category, 50) || 'Innovation',
        description,
        creatorUid: req.platformUser!.uid,
        creatorName: req.platformUser!.displayName,
        membersCount: 1,
      })
      .returning();
    await db.insert(groupMembers).values({ groupId: group.id, userUid: req.platformUser!.uid }).onConflictDoNothing();
    res.status(201).json({ group });
  } catch (error) {
    console.error('Create group failed:', error);
    res.status(500).json({ error: 'Unable to create group.' });
  }
});

ecosystemRouter.post('/ecosystem/groups/:id/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    const groupId = parseIntId(req.params.id);
    if (!groupId) {
      res.status(400).json({ error: 'Invalid group ID.' });
      return;
    }
    const [inserted] = await db
      .insert(groupMembers)
      .values({ groupId, userUid: req.platformUser!.uid })
      .onConflictDoNothing()
      .returning();
    if (inserted) {
      await db
        .update(communityGroups)
        .set({ membersCount: sql`${communityGroups.membersCount} + 1` })
        .where(eq(communityGroups.id, groupId));
    }
    res.json({ joined: true });
  } catch (error) {
    console.error('Join group failed:', error);
    res.status(500).json({ error: 'Unable to join group.' });
  }
});

ecosystemRouter.get('/ecosystem/messages/:peerUid', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.platformUser!.uid;
    const peer = sanitizeText(req.params.peerUid, 128);
    if (!peer) {
      res.status(400).json({ error: 'Invalid recipient.' });
      return;
    }
    const rows = await db
      .select()
      .from(directMessages)
      .where(
        or(
          and(eq(directMessages.senderUid, me), eq(directMessages.recipientUid, peer)),
          and(eq(directMessages.senderUid, peer), eq(directMessages.recipientUid, me))
        )
      )
      .orderBy(directMessages.createdAt)
      .limit(120);
    res.json({ messages: rows });
  } catch (error) {
    console.error('Messages fetch failed:', error);
    res.status(500).json({ error: 'Unable to load conversation.' });
  }
});

ecosystemRouter.post('/ecosystem/messages/:peerUid', requireAuth, async (req: AuthRequest, res) => {
  try {
    const me = req.platformUser!.uid;
    const peer = sanitizeText(req.params.peerUid, 128);
    const body = sanitizeText(req.body?.body, 1200);
    if (!peer || peer === me || !body) {
      res.status(400).json({ error: 'Recipient and message body are required.' });
      return;
    }
    const [msg] = await db
      .insert(directMessages)
      .values({
        senderUid: me,
        senderName: req.platformUser!.displayName,
        recipientUid: peer,
        body,
      })
      .returning();
    res.status(201).json({ message: msg });
  } catch (error) {
    console.error('Send message failed:', error);
    res.status(500).json({ error: 'Unable to send message.' });
  }
});

// =========================================================================
// 5. COMPETITIONS, CHALLENGES & PROJECT ATTACHMENTS
// =========================================================================

ecosystemRouter.get('/ecosystem/competitions', async (_req, res) => {
  try {
    await ensureEcosystemSeeds();
    const rows = await db
      .select()
      .from(innovationCompetitions)
      .where(sql`${innovationCompetitions.status} != 'archived'`)
      .orderBy(desc(innovationCompetitions.createdAt))
      .limit(40);
    res.json({ competitions: rows });
  } catch (error) {
    console.error('Competitions query failed:', error);
    res.status(500).json({ error: 'Unable to load competitions.' });
  }
});

ecosystemRouter.post('/ecosystem/competitions/:id/enter', requireAuth, async (req: AuthRequest, res) => {
  try {
    const competitionId = parseIntId(req.params.id);
    if (!competitionId) {
      res.status(400).json({ error: 'Invalid competition ID.' });
      return;
    }
    const title = sanitizeText(req.body?.title, 150);
    const summary = sanitizeText(req.body?.summary, 1200);
    if (title.length < 3 || summary.length < 10) {
      res.status(400).json({ error: 'Entry title and summary are required.' });
      return;
    }
    const [inserted] = await db
      .insert(competitionEntries)
      .values({
        competitionId,
        userUid: req.platformUser!.uid,
        userName: req.platformUser!.displayName,
        title,
        summary,
        submissionUrl: sanitizeExternalUrl(req.body?.submissionUrl),
      })
      .onConflictDoUpdate({
        target: [competitionEntries.competitionId, competitionEntries.userUid],
        set: { title, summary, submissionUrl: sanitizeExternalUrl(req.body?.submissionUrl), submittedAt: new Date() },
      })
      .returning();
    await db
      .update(innovationCompetitions)
      .set({
        entriesCount: sql`(select count(*)::int from competition_entries where competition_id = ${competitionId})`,
      })
      .where(eq(innovationCompetitions.id, competitionId));
    res.status(201).json({ entry: inserted });
  } catch (error) {
    console.error('Competition entry failed:', error);
    res.status(500).json({ error: 'Unable to submit entry.' });
  }
});

ecosystemRouter.get('/ecosystem/projects/:id/attachments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = parseIntId(req.params.id);
    if (!projectId) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const rows = await db
      .select()
      .from(projectAttachments)
      .where(eq(projectAttachments.projectId, projectId))
      .orderBy(desc(projectAttachments.createdAt));
    res.json({ attachments: rows });
  } catch (error) {
    console.error('Fetch attachments failed:', error);
    res.status(500).json({ error: 'Unable to load attachments.' });
  }
});

ecosystemRouter.post('/ecosystem/projects/:id/attachments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = parseIntId(req.params.id);
    if (!projectId) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const [proj] = await db.select().from(studentProjects).where(eq(studentProjects.id, projectId)).limit(1);
    if (!proj) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (proj.ownerUid !== req.platformUser!.uid && !isGlobalAdmin(req.platformUser)) {
      res.status(403).json({ error: 'Only the project owner can upload attachments.' });
      return;
    }

    const fileName = sanitizeText(req.body?.fileName, 120);
    const mimeType = sanitizeText(req.body?.mimeType, 80);
    const rawData = typeof req.body?.dataUrlOrHref === 'string' ? req.body.dataUrlOrHref.trim() : '';

    const allowedDataPrefixes = [
      'data:image/png;base64,',
      'data:image/jpeg;base64,',
      'data:image/webp;base64,',
      'data:application/pdf;base64,',
    ];
    const isSafeData = allowedDataPrefixes.some((p) => rawData.startsWith(p)) && rawData.length <= 420_000;
    const safeLink = sanitizeExternalUrl(rawData);

    if (!fileName || (!isSafeData && !safeLink)) {
      res.status(400).json({ error: 'Only https:// links or PNG/JPG/WEBP/PDF files under 300KB are allowed.' });
      return;
    }

    const [attachment] = await db
      .insert(projectAttachments)
      .values({
        projectId,
        ownerUid: req.platformUser!.uid,
        fileName,
        mimeType: mimeType || (safeLink ? 'text/uri-list' : 'application/octet-stream'),
        sizeBytes: rawData.length,
        dataUrlOrHref: isSafeData ? rawData : safeLink,
      })
      .returning();
    res.status(201).json({ attachment });
  } catch (error) {
    console.error('Upload attachment failed:', error);
    res.status(500).json({ error: 'Unable to save attachment.' });
  }
});

// =========================================================================
// 6. CONFIGURABLE MONETIZATION PLANS & CONTENT REPORTS
// =========================================================================

ecosystemRouter.get('/ecosystem/plans', async (_req, res) => {
  try {
    await ensureEcosystemSeeds();
    const rows = await db
      .select()
      .from(monetizationPlans)
      .where(eq(monetizationPlans.active, true))
      .orderBy(monetizationPlans.priceInr);
    res.json({ plans: rows.map((p) => ({ ...p, features: safeJsonArray(p.featuresJson) })) });
  } catch (error) {
    console.error('Plans query failed:', error);
    res.status(500).json({ error: 'Unable to load monetization plans.' });
  }
});

ecosystemRouter.post('/ecosystem/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const entityType = sanitizeText(req.body?.entityType, 40);
    const entityId = sanitizeText(req.body?.entityId, 100);
    const reason = sanitizeText(req.body?.reason, 500);
    if (!entityType || !entityId || reason.length < 5) {
      res.status(400).json({ error: 'Report target and reason are required.' });
      return;
    }
    const [report] = await db
      .insert(contentReports)
      .values({
        reporterUid: req.platformUser!.uid,
        reporterName: req.platformUser!.displayName,
        entityType,
        entityId,
        reason,
      })
      .returning();
    res.status(201).json({ report });
  } catch (error) {
    console.error('Submit report failed:', error);
    res.status(500).json({ error: 'Unable to submit report.' });
  }
});

// =========================================================================
// ADMIN ECOSYSTEM CONTROLS (Courses, Competitions, Plans, Moderation Reports)
// =========================================================================

ecosystemRouter.get(
  '/ecosystem/admin/overview',
  requireAuth,
  requireAnyPermission(['manage_settings', 'manage_events', 'view_analytics', 'manage_community']),
  async (_req, res) => {
    try {
      await ensureEcosystemSeeds();
      const [courses, competitions, plans, reports] = await Promise.all([
        db.select().from(learningCourses).orderBy(desc(learningCourses.createdAt)).limit(50),
        db.select().from(innovationCompetitions).orderBy(desc(innovationCompetitions.createdAt)).limit(50),
        db.select().from(monetizationPlans).orderBy(monetizationPlans.priceInr),
        db.select().from(contentReports).orderBy(desc(contentReports.createdAt)).limit(50),
      ]);
      res.json({
        courses,
        competitions,
        plans: plans.map((p) => ({ ...p, features: safeJsonArray(p.featuresJson) })),
        reports,
      });
    } catch (error) {
      console.error('Admin ecosystem overview failed:', error);
      res.status(500).json({ error: 'Unable to load admin ecosystem data.' });
    }
  }
);

ecosystemRouter.post(
  '/ecosystem/admin/competitions',
  requireAuth,
  requireAnyPermission(['manage_events', 'manage_settings']),
  async (req: AuthRequest, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const title = sanitizeText(body.title, 160);
      if (title.length < 4) {
        res.status(400).json({ error: 'Competition title is required.' });
        return;
      }
      const [created] = await db
        .insert(innovationCompetitions)
        .values({
          title,
          organizer: sanitizeText(body.organizer, 120) || 'NAVARAS',
          category: sanitizeText(body.category, 60) || 'Innovation Challenge',
          prizeLabel: sanitizeText(body.prizeLabel, 100),
          deadlineDate: sanitizeText(body.deadlineDate, 30),
          description: sanitizeText(body.description, 1500),
          rulesText: sanitizeText(body.rulesText, 1200),
          isSponsored: Boolean(body.isSponsored),
          status: 'open',
          createdByUid: req.platformUser!.uid,
        })
        .returning();
      res.status(201).json({ competition: created });
    } catch (error) {
      console.error('Create competition failed:', error);
      res.status(500).json({ error: 'Unable to create competition.' });
    }
  }
);

ecosystemRouter.patch(
  '/ecosystem/admin/plans/:id',
  requireAuth,
  requireAnyPermission(['manage_settings', 'manage_finance']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid plan ID.' });
        return;
      }
      const patch: Partial<typeof monetizationPlans.$inferInsert> = {};
      if (typeof req.body?.priceInr === 'number') patch.priceInr = Math.max(0, Math.round(req.body.priceInr));
      if (typeof req.body?.paymentEnabled === 'boolean') patch.paymentEnabled = req.body.paymentEnabled;
      if (typeof req.body?.active === 'boolean') patch.active = req.body.active;

      const [updated] = await db.update(monetizationPlans).set(patch).where(eq(monetizationPlans.id, id)).returning();
      await writeAuditLog({
        action: 'UPDATE_MONETIZATION_PLAN',
        entityType: 'plan',
        entityId: String(id),
        summary: `Updated plan ${updated?.name || id} (₹${updated?.priceInr ?? 0}, payments=${updated?.paymentEnabled})`,
        actorUid: req.platformUser!.uid,
        actorEmail: req.platformUser!.email,
        actorName: req.platformUser!.displayName,
      });
      res.json({ plan: updated });
    } catch (error) {
      console.error('Update plan failed:', error);
      res.status(500).json({ error: 'Unable to update plan.' });
    }
  }
);

ecosystemRouter.patch(
  '/ecosystem/admin/reports/:id',
  requireAuth,
  requireAnyPermission(['manage_community', 'manage_settings']),
  async (req: AuthRequest, res) => {
    try {
      const id = parseIntId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid report ID.' });
        return;
      }
      const actor = req.platformUser!;
      if (!hasPermission(actor, 'manage_community') && !hasPermission(actor, 'manage_settings')) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
      const status = ['resolved', 'dismissed', 'open'].includes(String(req.body?.status))
        ? String(req.body.status)
        : 'resolved';
      const [updated] = await db
        .update(contentReports)
        .set({ status, resolutionNote: sanitizeText(req.body?.resolutionNote, 400) })
        .where(eq(contentReports.id, id))
        .returning();
      res.json({ report: updated });
    } catch (error) {
      console.error('Resolve report failed:', error);
      res.status(500).json({ error: 'Unable to update report.' });
    }
  }
);
