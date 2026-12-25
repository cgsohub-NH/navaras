import crypto from 'crypto';
import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { db } from './index.ts';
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
} from './schema.ts';
import { ROLE_MAP, type NavarasRoleKey } from './permissions.ts';

export const DEFAULT_DIGITAL_BADGES = [
  {
    code: 'FIRST_PROJECT',
    title: 'First Project Shipped',
    description: 'Successfully uploaded and submitted your first innovation project on NAVARAS.',
    category: 'Innovation',
    iconKey: 'rocket',
    colorHex: '#FF9933',
    xpBonus: 150,
    criteriaText: 'Upload and submit at least 1 project for review.',
  },
  {
    code: 'TEAM_BUILDER',
    title: 'Team Builder',
    description: 'Formed or joined a multidisciplinary student team to collaborate on real solutions.',
    category: 'Collaboration',
    iconKey: 'users',
    colorHex: '#138808',
    xpBonus: 120,
    criteriaText: 'Create a team or become an accepted member of a NAVARAS team.',
  },
  {
    code: 'VERIFIED_STUDENT',
    title: 'Verified Campus Member',
    description: 'Identity and campus affiliation verified by your College Administrator or NAVARAS Board.',
    category: 'Identity',
    iconKey: 'shield',
    colorHex: '#000080',
    xpBonus: 100,
    criteriaText: 'Complete student profile consent and receive college verification.',
  },
  {
    code: 'FEATURED_INNOVATOR',
    title: 'Featured Innovator',
    description: 'Project reviewed and featured by NAVARAS mentors for outstanding impact and execution.',
    category: 'Excellence',
    iconKey: 'sparkles',
    colorHex: '#8B5CF6',
    xpBonus: 300,
    criteriaText: 'Earn a Featured status from a verified mentor review.',
  },
  {
    code: 'CAMPUS_MENTOR',
    title: 'Campus Mentor',
    description: 'Actively mentored student teams and delivered structured rubric evaluations.',
    category: 'Leadership',
    iconKey: 'compass',
    colorHex: '#0D9488',
    xpBonus: 250,
    criteriaText: 'Complete mentor reviews and guide active student projects.',
  },
  {
    code: 'NATIONAL_FINALIST',
    title: 'National Finalist',
    description: 'Recognized among the top student innovators across partner colleges in India.',
    category: 'Recognition',
    iconKey: 'trophy',
    colorHex: '#F59E0B',
    xpBonus: 500,
    criteriaText: 'Awarded by Super Admin for national-level innovation milestones.',
  },
];

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

export function sanitizeExternalUrl(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 600);
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

export function sanitizeStringArray(raw: unknown, maxItems = 12, maxLen = 48): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((v): v is string => typeof v === 'string')
        .map((s) => s.trim().slice(0, maxLen))
        .filter(Boolean)
    )
  ).slice(0, maxItems);
}

