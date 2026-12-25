import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const platformUsers = pgTable(
  'platform_users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    displayName: text('display_name').notNull().default('NAVARAS Member'),
    memberId: text('member_id').default(''),
    branch: text('branch').default(''),
    yearOfStudy: text('year_of_study').default(''),
    semester: text('semester').default(''),
    photoDataUrl: text('photo_data_url').default(''),
    roleKey: text('role_key').notNull().default('general_student'),
    accountStatus: text('account_status').notNull().default('active'), // 'active' | 'suspended'
    verified: boolean('verified').notNull().default(false),
    xpTotal: integer('xp_total').notNull().default(0),
    collegeId: integer('college_id'),
    collegeName: text('college_name').default(''),
    state: text('state').default(''),
    city: text('city').default(''),
    rollNumber: text('roll_number').default(''),
    phone: text('phone').default(''),
    bio: text('bio').default(''),
    skillsJson: text('skills_json').default('[]'),
    linkedinUrl: text('linkedin_url').default(''),
    githubUrl: text('github_url').default(''),
    portfolioUrl: text('portfolio_url').default(''),
    consentPrivacyAccepted: boolean('consent_privacy_accepted').notNull().default(false),
    consentAcceptedAt: timestamp('consent_accepted_at'),
    consentPublicProfile: boolean('consent_public_profile').notNull().default(true),
    consentMentorContact: boolean('consent_mentor_contact').notNull().default(true),
    consentAnalytics: boolean('consent_analytics').notNull().default(true),
    consentVersion: text('consent_version').default('1.0'),
    persona: text('persona').notNull().default('college_student'),
    username: text('username').default(''),
    headline: text('headline').default(''),
    qualification: text('qualification').default(''),
    interestsJson: text('interests_json').default('[]'),
    experienceJson: text('experience_json').default('[]'),
    monetizationTier: text('monetization_tier').notNull().default('free'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    roleKeyIdx: index('platform_users_role_key_idx').on(table.roleKey),
    personaIdx: index('platform_users_persona_idx').on(table.persona),
    collegeIdIdx: index('platform_users_college_id_idx').on(table.collegeId),
    stateIdx: index('platform_users_state_idx').on(table.state),
    branchIdx: index('platform_users_branch_idx').on(table.branch),
    accountStatusIdx: index('platform_users_account_status_idx').on(table.accountStatus),
    xpTotalIdx: index('platform_users_xp_total_idx').on(table.xpTotal),
    createdAtIdx: index('platform_users_created_at_idx').on(table.createdAt),
  })
);

export const roleDefinitions = pgTable('role_definitions', {
  roleKey: text('role_key').primaryKey(),
  label: text('label').notNull(),
  shortLabel: text('short_label').notNull(),
  description: text('description').notNull(),
  badgeColor: text('badge_color').notNull(),
  hierarchyLevel: integer('hierarchy_level').notNull().default(10),
  isSystemProtected: boolean('is_system_protected').notNull().default(false),
  permissionsJson: text('permissions_json').notNull().default('[]'),
  updatedByUid: text('updated_by_uid').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const appearanceSettings = pgTable('appearance_settings', {
  id: text('id').primaryKey(),
  primaryColor: text('primary_color').notNull().default('#FF9933'),
  secondaryColor: text('secondary_color').notNull().default('#8B5CF6'),
  accentColor: text('accent_color').notNull().default('#06B6D4'),
  backgroundColor: text('background_color').notNull().default('#080B16'),
  headingFont: text('heading_font').notNull().default('Space Grotesk'),
  bodyFont: text('body_font').notNull().default('Inter'),
  logoUrl: text('logo_url').notNull().default(''),
  faviconUrl: text('favicon_url').notNull().default('/favicon.svg'),
  heroBackground: text('hero_background').notNull().default('tricolor-wave'),
  showTricolorAnimation: boolean('show_tricolor_animation').notNull().default(true),
  animationIntensity: text('animation_intensity').notNull().default('balanced'),
  defaultTheme: text('default_theme').notNull().default('dark'),
  tagline: text('tagline')
    .notNull()
    .default('NAVARAS – ONE CAMPUS. MANY MINDS. ONE INNOVATIVE INDIA.'),
  updatedByUid: text('updated_by_uid').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: serial('id').primaryKey(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  summary: text('summary').notNull(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull().default(''),
  actorName: text('actor_name').notNull().default(''),
  previousValue: text('previous_value').default(''),
  nextValue: text('next_value').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const analyticsSnapshots = pgTable('analytics_snapshots', {
  id: serial('id').primaryKey(),
  totalStudents: integer('total_students').notNull().default(0),
  verifiedStudents: integer('verified_students').notNull().default(0),
  activeTeamMembers: integer('active_team_members').notNull().default(0),
  totalProjects: integer('total_projects').notNull().default(0),
  totalIdeas: integer('total_ideas').notNull().default(0),
  totalEvents: integer('total_events').notNull().default(0),
  totalCertificates: integer('total_certificates').notNull().default(0),
  totalCommunityMembers: integer('total_community_members').notNull().default(0),
  capturedByUid: text('captured_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ---- NAVARAS Business Hub (ONLY 4 authorized revenue modules) ----

export const sponsors = pgTable('sponsors', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  packageTier: text('package_tier').notNull().default('Silver'), // 'Title' | 'Platinum' | 'Gold' | 'Silver' | 'Partner'
  industry: text('industry').default(''),
  contactName: text('contact_name').default(''),
  contactEmail: text('contact_email').default(''),
  websiteUrl: text('website_url').default(''),
  logoUrl: text('logo_url').default(''),
  bannerUrl: text('banner_url').default(''),
  amountInr: integer('amount_inr').notNull().default(0),
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'verified' | 'overdue' | 'cancelled'
  status: text('status').notNull().default('active'), // 'active' | 'negotiating' | 'expired' | 'archived'
  startDate: text('start_date').default(''),
  endDate: text('end_date').default(''),
  notes: text('notes').default(''),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sponsorshipAgreements = pgTable('sponsorship_agreements', {
  id: serial('id').primaryKey(),
  sponsorId: integer('sponsor_id').notNull(),
  title: text('title').notNull(),
  referenceCode: text('reference_code').default(''),
  agreementUrl: text('agreement_url').default(''),
  signedDate: text('signed_date').default(''),
  validUntil: text('valid_until').default(''),
  status: text('status').notNull().default('draft'), // 'draft' | 'signed' | 'expired'
  deliverables: text('deliverables').default(''),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const partnerCompanies = pgTable('partner_companies', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  industry: text('industry').default(''),
  websiteUrl: text('website_url').default(''),
  logoUrl: text('logo_url').default(''),
  contactName: text('contact_name').default(''),
  contactEmail: text('contact_email').default(''),
  partnershipTier: text('partnership_tier').notNull().default('Standard'), // 'Enterprise' | 'Hiring Partner' | 'Standard'
  partnershipStatus: text('partnership_status').notNull().default('pending'), // 'pending' | 'active' | 'paused' | 'ended'
  partnershipFeeInr: integer('partnership_fee_inr').notNull().default(0),
  verified: boolean('verified').notNull().default(false),
  description: text('description').default(''),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const partnerOpportunities = pgTable('partner_opportunities', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id').notNull(),
  title: text('title').notNull(),
  opportunityType: text('opportunity_type').notNull().default('internship'), // 'internship' | 'job'
  location: text('location').default('Remote'),
  compensation: text('compensation').default(''),
  applicationUrl: text('application_url').default(''),
  deadline: text('deadline').default(''),
  description: text('description').default(''),
  verified: boolean('verified').notNull().default(false),
  status: text('status').notNull().default('open'), // 'open' | 'closed' | 'draft'
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const opportunityApplications = pgTable('opportunity_applications', {
  id: serial('id').primaryKey(),
  opportunityId: integer('opportunity_id').notNull(),
  companyId: integer('company_id').notNull(),
  applicantUid: text('applicant_uid').notNull(),
  applicantName: text('applicant_name').notNull(),
  applicantEmail: text('applicant_email').notNull(),
  branch: text('branch').default(''),
  resumeUrl: text('resume_url').default(''),
  referralCode: text('referral_code').default(''),
  note: text('note').default(''),
  status: text('status').notNull().default('submitted'), // 'submitted' | 'shortlisted' | 'referred' | 'hired' | 'rejected'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const partnerColleges = pgTable('partner_colleges', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  city: text('city').default(''),
  state: text('state').default(''),
  chapterName: text('chapter_name').default(''),
  coordinatorName: text('coordinator_name').default(''),
  coordinatorEmail: text('coordinator_email').default(''),
  coordinatorPhone: text('coordinator_phone').default(''),
  partnershipStatus: text('partnership_status').notNull().default('pending'), // 'pending' | 'active' | 'mou_signed' | 'inactive'
  agreementRef: text('agreement_ref').default(''),
  agreementUrl: text('agreement_url').default(''),
  annualFeeInr: integer('annual_fee_inr').notNull().default(0),
  activeStudentsCount: integer('active_students_count').notNull().default(0),
  eventsHostedCount: integer('events_hosted_count').notNull().default(0),
  projectsSubmittedCount: integer('projects_submitted_count').notNull().default(0),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adCampaigns = pgTable('ad_campaigns', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  advertiserName: text('advertiser_name').notNull(),
  placement: text('placement').notNull().default('business_hub_top'), // 'homepage_partner_strip' | 'business_hub_top' | 'projects_banner' | 'events_banner'
  bannerUrl: text('banner_url').default(''),
  targetUrl: text('target_url').default(''),
  startDate: text('start_date').notNull().default(''),
  endDate: text('end_date').notNull().default(''),
  budgetInr: integer('budget_inr').notNull().default(0),
  status: text('status').notNull().default('scheduled'), // 'scheduled' | 'active' | 'paused' | 'ended'
  impressions: integer('impressions').notNull().default(0),
  clicks: integer('clicks').notNull().default(0),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const businessTransactions = pgTable('business_transactions', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(), // 'sponsorship' | 'job_partnership' | 'college_partnership' | 'advertising'
  entityId: integer('entity_id').notNull().default(0),
  entityName: text('entity_name').notNull(),
  description: text('description').default(''),
  amountInr: integer('amount_inr').notNull().default(0),
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'verified' | 'rejected'
  paymentReference: text('payment_reference').default(''),
  paidDate: text('paid_date').default(''),
  recordedByUid: text('recorded_by_uid').notNull(),
  verifiedByUid: text('verified_by_uid').default(''),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ---- Six-Module Student Innovation Platform (Indexed for 100,000+ Students) ----

export const studentProjects = pgTable(
  'student_projects',
  {
    id: serial('id').primaryKey(),
    projectCode: text('project_code').notNull().unique(),
    ownerUid: text('owner_uid').notNull(),
    ownerName: text('owner_name').notNull().default('Student Innovator'),
    collegeId: integer('college_id'),
    collegeName: text('college_name').default(''),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    problemStatement: text('problem_statement').default(''),
    solutionOverview: text('solution_overview').default(''),
    category: text('category').notNull().default('AI & ML'),
    techStackJson: text('tech_stack_json').default('[]'),
    repositoryUrl: text('repository_url').default(''),
    demoUrl: text('demo_url').default(''),
    mediaUrlsJson: text('media_urls_json').default('[]'),
    status: text('status').notNull().default('draft'), // 'draft' | 'submitted' | 'under_review' | 'approved' | 'featured' | 'revision_requested' | 'rejected'
    mentorUid: text('mentor_uid').default(''),
    mentorName: text('mentor_name').default(''),
    mentorFeedback: text('mentor_feedback').default(''),
    reviewScore: integer('review_score').notNull().default(0),
    likesCount: integer('likes_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    ownerUidIdx: index('student_projects_owner_uid_idx').on(table.ownerUid),
    collegeIdIdx: index('student_projects_college_id_idx').on(table.collegeId),
    statusIdx: index('student_projects_status_idx').on(table.status),
    categoryIdx: index('student_projects_category_idx').on(table.category),
    createdAtIdx: index('student_projects_created_at_idx').on(table.createdAt),
  })
);

export const projectMentorReviews = pgTable(
  'project_mentor_reviews',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id').notNull(),
    mentorUid: text('mentor_uid').notNull(),
    mentorName: text('mentor_name').notNull(),
    innovationScore: integer('innovation_score').notNull().default(0), // 0-10
    feasibilityScore: integer('feasibility_score').notNull().default(0), // 0-10
    designScore: integer('design_score').notNull().default(0), // 0-10
    totalScore: integer('total_score').notNull().default(0), // 0-30
    feedback: text('feedback').notNull().default(''),
    recommendation: text('recommendation').notNull().default('under_review'), // 'approved' | 'featured' | 'revision_requested' | 'rejected'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    projectIdIdx: index('project_mentor_reviews_project_id_idx').on(table.projectId),
    mentorUidIdx: index('project_mentor_reviews_mentor_uid_idx').on(table.mentorUid),
  })
);

export const studentTeams = pgTable(
  'student_teams',
  {
    id: serial('id').primaryKey(),
    teamCode: text('team_code').notNull().unique(),
    name: text('name').notNull(),
    projectId: integer('project_id'),
    collegeId: integer('college_id'),
    collegeName: text('college_name').default(''),
    creatorUid: text('creator_uid').notNull(),
    creatorName: text('creator_name').notNull().default('Team Lead'),
    description: text('description').notNull().default(''),
    domain: text('domain').notNull().default('AI & ML'),
    maxMembers: integer('max_members').notNull().default(5),
    lookingForSkillsJson: text('looking_for_skills_json').default('[]'),
    status: text('status').notNull().default('open'), // 'open' | 'full' | 'archived'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    creatorUidIdx: index('student_teams_creator_uid_idx').on(table.creatorUid),
    collegeIdIdx: index('student_teams_college_id_idx').on(table.collegeId),
    statusIdx: index('student_teams_status_idx').on(table.status),
    domainIdx: index('student_teams_domain_idx').on(table.domain),
  })
);

export const teamMembers = pgTable(
  'team_members',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id').notNull(),
    userUid: text('user_uid').notNull(),
    userName: text('user_name').notNull().default('Member'),
    userBranch: text('user_branch').default(''),
    roleInTeam: text('role_in_team').notNull().default('Contributor'),
    status: text('status').notNull().default('requested'), // 'requested' | 'invited' | 'accepted' | 'rejected' | 'left'
    message: text('message').default(''),
    joinedAt: timestamp('joined_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    teamUserUnique: uniqueIndex('team_members_team_user_uidx').on(table.teamId, table.userUid),
    userUidIdx: index('team_members_user_uid_idx').on(table.userUid),
    statusIdx: index('team_members_status_idx').on(table.status),
  })
);

export const teamMessages = pgTable(
  'team_messages',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id').notNull(),
    authorUid: text('author_uid').notNull(),
    authorName: text('author_name').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    teamCreatedIdx: index('team_messages_team_created_idx').on(table.teamId, table.createdAt),
  })
);

export const digitalBadges = pgTable(
  'digital_badges',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    category: text('category').notNull().default('Innovation'),
    iconKey: text('icon_key').notNull().default('award'),
    colorHex: text('color_hex').notNull().default('#FF9933'),
    xpBonus: integer('xp_bonus').notNull().default(100),
    criteriaText: text('criteria_text').default(''),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    categoryIdx: index('digital_badges_category_idx').on(table.category),
  })
);

export const userBadges = pgTable(
  'user_badges',
  {
    id: serial('id').primaryKey(),
    badgeId: integer('badge_id').notNull(),
    userUid: text('user_uid').notNull(),
    awardedByUid: text('awarded_by_uid').notNull(),
    awardedByName: text('awarded_by_name').default('NAVARAS Admin'),
    reason: text('reason').default(''),
    evidenceUrl: text('evidence_url').default(''),
    awardedAt: timestamp('awarded_at').defaultNow().notNull(),
  },
  (table) => ({
    userBadgeUnique: uniqueIndex('user_badges_user_badge_uidx').on(table.userUid, table.badgeId),
    userUidIdx: index('user_badges_user_uid_idx').on(table.userUid),
  })
);

export const verifiedCertificates = pgTable(
  'verified_certificates',
  {
    id: serial('id').primaryKey(),
    certCode: text('cert_code').notNull().unique(),
    userUid: text('user_uid').notNull(),
    recipientName: text('recipient_name').notNull(),
    collegeId: integer('college_id'),
    collegeName: text('college_name').default(''),
    title: text('title').notNull(),
    category: text('category').notNull().default('Innovation'),
    rankTitle: text('rank_title').default('Verified Achiever'),
    issuedByUid: text('issued_by_uid').notNull(),
    issuedByName: text('issued_by_name').notNull().default('NAVARAS Board'),
    periodLabel: text('period_label').default('2025–26'),
    scorePoints: integer('score_points').notNull().default(0),
    status: text('status').notNull().default('issued'), // 'issued' | 'revoked'
    verificationHash: text('verification_hash').notNull(),
    issuedAt: timestamp('issued_at').defaultNow().notNull(),
    revokedAt: timestamp('revoked_at'),
  },
  (table) => ({
    userUidIdx: index('verified_certificates_user_uid_idx').on(table.userUid),
    collegeIdIdx: index('verified_certificates_college_id_idx').on(table.collegeId),
    statusIdx: index('verified_certificates_status_idx').on(table.status),
  })
);

// ---- Unified NAVARAS Ecosystem: Learning, Career, Ventures, Networking, Competitions & Monetization ----

export const learningCourses = pgTable(
  'learning_courses',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Technology'),
    level: text('level').notNull().default('Beginner'), // 'Beginner' | 'Intermediate' | 'Advanced'
    format: text('format').notNull().default('course'), // 'course' | 'notes' | 'video' | 'resource'
    instructorUid: text('instructor_uid').notNull().default('system'),
    instructorName: text('instructor_name').notNull().default('NAVARAS Faculty'),
    description: text('description').notNull().default(''),
    modulesJson: text('modules_json').default('[]'),
    resourceUrl: text('resource_url').default(''),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    priceInr: integer('price_inr').notNull().default(0),
    isPremium: boolean('is_premium').notNull().default(false),
    status: text('status').notNull().default('published'), // 'draft' | 'published' | 'archived'
    enrollmentsCount: integer('enrollments_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    categoryIdx: index('learning_courses_category_idx').on(table.category),
    formatIdx: index('learning_courses_format_idx').on(table.format),
    statusIdx: index('learning_courses_status_idx').on(table.status),
  })
);

export const courseEnrollments = pgTable(
  'course_enrollments',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    courseId: integer('course_id').notNull(),
    progressPct: integer('progress_pct').notNull().default(0),
    completed: boolean('completed').notNull().default(false),
    enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
  },
  (table) => ({
    userCourseUnique: uniqueIndex('course_enrollments_user_course_uidx').on(table.userUid, table.courseId),
    userUidIdx: index('course_enrollments_user_uid_idx').on(table.userUid),
  })
);

export const careerResumes = pgTable('career_resumes', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull().unique(),
  fullName: text('full_name').notNull().default(''),
  headline: text('headline').default(''),
  summary: text('summary').default(''),
  email: text('email').default(''),
  phone: text('phone').default(''),
  location: text('location').default(''),
  skillsJson: text('skills_json').default('[]'),
  educationJson: text('education_json').default('[]'),
  experienceJson: text('experience_json').default('[]'),
  projectsJson: text('projects_json').default('[]'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const careerFreelanceGigs = pgTable(
  'career_freelance_gigs',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    companyOrClient: text('company_or_client').notNull().default('Independent'),
    gigType: text('gig_type').notNull().default('freelance'), // 'freelance' | 'interview_guide' | 'guidance'
    budgetLabel: text('budget_label').default(''),
    skillsJson: text('skills_json').default('[]'),
    description: text('description').notNull().default(''),
    applyUrl: text('apply_url').default(''),
    postedByUid: text('posted_by_uid').notNull().default('system'),
    status: text('status').notNull().default('open'), // 'open' | 'closed' | 'archived'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    gigTypeIdx: index('career_freelance_gigs_type_idx').on(table.gigType),
    statusIdx: index('career_freelance_gigs_status_idx').on(table.status),
  })
);

export const businessVentures = pgTable(
  'business_ventures',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    ventureType: text('venture_type').notNull().default('business_idea'), // 'business_idea' | 'startup' | 'cofounder' | 'earning'
    stage: text('stage').default('Idea'),
    industry: text('industry').default('Technology'),
    seekingRolesJson: text('seeking_roles_json').default('[]'),
    summary: text('summary').notNull().default(''),
    investmentLabel: text('investment_label').default(''),
    contactUrl: text('contact_url').default(''),
    ownerUid: text('owner_uid').notNull().default('system'),
    ownerName: text('owner_name').notNull().default('NAVARAS Member'),
    upvotes: integer('upvotes').notNull().default(0),
    status: text('status').notNull().default('published'), // 'published' | 'flagged' | 'archived'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    ventureTypeIdx: index('business_ventures_type_idx').on(table.ventureType),
    industryIdx: index('business_ventures_industry_idx').on(table.industry),
    statusIdx: index('business_ventures_status_idx').on(table.status),
  })
);

export const userFollows = pgTable(
  'user_follows',
  {
    id: serial('id').primaryKey(),
    followerUid: text('follower_uid').notNull(),
    followingUid: text('following_uid').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    followUnique: uniqueIndex('user_follows_pair_uidx').on(table.followerUid, table.followingUid),
    followingIdx: index('user_follows_following_idx').on(table.followingUid),
  })
);

export const communityGroups = pgTable(
  'community_groups',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    category: text('category').notNull().default('Innovation'),
    description: text('description').notNull().default(''),
    creatorUid: text('creator_uid').notNull().default('system'),
    creatorName: text('creator_name').notNull().default('NAVARAS'),
    membersCount: integer('members_count').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    categoryIdx: index('community_groups_category_idx').on(table.category),
  })
);

export const groupMembers = pgTable(
  'group_members',
  {
    id: serial('id').primaryKey(),
    groupId: integer('group_id').notNull(),
    userUid: text('user_uid').notNull(),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => ({
    groupUserUnique: uniqueIndex('group_members_group_user_uidx').on(table.groupId, table.userUid),
  })
);

export const directMessages = pgTable(
  'direct_messages',
  {
    id: serial('id').primaryKey(),
    senderUid: text('sender_uid').notNull(),
    senderName: text('sender_name').notNull().default('Member'),
    recipientUid: text('recipient_uid').notNull(),
    body: text('body').notNull(),
    readAt: timestamp('read_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    senderIdx: index('direct_messages_sender_idx').on(table.senderUid, table.createdAt),
    recipientIdx: index('direct_messages_recipient_idx').on(table.recipientUid, table.createdAt),
  })
);

export const innovationCompetitions = pgTable(
  'innovation_competitions',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    organizer: text('organizer').notNull().default('NAVARAS'),
    category: text('category').notNull().default('Innovation Challenge'),
    prizeLabel: text('prize_label').default(''),
    deadlineDate: text('deadline_date').default(''),
    description: text('description').notNull().default(''),
    rulesText: text('rules_text').default(''),
    isSponsored: boolean('is_sponsored').notNull().default(false),
    status: text('status').notNull().default('open'), // 'open' | 'judging' | 'completed' | 'archived'
    entriesCount: integer('entries_count').notNull().default(0),
    createdByUid: text('created_by_uid').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('innovation_competitions_status_idx').on(table.status),
  })
);

export const competitionEntries = pgTable(
  'competition_entries',
  {
    id: serial('id').primaryKey(),
    competitionId: integer('competition_id').notNull(),
    userUid: text('user_uid').notNull(),
    userName: text('user_name').notNull().default('Participant'),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    submissionUrl: text('submission_url').default(''),
    status: text('status').notNull().default('submitted'), // 'submitted' | 'shortlisted' | 'winner'
    submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  },
  (table) => ({
    compUserUnique: uniqueIndex('competition_entries_comp_user_uidx').on(table.competitionId, table.userUid),
  })
);

export const projectAttachments = pgTable(
  'project_attachments',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id').notNull(),
    ownerUid: text('owner_uid').notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull().default('application/octet-stream'),
    sizeBytes: integer('size_bytes').notNull().default(0),
    dataUrlOrHref: text('data_url_or_href').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    projectIdIdx: index('project_attachments_project_id_idx').on(table.projectId),
  })
);