export function safeJsonArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function generateCode(prefix: string): string {
  const year = new Date().getFullYear();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${rand}`;
}

export function computeCertificateHash(payload: {
  certCode: string;
  recipientName: string;
  title: string;
  userUid: string;
  issuedAtIso: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(
      `${payload.certCode}|${payload.recipientName}|${payload.title}|${payload.userUid}|${payload.issuedAtIso}|NAVARAS_VERIFIED`
    )
    .digest('hex');
}

export async function ensureDefaultBadges() {
  const existing = await db.select({ code: digitalBadges.code }).from(digitalBadges);
  const existingCodes = new Set(existing.map((r) => r.code));
  const missing = DEFAULT_DIGITAL_BADGES.filter((b) => !existingCodes.has(b.code));
  if (missing.length > 0) {
    await db
      .insert(digitalBadges)
      .values(missing.map((b) => ({ ...b, active: true })))
      .onConflictDoNothing();
  }
  return db
    .select()
    .from(digitalBadges)
    .where(eq(digitalBadges.active, true))
    .orderBy(digitalBadges.xpBonus);
}

export async function awardBadgeIfEligible(
  userUid: string,
  badgeCode: string,
  reason: string,
  awardedByUid = 'system',
  awardedByName = 'NAVARAS Platform'
) {
  try {
    await ensureDefaultBadges();
    const [badge] = await db
      .select()
      .from(digitalBadges)
      .where(eq(digitalBadges.code, badgeCode))
      .limit(1);
    if (!badge) return null;

    const existing = await db
      .select({ id: userBadges.id })
      .from(userBadges)
      .where(and(eq(userBadges.userUid, userUid), eq(userBadges.badgeId, badge.id)))
      .limit(1);
    if (existing.length > 0) return null;

    const [inserted] = await db
      .insert(userBadges)
      .values({
        badgeId: badge.id,
        userUid,
        awardedByUid,
        awardedByName: sanitizeText(awardedByName, 120) || 'NAVARAS Platform',
        reason: sanitizeText(reason, 300),
      })
      .onConflictDoNothing()
      .returning();

    if (inserted && badge.xpBonus > 0) {
      await db
        .update(platformUsers)
        .set({ xpTotal: sql`${platformUsers.xpTotal} + ${badge.xpBonus}`, updatedAt: new Date() })
        .where(eq(platformUsers.uid, userUid));
    }
    return inserted || null;
  } catch (error) {
    console.error('Auto-badge award skipped:', error);
    return null;
  }
}

export async function getActiveCollegeOptions() {
  return db
    .select({
      id: partnerColleges.id,
      name: partnerColleges.name,
      city: partnerColleges.city,
      state: partnerColleges.state,
      chapterName: partnerColleges.chapterName,
      partnershipStatus: partnerColleges.partnershipStatus,
    })
    .from(partnerColleges)
    .orderBy(partnerColleges.name)
    .limit(500);
}

export function formatPlatformUserSafe(u: typeof platformUsers.$inferSelect) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    memberId: u.memberId || '',
    branch: u.branch || '',
    yearOfStudy: u.yearOfStudy || '',
    semester: u.semester || '',
    photoDataUrl: u.photoDataUrl || '',
    roleKey: u.roleKey as NavarasRoleKey,
    roleLabel: ROLE_MAP[u.roleKey as NavarasRoleKey]?.label || u.roleKey,
    accountStatus: u.accountStatus,
    verified: u.verified,
    xpTotal: u.xpTotal,
    collegeId: u.collegeId ?? null,
    collegeName: u.collegeName || '',
    state: u.state || '',
    city: u.city || '',
    rollNumber: u.rollNumber || '',
    phone: u.phone || '',
    bio: u.bio || '',
    skills: safeJsonArray(u.skillsJson),
    linkedinUrl: u.linkedinUrl || '',
    githubUrl: u.githubUrl || '',
    portfolioUrl: u.portfolioUrl || '',
    consentPrivacyAccepted: u.consentPrivacyAccepted,
    consentAcceptedAt: u.consentAcceptedAt,
    consentPublicProfile: u.consentPublicProfile,
    consentMentorContact: u.consentMentorContact,
    consentAnalytics: u.consentAnalytics,
    consentVersion: u.consentVersion || '1.0',
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export function formatProjectDTO(p: typeof studentProjects.$inferSelect) {
  return {
    id: p.id,
    projectCode: p.projectCode,
    ownerUid: p.ownerUid,
    ownerName: p.ownerName,
    collegeId: p.collegeId ?? null,
    collegeName: p.collegeName || '',
    title: p.title,
    summary: p.summary,
    problemStatement: p.problemStatement || '',
    solutionOverview: p.solutionOverview || '',
    category: p.category,
    techStack: safeJsonArray(p.techStackJson),
    repositoryUrl: p.repositoryUrl || '',
    demoUrl: p.demoUrl || '',
    mediaUrls: safeJsonArray(p.mediaUrlsJson),
    status: p.status,
    mentorUid: p.mentorUid || '',
    mentorName: p.mentorName || '',
    mentorFeedback: p.mentorFeedback || '',
    reviewScore: p.reviewScore,
    likesCount: p.likesCount,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function getUserDashboardOverview(uid: string) {
  const [userRow] = await db.select().from(platformUsers).where(eq(platformUsers.uid, uid)).limit(1);
  const [projectAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentProjects)
    .where(eq(studentProjects.ownerUid, uid));
  const [approvedAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentProjects)
    .where(and(eq(studentProjects.ownerUid, uid), inArray(studentProjects.status, ['approved', 'featured'])));
  const [teamAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(teamMembers)
    .where(and(eq(teamMembers.userUid, uid), eq(teamMembers.status, 'accepted')));
  const [badgeAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(userBadges)
    .where(eq(userBadges.userUid, uid));
  const [certAgg] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(verifiedCertificates)
    .where(and(eq(verifiedCertificates.userUid, uid), eq(verifiedCertificates.status, 'issued')));

  return {
    profile: userRow ? formatPlatformUserSafe(userRow) : null,
    stats: {
      projectsCount: projectAgg?.count || 0,
      approvedProjectsCount: approvedAgg?.count || 0,
      teamsCount: teamAgg?.count || 0,
      badgesCount: badgeAgg?.count || 0,
      certificatesCount: certAgg?.count || 0,
    },
  };
}

export async function queryProjectsPaginated(opts: {
  search?: string;
  category?: string;
  status?: string;
  collegeId?: number | null;
  onlyPublic?: boolean;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(opts.page || 1));
  const limit = Math.min(100, Math.max(1, Number(opts.limit || 20)));
  const offset = (page - 1) * limit;

  const conds: SQL[] = [];
  if (opts.onlyPublic) {
    conds.push(inArray(studentProjects.status, ['approved', 'featured']));
  } else if (opts.status && opts.status !== 'all') {
    conds.push(eq(studentProjects.status, opts.status));
  }
  if (opts.category && opts.category !== 'All' && opts.category !== 'all') {
    conds.push(eq(studentProjects.category, opts.category));
  }
  if (typeof opts.collegeId === 'number' && opts.collegeId > 0) {
    conds.push(eq(studentProjects.collegeId, opts.collegeId));
  }
  if (opts.search && opts.search.trim()) {
    const q = `%${opts.search.trim()}%`;
    conds.push(
      or(
        ilike(studentProjects.title, q),
        ilike(studentProjects.summary, q),
        ilike(studentProjects.ownerName, q),
        ilike(studentProjects.projectCode, q),
        ilike(studentProjects.collegeName, q)
      )!
    );
  }

  const whereClause = conds.length > 0 ? and(...conds) : undefined;
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(studentProjects)
    .where(whereClause);

  const rows = await db
    .select()
    .from(studentProjects)
    .where(whereClause)
    .orderBy(desc(studentProjects.createdAt))
    .limit(limit)
    .offset(offset);

  return {
    items: rows.map(formatProjectDTO),
    total: total || 0,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil((total || 0) / limit)),
  };
}

export async function queryTeamsPaginated(opts: {
  search?: string;
  domain?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(opts.page || 1));
  const limit = Math.min(100, Math.max(1, Number(opts.limit || 20)));
  const offset = (page - 1) * limit;

  const conds: SQL[] = [];
  if (opts.status && opts.status !== 'all') {
    conds.push(eq(studentTeams.status, opts.status));
  }
  if (opts.domain && opts.domain !== 'All' && opts.domain !== 'all') {
    conds.push(eq(studentTeams.domain, opts.domain));
  }
  if (opts.search && opts.search.trim()) {
    const q = `%${opts.search.trim()}%`;
    conds.push(
      or(
        ilike(studentTeams.name, q),
        ilike(studentTeams.description, q),
        ilike(studentTeams.teamCode, q),
        ilike(studentTeams.collegeName, q)
      )!
    );
  }

  const whereClause = conds.length > 0 ? and(...conds) : undefined;
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(studentTeams)
    .where(whereClause);

  const rows = await db
    .select()
    .from(studentTeams)
    .where(whereClause)
    .orderBy(desc(studentTeams.createdAt))
    .limit(limit)
    .offset(offset);

  const teamIds = rows.map((t) => t.id);
  const memberCounts: Record<number, number> = {};
  if (teamIds.length > 0) {
    const counts = await db
      .select({
        teamId: teamMembers.teamId,
        count: sql<number>`count(*)::int`,
      })
      .from(teamMembers)
      .where(and(inArray(teamMembers.teamId, teamIds), eq(teamMembers.status, 'accepted')))
      .groupBy(teamMembers.teamId);
    for (const c of counts) memberCounts[c.teamId] = c.count;
  }

  return {
    items: rows.map((t) => ({
      id: t.id,
      teamCode: t.teamCode,
      name: t.name,
      projectId: t.projectId,
      collegeId: t.collegeId,
      collegeName: t.collegeName || '',
      creatorUid: t.creatorUid,
      creatorName: t.creatorName,
      description: t.description,
      domain: t.domain,
      maxMembers: t.maxMembers,
      lookingForSkills: safeJsonArray(t.lookingForSkillsJson),
      status: t.status,
      acceptedCount: memberCounts[t.id] || 0,
      createdAt: t.createdAt,
    })),
    total: total || 0,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil((total || 0) / limit)),
  };
}

export async function getSuperAdminScaleAnalytics() {
  const [userStats] = await db
    .select({
      totalUsers: sql<number>`count(*)::int`,
      verifiedUsers: sql<number>`count(*) filter (where ${platformUsers.verified} = true)::int`,
      consentedUsers: sql<number>`count(*) filter (where ${platformUsers.consentPrivacyAccepted} = true)::int`,
      activeUsers: sql<number>`count(*) filter (where ${platformUsers.accountStatus} = 'active')::int`,
      suspendedUsers: sql<number>`count(*) filter (where ${platformUsers.accountStatus} = 'suspended')::int`,
      collegeAdmins: sql<number>`count(*) filter (where ${platformUsers.roleKey} = 'college_admin')::int`,
      mentors: sql<number>`count(*) filter (where ${platformUsers.roleKey} = 'mentor')::int`,
      totalXp: sql<number>`coalesce(sum(${platformUsers.xpTotal}), 0)::bigint`,
    })
    .from(platformUsers);

  const [collegeStats] = await db
    .select({
      totalColleges: sql<number>`count(*)::int`,
      activeColleges: sql<number>`count(*) filter (where ${partnerColleges.partnershipStatus} in ('active','mou_signed'))::int`,
    })
    .from(partnerColleges);

  const [projectStats] = await db
    .select({
      totalProjects: sql<number>`count(*)::int`,
      pendingReview: sql<number>`count(*) filter (where ${studentProjects.status} in ('submitted','under_review'))::int`,
      approvedProjects: sql<number>`count(*) filter (where ${studentProjects.status} = 'approved')::int`,
      featuredProjects: sql<number>`count(*) filter (where ${studentProjects.status} = 'featured')::int`,
    })
    .from(studentProjects);

  const [teamStats] = await db
    .select({
      totalTeams: sql<number>`count(*)::int`,
      openTeams: sql<number>`count(*) filter (where ${studentTeams.status} = 'open')::int`,
    })
    .from(studentTeams);

  const [badgeStats] = await db
    .select({ totalAwarded: sql<number>`count(*)::int` })
    .from(userBadges);

  const [certStats] = await db
    .select({
      totalIssued: sql<number>`count(*) filter (where ${verifiedCertificates.status} = 'issued')::int`,
      totalRevoked: sql<number>`count(*) filter (where ${verifiedCertificates.status} = 'revoked')::int`,
    })
    .from(verifiedCertificates);

  const [reviewStats] = await db
    .select({ totalReviews: sql<number>`count(*)::int` })
    .from(projectMentorReviews);

  const roleBreakdown = await db
    .select({
      roleKey: platformUsers.roleKey,
      count: sql<number>`count(*)::int`,
    })
    .from(platformUsers)
    .groupBy(platformUsers.roleKey)
    .orderBy(sql`count(*) desc`);

  const stateBreakdown = await db
    .select({
      state: sql<string>`coalesce(nullif(${platformUsers.state}, ''), 'Unspecified')`,
      count: sql<number>`count(*)::int`,
    })
    .from(platformUsers)
    .groupBy(sql`coalesce(nullif(${platformUsers.state}, ''), 'Unspecified')`)
    .orderBy(sql`count(*) desc`)
    .limit(12);

  const branchBreakdown = await db
    .select({
      branch: sql<string>`coalesce(nullif(${platformUsers.branch}, ''), 'Unspecified')`,
      count: sql<number>`count(*)::int`,
    })
    .from(platformUsers)
    .groupBy(sql`coalesce(nullif(${platformUsers.branch}, ''), 'Unspecified')`)
    .orderBy(sql`count(*) desc`)
    .limit(10);

  const topColleges = await db
    .select({
      collegeId: platformUsers.collegeId,
      collegeName: sql<string>`coalesce(nullif(${platformUsers.collegeName}, ''), 'Independent')`,
      students: sql<number>`count(*)::int`,
      verified: sql<number>`count(*) filter (where ${platformUsers.verified} = true)::int`,
    })
    .from(platformUsers)
    .groupBy(platformUsers.collegeId, sql`coalesce(nullif(${platformUsers.collegeName}, ''), 'Independent')`)
    .orderBy(sql`count(*) desc`)
    .limit(10);

  return {
    users: {
      total: userStats?.totalUsers || 0,
      verified: userStats?.verifiedUsers || 0,
      consented: userStats?.consentedUsers || 0,
      active: userStats?.activeUsers || 0,
      suspended: userStats?.suspendedUsers || 0,
      collegeAdmins: userStats?.collegeAdmins || 0,
      mentors: userStats?.mentors || 0,
      totalXp: Number(userStats?.totalXp || 0),
    },
    colleges: {
      total: collegeStats?.totalColleges || 0,
      active: collegeStats?.activeColleges || 0,
    },
    projects: {
      total: projectStats?.totalProjects || 0,
      pendingReview: projectStats?.pendingReview || 0,
      approved: projectStats?.approvedProjects || 0,
      featured: projectStats?.featuredProjects || 0,
    },
    teams: {
      total: teamStats?.totalTeams || 0,
      open: teamStats?.openTeams || 0,
    },
    badges: {
      awarded: badgeStats?.totalAwarded || 0,
    },
    certificates: {
      issued: certStats?.totalIssued || 0,
      revoked: certStats?.totalRevoked || 0,
    },
    reviews: {
      total: reviewStats?.totalReviews || 0,
    },
    roleBreakdown: roleBreakdown.map((r) => ({
      roleKey: r.roleKey,
      label: ROLE_MAP[r.roleKey as NavarasRoleKey]?.shortLabel || r.roleKey,
      count: r.count,
    })),
    stateBreakdown,
    branchBreakdown,
    topColleges,
  };
}