export const monetizationPlans = pgTable(
  'monetization_plans',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    category: text('category').notNull().default('membership'), // 'membership' | 'course' | 'listing' | 'promotion' | 'recruitment' | 'competition' | 'institution'
    priceInr: integer('price_inr').notNull().default(0),
    billingCycle: text('billing_cycle').notNull().default('monthly'), // 'one_time' | 'monthly' | 'annual'
    description: text('description').default(''),
    featuresJson: text('features_json').default('[]'),
    paymentEnabled: boolean('payment_enabled').notNull().default(false),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    categoryIdx: index('monetization_plans_category_idx').on(table.category),
  })
);

export const contentReports = pgTable(
  'content_reports',
  {
    id: serial('id').primaryKey(),
    reporterUid: text('reporter_uid').notNull(),
    reporterName: text('reporter_name').default('Member'),
    entityType: text('entity_type').notNull(), // 'project' | 'venture' | 'course' | 'user' | 'group'
    entityId: text('entity_id').notNull(),
    reason: text('reason').notNull(),
    status: text('status').notNull().default('open'), // 'open' | 'resolved' | 'dismissed'
    resolutionNote: text('resolution_note').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('content_reports_status_idx').on(table.status),
  })
);

// ---- NAVARAS Daily Tasks, Challenges, XP Ledger, Streaks & Notifications ----

export const academicBranches = pgTable(
  'academic_branches',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    shortName: text('short_name').notNull().default(''),
    description: text('description').notNull().default(''),
    colorHex: text('color_hex').notNull().default('#06B6D4'),
    aliasesJson: text('aliases_json').notNull().default('[]'),
    isActive: boolean('is_active').notNull().default(true),
    isSystemDefault: boolean('is_system_default').notNull().default(false),
    createdByUid: text('created_by_uid').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    activeIdx: index('academic_branches_active_idx').on(table.isActive),
  })
);

export const taskStudentGroups = pgTable(
  'task_student_groups',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    branchCode: text('branch_code').notNull().default(''),
    collegeId: integer('college_id'),
    memberUidsJson: text('member_uids_json').notNull().default('[]'),
    createdByUid: text('created_by_uid').notNull().default('system'),
    createdByName: text('created_by_name').notNull().default('Admin'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    collegeIdx: index('task_student_groups_college_idx').on(table.collegeId),
    branchIdx: index('task_student_groups_branch_idx').on(table.branchCode),
  })
);

export const dailyTasks = pgTable(
  'daily_tasks',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    instructions: text('instructions').notNull().default(''),
    category: text('category').notNull().default('Innovation Challenge'),
    difficulty: text('difficulty').notNull().default('Beginner'), // 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' | 'Weekly'
    xpReward: integer('xp_reward').notNull().default(10),
    starReward: integer('star_reward').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(1),
    taskType: text('task_type').notNull().default('daily'), // 'daily' | 'weekly' | 'special'
    scheduleMode: text('schedule_mode').notNull().default('daily'), // 'once' | 'daily' | 'weekly' | 'monthly' | 'emergency'
    weeklyDayKey: text('weekly_day_key').notNull().default(''), // 'monday'..'sunday' or ''
    targetScope: text('target_scope').notNull().default('all'), // 'all' | 'branch' | 'college' | 'year' | 'semester' | 'student' | 'group' | 'combined'
    targetBranchesJson: text('target_branches_json').notNull().default('[]'),
    targetCollegeIdsJson: text('target_college_ids_json').notNull().default('[]'),
    targetYearsJson: text('target_years_json').notNull().default('[]'),
    targetSemestersJson: text('target_semesters_json').notNull().default('[]'),
    targetStudentUidsJson: text('target_student_uids_json').notNull().default('[]'),
    targetGroupIdsJson: text('target_group_ids_json').notNull().default('[]'),
    targetSkillsJson: text('target_skills_json').notNull().default('[]'),
    submissionTypesJson: text('submission_types_json').notNull().default('["text","link","github","image","pdf","doc","zip","video"]'),
    allowedFileTypesJson: text('allowed_file_types_json').notNull().default('["pdf","image","doc","zip"]'),
    maxFileSizeKb: integer('max_file_size_kb').notNull().default(2048),
    attachmentsJson: text('attachments_json').notNull().default('[]'),
    startDate: text('start_date').notNull().default(''),
    startTimeIst: text('start_time_ist').notNull().default('00:00'),
    deadlineDate: text('deadline_date').notNull().default(''),
    deadlineTimeIst: text('deadline_time_ist').notNull().default('23:59'),
    startAt: timestamp('start_at'),
    deadlineAt: timestamp('deadline_at'),
    allowLateSubmission: boolean('allow_late_submission').notNull().default(false),
    lateGraceMinutes: integer('late_grace_minutes').notNull().default(0),
    lifecycleStatus: text('lifecycle_status').notNull().default('published'), // 'draft' | 'scheduled' | 'published' | 'paused' | 'expired'
    isActive: boolean('is_active').notNull().default(true),
    isFeatured: boolean('is_featured').notNull().default(false),
    submissionsCount: integer('submissions_count').notNull().default(0),
    approvalsCount: integer('approvals_count').notNull().default(0),
    lastNotifiedWindow: text('last_notified_window').notNull().default(''),
    publishedAt: timestamp('published_at'),
    createdByUid: text('created_by_uid').notNull().default('system'),
    createdByName: text('created_by_name').notNull().default('NAVARAS'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    categoryIdx: index('daily_tasks_category_idx').on(table.category),
    difficultyIdx: index('daily_tasks_difficulty_idx').on(table.difficulty),
    taskTypeIdx: index('daily_tasks_type_idx').on(table.taskType),
    activeIdx: index('daily_tasks_active_idx').on(table.isActive),
    deadlineIdx: index('daily_tasks_deadline_idx').on(table.deadlineDate),
    lifecycleIdx: index('daily_tasks_lifecycle_idx').on(table.lifecycleStatus),
    scheduleIdx: index('daily_tasks_schedule_idx').on(table.scheduleMode),
  })
);

export const dailyTaskSubmissions = pgTable(
  'daily_task_submissions',
  {
    id: serial('id').primaryKey(),
    submissionCode: text('submission_code').notNull().default(''),
    taskId: integer('task_id').notNull(),
    userUid: text('user_uid').notNull(),
    userName: text('user_name').notNull().default('Student'),
    userBranch: text('user_branch').notNull().default(''),
    userYear: text('user_year').notNull().default(''),
    userSemester: text('user_semester').notNull().default(''),
    userCollegeId: integer('user_college_id'),
    userCollegeName: text('user_college_name').notNull().default(''),
    userPhotoUrl: text('user_photo_url').notNull().default(''),
    status: text('status').notNull().default('pending'), // 'pending' | 'submitted' | 'approved' | 'rejected'
    submissionText: text('submission_text').notNull().default(''),
    projectLink: text('project_link').notNull().default(''),
    githubUrl: text('github_url').notNull().default(''),
    videoUrl: text('video_url').notNull().default(''),
    attachmentName: text('attachment_name').notNull().default(''),
    attachmentMimeType: text('attachment_mime_type').notNull().default(''),
    attachmentSizeBytes: integer('attachment_size_bytes').notNull().default(0),
    attachmentStoragePath: text('attachment_storage_path').notNull().default(''),
    attachmentDataUrl: text('attachment_data_url').notNull().default(''),
    isLate: boolean('is_late').notNull().default(false),
    lateByMinutes: integer('late_by_minutes').notNull().default(0),
    marksAwarded: integer('marks_awarded'),
    maxMarks: integer('max_marks').notNull().default(100),
    starsAwarded: integer('stars_awarded').notNull().default(0),
    attemptCount: integer('attempt_count').notNull().default(0),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    submittedAt: timestamp('submitted_at'),
    reviewedByUid: text('reviewed_by_uid').notNull().default(''),
    reviewedByName: text('reviewed_by_name').notNull().default(''),
    reviewFeedback: text('review_feedback').notNull().default(''),
    reviewedAt: timestamp('reviewed_at'),
    xpAwarded: integer('xp_awarded').notNull().default(0),
    xpAwardedAt: timestamp('xp_awarded_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    taskUserUnique: uniqueIndex('daily_task_submissions_task_user_uidx').on(table.taskId, table.userUid),
    taskIdx: index('daily_task_submissions_task_idx').on(table.taskId),
    userIdx: index('daily_task_submissions_user_idx').on(table.userUid),
    statusIdx: index('daily_task_submissions_status_idx').on(table.status),
    collegeIdx: index('daily_task_submissions_college_idx').on(table.userCollegeId),
    branchIdx: index('daily_task_submissions_branch_idx').on(table.userBranch),
    lateIdx: index('daily_task_submissions_late_idx').on(table.isLate),
  })
);

export const studentSubmissionHistory = pgTable(
  'student_submission_history',
  {
    id: serial('id').primaryKey(),
    submissionId: integer('submission_id').notNull(),
    submissionCode: text('submission_code').notNull().default(''),
    taskId: integer('task_id').notNull(),
    userUid: text('user_uid').notNull(),
    attemptNumber: integer('attempt_number').notNull().default(1),
    submissionText: text('submission_text').notNull().default(''),
    projectLink: text('project_link').notNull().default(''),
    githubUrl: text('github_url').notNull().default(''),
    videoUrl: text('video_url').notNull().default(''),
    attachmentName: text('attachment_name').notNull().default(''),
    attachmentSizeBytes: integer('attachment_size_bytes').notNull().default(0),
    isLate: boolean('is_late').notNull().default(false),
    lateByMinutes: integer('late_by_minutes').notNull().default(0),
    status: text('status').notNull().default('submitted'),
    submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  },
  (table) => ({
    submissionIdx: index('student_submission_history_sub_idx').on(table.submissionId),
    taskUserIdx: index('student_submission_history_task_user_idx').on(table.taskId, table.userUid),
  })
);

export const studentStarLedger = pgTable(
  'student_star_ledger',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    sourceType: text('source_type').notNull(), // 'task_approval' | 'admin_adjustment'
    sourceId: text('source_id').notNull(),
    stars: integer('stars').notNull(),
    reason: text('reason').notNull().default(''),
    awardedByUid: text('awarded_by_uid').notNull().default('system'),
    awardedByName: text('awarded_by_name').notNull().default('NAVARAS Server'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    uniqueStarReward: uniqueIndex('student_star_ledger_unique_reward_uidx').on(table.userUid, table.sourceType, table.sourceId),
    userIdx: index('student_star_ledger_user_idx').on(table.userUid, table.createdAt),
  })
);

export const studentXpLedger = pgTable(
  'student_xp_ledger',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    sourceType: text('source_type').notNull(), // 'task_approval' | 'streak_bonus' | 'badge_bonus' | 'admin_adjustment'
    sourceId: text('source_id').notNull(),
    amount: integer('amount').notNull(),
    reason: text('reason').notNull().default(''),
    category: text('category').notNull().default('General'),
    collegeId: integer('college_id'),
    collegeName: text('college_name').notNull().default(''),
    branch: text('branch').notNull().default(''),
    awardedByUid: text('awarded_by_uid').notNull().default('system'),
    awardedByName: text('awarded_by_name').notNull().default('NAVARAS Server'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    uniqueReward: uniqueIndex('student_xp_ledger_unique_reward_uidx').on(table.userUid, table.sourceType, table.sourceId),
    userIdx: index('student_xp_ledger_user_idx').on(table.userUid, table.createdAt),
    createdIdx: index('student_xp_ledger_created_idx').on(table.createdAt),
    collegeIdx: index('student_xp_ledger_college_idx').on(table.collegeId, table.createdAt),
  })
);

export const studentStreaks = pgTable('student_streaks', {
  userUid: text('user_uid').primaryKey(),
  currentStreak: integer('current_streak').notNull().default(0),
  longestStreak: integer('longest_streak').notNull().default(0),
  lastActiveDate: text('last_active_date').notNull().default(''),
  graceCredits: integer('grace_credits').notNull().default(1),
  graceUsedDatesJson: text('grace_used_dates_json').notNull().default('[]'),
  activeDatesJson: text('active_dates_json').notNull().default('[]'),
  totalCompletedTasks: integer('total_completed_tasks').notNull().default(0),
  totalSubmissions: integer('total_submissions').notNull().default(0),
  totalApproved: integer('total_approved').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const missionNotifications = pgTable(
  'mission_notifications',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    notifType: text('notif_type').notNull().default('daily_mission'),
    title: text('title').notNull(),
    message: text('message').notNull(),
    actionRoute: text('action_route').notNull().default('/missions'),
    dedupeKey: text('dedupe_key').notNull().default(''),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('mission_notifications_user_idx').on(table.userUid, table.createdAt),
    readIdx: index('mission_notifications_read_idx').on(table.userUid, table.isRead),
  })
);

export const notificationPreferences = pgTable('notification_preferences', {
  userUid: text('user_uid').primaryKey(),
  dailyMissionAlerts: boolean('daily_mission_alerts').notNull().default(true),
  pendingTaskReminders: boolean('pending_task_reminders').notNull().default(true),
  deadlineApproachAlerts: boolean('deadline_approach_alerts').notNull().default(true),
  taskExpiryAlerts: boolean('task_expiry_alerts').notNull().default(true),
  submissionApprovalAlerts: boolean('submission_approval_alerts').notNull().default(true),
  streakReminders: boolean('streak_reminders').notNull().default(true),
  competitionAnnouncements: boolean('competition_announcements').notNull().default(true),
  weeklyResults: boolean('weekly_results').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ---- Mentor Hub & Skill Hub Extensions ----

export const mentors = pgTable(
  'mentors',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull().unique(),
    displayName: text('display_name').notNull(),
    headline: text('headline').notNull().default(''),
    bio: text('bio').notNull().default(''),
    companyOrCollege: text('company_or_college').notNull().default(''),
    roleTitle: text('role_title').notNull().default(''),
    expertiseJson: text('expertise_json').notNull().default('[]'),
    sessionTypesJson: text('session_types_json').notNull().default('["career_guidance","project_feedback"]'),
    yearsExperience: integer('years_experience').notNull().default(1),
    availabilityLabel: text('availability_label').notNull().default('Flexible weekly slots'),
    linkedinUrl: text('linkedin_url').notNull().default(''),
    portfolioUrl: text('portfolio_url').notNull().default(''),
    status: text('status').notNull().default('pending'), // pending | approved | rejected
    verified: boolean('verified').notNull().default(false),
    ratingSum: integer('rating_sum').notNull().default(0),
    ratingCount: integer('rating_count').notNull().default(0),
    sessionsCompleted: integer('sessions_completed').notNull().default(0),
    adminNote: text('admin_note').notNull().default(''),
    reviewedByUid: text('reviewed_by_uid').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('mentors_status_idx').on(table.status, table.verified),
  })
);

export const mentorshipRequests = pgTable(
  'mentorship_requests',
  {
    id: serial('id').primaryKey(),
    mentorId: integer('mentor_id').notNull(),
    studentUid: text('student_uid').notNull(),
    studentName: text('student_name').notNull(),
    studentBranch: text('student_branch').notNull().default(''),
    topic: text('topic').notNull(),
    requestType: text('request_type').notNull().default('career_guidance'), // career_guidance | project_feedback | skill_guidance | doubt_solving
    message: text('message').notNull(),
    consentToShareProfile: boolean('consent_to_share_profile').notNull().default(false),
    status: text('status').notNull().default('pending'), // pending | accepted | completed | declined
    mentorReply: text('mentor_reply').notNull().default(''),
    studentRating: integer('student_rating'), // 1..5 nullable
    studentFeedback: text('student_feedback').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    mentorIdx: index('mentorship_requests_mentor_idx').on(table.mentorId, table.status),
    studentIdx: index('mentorship_requests_student_idx').on(table.studentUid, table.createdAt),
  })
);

export const savedLearningResources = pgTable(
  'saved_learning_resources',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    courseId: integer('course_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userCourseUq: uniqueIndex('saved_learning_resources_user_course_uq').on(table.userUid, table.courseId),
    userIdx: index('saved_learning_resources_user_idx').on(table.userUid),
  })
);

export const studentRoadmapProgress = pgTable(
  'student_roadmap_progress',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    roadmapKey: text('roadmap_key').notNull(),
    completedStepsJson: text('completed_steps_json').notNull().default('[]'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    userRoadmapUq: uniqueIndex('student_roadmap_progress_user_roadmap_uq').on(table.userUid, table.roadmapKey),
  })
);

// ---- NAVARAS Talent Hiring, Internal Team & Student Payment System (15 Tables) ----

export const internalDepartments = pgTable(
  'internal_departments',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    headUid: text('head_uid').notNull().default(''),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    activeIdx: index('internal_departments_active_idx').on(table.isActive),
  })
);

export const internalRoles = pgTable(
  'internal_roles',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    title: text('title').notNull(),
    departmentId: integer('department_id'),
    description: text('description').notNull().default(''),
    isDefault: boolean('is_default').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    deptIdx: index('internal_roles_dept_idx').on(table.departmentId),
  })
);

export const hiringOpportunities = pgTable(
  'hiring_opportunities',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    departmentId: integer('department_id'),
    roleId: integer('role_id'),
    skillsJson: text('skills_json').notNull().default('[]'),
    responsibilities: text('responsibilities').notNull().default(''),
    positionsTotal: integer('positions_total').notNull().default(1),
    positionsFilled: integer('positions_filled').notNull().default(0),
    workingHours: text('working_hours').notNull().default(''),
    durationLabel: text('duration_label').notNull().default(''),
    engagementType: text('engagement_type').notNull().default('internship'), // 'employment' | 'internship' | 'freelance' | 'project_contract'
    paymentAmountInr: integer('payment_amount_inr').notNull().default(0),
    paymentType: text('payment_type').notNull().default('fixed'), // 'fixed' | 'hourly' | 'milestone' | 'monthly'
    paymentTerms: text('payment_terms').notNull().default(''),
    eligibility: text('eligibility').notNull().default(''),
    minAge: integer('min_age').notNull().default(18),
    deadline: text('deadline').notNull().default(''),
    status: text('status').notNull().default('draft'), // 'draft' | 'published' | 'closed'
    createdByUid: text('created_by_uid').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('hiring_opportunities_status_idx').on(table.status),
    deptIdx: index('hiring_opportunities_dept_idx').on(table.departmentId),
  })
);

export const hiringApplications = pgTable(
  'hiring_applications',
  {
    id: serial('id').primaryKey(),
    opportunityId: integer('opportunity_id').notNull(),
    studentUid: text('student_uid').notNull(),
    studentName: text('student_name').notNull(),
    studentEmail: text('student_email').notNull().default(''),
    studentBranch: text('student_branch').notNull().default(''),
    resumeUrl: text('resume_url').notNull().default(''),
    portfolioUrl: text('portfolio_url').notNull().default(''),
    skillsSummary: text('skills_summary').notNull().default(''),
    coverNote: text('cover_note').notNull().default(''),
    ageConfirmed: boolean('age_confirmed').notNull().default(false),
    consentGiven: boolean('consent_given').notNull().default(false),
    status: text('status').notNull().default('applied'), // 'applied' | 'under_review' | 'shortlisted' | 'interview' | 'selected' | 'rejected' | 'offer_accepted' | 'offer_declined'
    reviewerUid: text('reviewer_uid').notNull().default(''),
    reviewerNote: text('reviewer_note').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    oppStudentUq: uniqueIndex('hiring_applications_opp_student_uq').on(table.opportunityId, table.studentUid),
    statusIdx: index('hiring_applications_status_idx').on(table.status),
    studentIdx: index('hiring_applications_student_idx').on(table.studentUid),
  })
);

export const interviews = pgTable(
  'interviews',
  {
    id: serial('id').primaryKey(),
    applicationId: integer('application_id').notNull(),
    scheduledAt: text('scheduled_at').notNull(),
    mode: text('mode').notNull().default('online'), // 'online' | 'in_person' | 'phone'
    meetingLink: text('meeting_link').notNull().default(''),
    interviewerUid: text('interviewer_uid').notNull().default(''),
    interviewerName: text('interviewer_name').notNull().default(''),
    notes: text('notes').notNull().default(''),
    outcome: text('outcome').notNull().default('scheduled'), // 'scheduled' | 'completed' | 'passed' | 'hold' | 'rejected' | 'no_show'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    appIdx: index('interviews_application_idx').on(table.applicationId),
  })
);

export const hiringOffers = pgTable(
  'hiring_offers',
  {
    id: serial('id').primaryKey(),
    applicationId: integer('application_id').notNull(),
    opportunityId: integer('opportunity_id').notNull(),
    studentUid: text('student_uid').notNull(),
    departmentId: integer('department_id'),
    roleId: integer('role_id'),
    customRoleTitle: text('custom_role_title').notNull().default(''),
    reportingManagerUid: text('reporting_manager_uid').notNull().default(''),
    engagementType: text('engagement_type').notNull().default('internship'),
    compensationAmountInr: integer('compensation_amount_inr').notNull().default(0),
    compensationType: text('compensation_type').notNull().default('fixed'),
    workingHours: text('working_hours').notNull().default(''),
    durationLabel: text('duration_label').notNull().default(''),
    termsText: text('terms_text').notNull().default(''),
    status: text('status').notNull().default('sent'), // 'sent' | 'accepted' | 'declined' | 'withdrawn'
    issuedByUid: text('issued_by_uid').notNull().default('system'),
    respondedAt: timestamp('responded_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    appIdx: index('hiring_offers_application_idx').on(table.applicationId),
    studentIdx: index('hiring_offers_student_idx').on(table.studentUid),
    statusIdx: index('hiring_offers_status_idx').on(table.status),
  })
);

export const internalTeamMembers = pgTable(
  'internal_team_members',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull().unique(),
    displayName: text('display_name').notNull(),
    departmentId: integer('department_id'),
    roleId: integer('role_id'),
    customRoleTitle: text('custom_role_title').notNull().default(''),
    managerUid: text('manager_uid').notNull().default(''),
    offerId: integer('offer_id'),
    status: text('status').notNull().default('active'), // 'active' | 'inactive'
    publicWorkConsent: boolean('public_work_consent').notNull().default(false),
    bio: text('bio').notNull().default(''),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
    deactivatedAt: timestamp('deactivated_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('internal_team_members_status_idx').on(table.status),
    deptIdx: index('internal_team_members_dept_idx').on(table.departmentId),
  })
);

export const workAssignments = pgTable(
  'work_assignments',
  {
    id: serial('id').primaryKey(),
    teamMemberId: integer('team_member_id').notNull(),
    assigneeUid: text('assignee_uid').notNull(),
    departmentId: integer('department_id'),
    projectName: text('project_name').notNull().default('NAVARAS Operations'),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    deliverables: text('deliverables').notNull().default(''),
    deadline: text('deadline').notNull().default(''),
    paymentAmountInr: integer('payment_amount_inr').notNull().default(0),
    paymentType: text('payment_type').notNull().default('fixed'),
    priority: text('priority').notNull().default('normal'), // 'low' | 'normal' | 'high' | 'urgent'
    status: text('status').notNull().default('assigned'), // 'assigned' | 'in_progress' | 'submitted' | 'revision_requested' | 'approved' | 'rejected'
    createdByUid: text('created_by_uid').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    assigneeIdx: index('work_assignments_assignee_idx').on(table.assigneeUid, table.status),
    memberIdx: index('work_assignments_member_idx').on(table.teamMemberId),
  })
);

export const workSubmissions = pgTable(
  'work_submissions',
  {
    id: serial('id').primaryKey(),
    assignmentId: integer('assignment_id').notNull(),
    submittedByUid: text('submitted_by_uid').notNull(),
    summary: text('summary').notNull(),
    deliverableUrl: text('deliverable_url').notNull().default(''),
    attachmentsJson: text('attachments_json').notNull().default('[]'),
    submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  },
  (table) => ({
    assignmentIdx: index('work_submissions_assignment_idx').on(table.assignmentId, table.submittedAt),
  })
);

export const workReviews = pgTable(
  'work_reviews',
  {
    id: serial('id').primaryKey(),
    assignmentId: integer('assignment_id').notNull(),
    submissionId: integer('submission_id'),
    reviewerUid: text('reviewer_uid').notNull(),
    reviewerName: text('reviewer_name').notNull().default('Manager'),
    decision: text('decision').notNull(), // 'approved' | 'revision_requested' | 'rejected'
    feedback: text('feedback').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    assignmentIdx: index('work_reviews_assignment_idx').on(table.assignmentId, table.createdAt),
  })
);

export const compensationAgreements = pgTable(
  'compensation_agreements',
  {
    id: serial('id').primaryKey(),
    teamMemberId: integer('team_member_id').notNull(),
    userUid: text('user_uid').notNull(),
    offerId: integer('offer_id'),
    engagementType: text('engagement_type').notNull().default('internship'),
    paymentType: text('payment_type').notNull().default('fixed'), // 'fixed' | 'hourly' | 'milestone' | 'monthly'
    amountInr: integer('amount_inr').notNull().default(0),
    currency: text('currency').notNull().default('INR'),
    termsSummary: text('terms_summary').notNull().default(''),
    status: text('status').notNull().default('active'), // 'active' | 'completed' | 'terminated'
    approvedByUid: text('approved_by_uid').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('compensation_agreements_user_idx').on(table.userUid),
    memberIdx: index('compensation_agreements_member_idx').on(table.teamMemberId),
  })
);

export const paymentRecords = pgTable(
  'payment_records',
  {
    id: serial('id').primaryKey(),
    agreementId: integer('agreement_id'),
    assignmentId: integer('assignment_id'),
    teamMemberId: integer('team_member_id').notNull(),
    userUid: text('user_uid').notNull(),
    periodLabel: text('period_label').notNull().default(''),
    amountInr: integer('amount_inr').notNull().default(0),
    paymentType: text('payment_type').notNull().default('fixed'),
    status: text('status').notNull().default('pending_approval'), // 'not_due' | 'pending_approval' | 'approved' | 'processing' | 'paid' | 'failed' | 'cancelled'
    // Safe non-sensitive reference label only — never store bank passwords, UPI PINs, or card credentials
    paymentMethodLabel: text('payment_method_label').notNull().default(''),
    transactionId: text('transaction_id').notNull().default(''),
    paymentDate: text('payment_date').notNull().default(''),
    approvedByUid: text('approved_by_uid').notNull().default(''),
    approvedAt: timestamp('approved_at'),
    processedByUid: text('processed_by_uid').notNull().default(''),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('payment_records_user_idx').on(table.userUid, table.createdAt),
    statusIdx: index('payment_records_status_idx').on(table.status),
  })
);

export const paymentReceipts = pgTable(
  'payment_receipts',
  {
    id: serial('id').primaryKey(),
    paymentRecordId: integer('payment_record_id').notNull(),
    receiptCode: text('receipt_code').notNull().unique(),
    receiptUrl: text('receipt_url').notNull().default(''),
    issuedByUid: text('issued_by_uid').notNull().default('system'),
    notes: text('notes').notNull().default(''),
    issuedAt: timestamp('issued_at').defaultNow().notNull(),
  },
  (table) => ({
    paymentIdx: index('payment_receipts_payment_idx').on(table.paymentRecordId),
  })
);

export const adminPermissions = pgTable('admin_permissions', {
  userUid: text('user_uid').primaryKey(),
  canManageHiring: boolean('can_manage_hiring').notNull().default(false),
  canReviewApplications: boolean('can_review_applications').notNull().default(false),
  canManageTeam: boolean('can_manage_team').notNull().default(false),
  canAssignWork: boolean('can_assign_work').notNull().default(false),
  canManagePayroll: boolean('can_manage_payroll').notNull().default(false),
  canApprovePayments: boolean('can_approve_payments').notNull().default(false),
  grantedByUid: text('granted_by_uid').notNull().default('system'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const workforceAuditLogs = pgTable(
  'workforce_audit_logs',
  {
    id: serial('id').primaryKey(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    summary: text('summary').notNull(),
    actorUid: text('actor_uid').notNull(),
    actorName: text('actor_name').notNull().default(''),
    actorEmail: text('actor_email').notNull().default(''),
    previousValue: text('previous_value').notNull().default(''),
    nextValue: text('next_value').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    createdIdx: index('workforce_audit_logs_created_idx').on(table.createdAt),
    entityIdx: index('workforce_audit_logs_entity_idx').on(table.entityType, table.entityId),
  })
);

// ---- Earning Hub, Student Wallet Ledger & Configurable XP Rules / Levels ----

export const earningOpportunities = pgTable(
  'earning_opportunities',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    organizationName: text('organization_name').notNull().default('NAVARAS'),
    category: text('category').notNull().default('freelance'), // 'freelance' | 'paid_internship' | 'internal_work' | 'sponsored_competition' | 'company_project' | 'approved_task_reward' | 'project_marketplace'
    description: text('description').notNull().default(''),
    rewardAmountInr: integer('reward_amount_inr').notNull(), // Strictly > 0 for genuine paid listings
    rewardType: text('reward_type').notNull().default('fixed'), // 'fixed' | 'monthly' | 'milestone' | 'hourly' | 'prize_pool'
    eligibility: text('eligibility').notNull().default(''),
    responsibilities: text('responsibilities').notNull().default(''),
    deadline: text('deadline').notNull().default(''),
    termsConditions: text('terms_conditions').notNull().default(''),
    applicationProcess: text('application_process').notNull().default('Apply directly via NAVARAS Earning Hub with portfolio/profile details.'),
    paymentConditions: text('payment_conditions').notNull().default('Payable after verified deliverable approval and Finance confirmation.'),
    applyUrl: text('apply_url').notNull().default(''),
    skillsJson: text('skills_json').notNull().default('[]'),
    isVerifiedPaid: boolean('is_verified_paid').notNull().default(true),
    status: text('status').notNull().default('draft'), // 'draft' | 'published' | 'closed'
    createdByUid: text('created_by_uid').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    statusIdx: index('earning_opportunities_status_idx').on(table.status),
    categoryIdx: index('earning_opportunities_category_idx').on(table.category),
  })
);

export const earningApplications = pgTable(
  'earning_applications',
  {
    id: serial('id').primaryKey(),
    opportunityId: integer('opportunity_id').notNull(),
    studentUid: text('student_uid').notNull(),
    studentName: text('student_name').notNull(),
    studentEmail: text('student_email').notNull().default(''),
    proposalNote: text('proposal_note').notNull().default(''),
    portfolioUrl: text('portfolio_url').notNull().default(''),
    termsAccepted: boolean('terms_accepted').notNull().default(false),
    status: text('status').notNull().default('applied'), // 'applied' | 'under_review' | 'shortlisted' | 'selected' | 'rejected'
    reviewerNote: text('reviewer_note').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    oppStudentUq: uniqueIndex('earning_applications_opp_student_uq').on(table.opportunityId, table.studentUid),
    studentIdx: index('earning_applications_student_idx').on(table.studentUid),
  })
);

export const walletTransactions = pgTable(
  'wallet_transactions',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull(),
    direction: text('direction').notNull().default('credit'), // 'credit' | 'debit' | 'adjustment'
    amountInr: integer('amount_inr').notNull(),
    status: text('status').notNull().default('pending_approval'), // 'not_due' | 'pending_approval' | 'approved' | 'processing' | 'paid' | 'failed' | 'cancelled'
    sourceType: text('source_type').notNull().default('manual'), // 'payment_record' | 'earning_reward' | 'competition_prize' | 'admin_adjustment'
    sourceId: text('source_id').notNull().default(''),
    referenceCode: text('reference_code').notNull().default(''),
    description: text('description').notNull(),
    recordedByUid: text('recorded_by_uid').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('wallet_transactions_user_idx').on(table.userUid, table.createdAt),
    statusIdx: index('wallet_transactions_status_idx').on(table.status),
  })
);

export const xpRules = pgTable('xp_rules', {
  ruleKey: text('rule_key').primaryKey(), // 'daily_login' | 'complete_task' | 'finish_course' | 'upload_project' | 'complete_challenge' | 'competition_participation' | 'team_collaboration'
  label: text('label').notNull(),
  description: text('description').notNull().default(''),
  xpValue: integer('xp_value').notNull().default(10),
  dailyLimit: integer('daily_limit').notNull().default(1), // 0 = unlimited
  requiresApproval: boolean('requires_approval').notNull().default(false),
  isEnabled: boolean('is_enabled').notNull().default(true),
  updatedByUid: text('updated_by_uid').notNull().default('system'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const levelThresholds = pgTable('level_thresholds', {
  levelNumber: integer('level_number').primaryKey(),
  levelName: text('level_name').notNull(),
  minXp: integer('min_xp').notNull(),
  accentColor: text('accent_color').notNull().default('#06B6D4'),
  badgeIcon: text('badge_icon').notNull().default('Sparkles'),
  updatedByUid: text('updated_by_uid').notNull().default('system'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});


