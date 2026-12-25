export type NavarasRoleKey =
  | 'super_admin'
  | 'admin'
  | 'faculty_coordinator'
  | 'college_admin'
  | 'core_team'
  | 'technical_team'
  | 'mentor'
  | 'event_manager'
  | 'innovation_coordinator'
  | 'community_manager'
  | 'hr_admin'
  | 'project_manager'
  | 'finance_admin'
  | 'student_innovator'
  | 'general_student';

export type NavarasPermission =
  | 'full_access'
  | 'manage_admins'
  | 'manage_roles'
  | 'manage_users'
  | 'verify_students'
  | 'view_users'
  | 'manage_events'
  | 'review_projects'
  | 'review_ideas'
  | 'feature_ideas'
  | 'manage_stories'
  | 'manage_certificates'
  | 'manage_xp'
  | 'manage_community'
  | 'manage_opportunities'
  | 'manage_announcements'
  | 'manage_branches'
  | 'manage_meetings'
  | 'manage_appearance'
  | 'manage_settings'
  | 'view_analytics'
  | 'view_audit'
  | 'manage_sponsorships'
  | 'manage_job_partnerships'
  | 'manage_college_partnerships'
  | 'manage_advertising'
  | 'manage_finance'
  | 'manage_own_college'
  | 'view_college_students'
  | 'verify_college_projects'
  | 'mentor_projects'
  | 'manage_teams'
  | 'issue_badges'
  | 'view_platform_scale_analytics'
  | 'submit_ideas'
  | 'submit_projects'
  | 'register_events'
  | 'manage_daily_tasks'
  | 'review_task_submissions'
  | 'manage_hiring'
  | 'review_hiring_applications'
  | 'manage_internal_team'
  | 'assign_internal_work'
  | 'manage_workforce_payroll'
  | 'approve_workforce_payments';

export const ALL_PERMISSIONS: { key: NavarasPermission; label: string; group: string }[] = [
  { key: 'full_access', label: 'Full Platform Access', group: 'System' },
  { key: 'manage_admins', label: 'Manage Administrators', group: 'System' },
  { key: 'manage_roles', label: 'Assign & Edit Roles', group: 'System' },
  { key: 'manage_settings', label: 'Platform Settings', group: 'System' },
  { key: 'manage_appearance', label: 'Appearance & Branding', group: 'System' },
  { key: 'view_audit', label: 'View Audit Logs', group: 'System' },
  { key: 'view_users', label: 'View All Users', group: 'Users' },
  { key: 'manage_users', label: 'Suspend / Activate Users', group: 'Users' },
  { key: 'verify_students', label: 'Verify Student Accounts', group: 'Users' },
  { key: 'manage_events', label: 'Manage Events', group: 'Operations' },
  { key: 'manage_meetings', label: 'Meetings & Attendance', group: 'Operations' },
  { key: 'manage_branches', label: 'Manage Branches', group: 'Operations' },
  { key: 'review_projects', label: 'Review Projects', group: 'Innovation' },
  { key: 'review_ideas', label: 'Review Innovation Ideas', group: 'Innovation' },
  { key: 'feature_ideas', label: 'Feature Approved Ideas', group: 'Innovation' },
  { key: 'manage_certificates', label: 'Manage Certificates', group: 'Recognition' },
  { key: 'manage_xp', label: 'Award Verified XP', group: 'Recognition' },
  { key: 'manage_stories', label: 'Manage Student Voices', group: 'Community' },
  { key: 'manage_community', label: 'Moderate Community', group: 'Community' },
  { key: 'manage_opportunities', label: 'Manage Opportunities', group: 'Community' },
  { key: 'manage_announcements', label: 'Manage Announcements', group: 'Community' },
  { key: 'view_analytics', label: 'View Analytics & Reports', group: 'Insights' },
  { key: 'manage_sponsorships', label: 'Sponsorship Management', group: 'Business Hub' },
  { key: 'manage_job_partnerships', label: 'Internship & Job Partnerships', group: 'Business Hub' },
  { key: 'manage_college_partnerships', label: 'College Partnerships', group: 'Business Hub' },
  { key: 'manage_advertising', label: 'Advertising & Promotions', group: 'Business Hub' },
  { key: 'manage_finance', label: 'Financial Dashboard & Verification', group: 'Business Hub' },
  { key: 'manage_own_college', label: 'Manage Assigned College Hub', group: 'College' },
  { key: 'view_college_students', label: 'View College Students', group: 'College' },
  { key: 'verify_college_projects', label: 'Verify College Projects', group: 'College' },
  { key: 'mentor_projects', label: 'Mentor & Score Projects', group: 'Mentorship' },
  { key: 'manage_teams', label: 'Manage Student Teams', group: 'Mentorship' },
  { key: 'issue_badges', label: 'Issue Digital Badges', group: 'Recognition' },
  { key: 'view_platform_scale_analytics', label: 'National Scale Analytics', group: 'Insights' },
  { key: 'submit_ideas', label: 'Submit Ideas', group: 'Student' },
  { key: 'submit_projects', label: 'Showcase Projects', group: 'Student' },
  { key: 'register_events', label: 'Register for Events', group: 'Student' },
  { key: 'manage_daily_tasks', label: 'Manage Daily Missions', group: 'Daily Missions' },
  { key: 'review_task_submissions', label: 'Review Task Submissions', group: 'Daily Missions' },
  { key: 'manage_hiring', label: 'Manage Hiring Opportunities', group: 'Talent & Workforce' },
  { key: 'review_hiring_applications', label: 'Review Applications & Issue Offers', group: 'Talent & Workforce' },
  { key: 'manage_internal_team', label: 'Manage Internal Team & Roles', group: 'Talent & Workforce' },
  { key: 'assign_internal_work', label: 'Assign Work & Review Submissions', group: 'Talent & Workforce' },
  { key: 'manage_workforce_payroll', label: 'Manage Payroll & Agreements', group: 'Team Payroll' },
  { key: 'approve_workforce_payments', label: 'Approve & Record Payments', group: 'Team Payroll' },
];

export interface RoleDefinitionDTO {
  roleKey: NavarasRoleKey;
  label: string;
  shortLabel: string;
  description: string;
  badgeColor: string;
  hierarchyLevel: number;
  isSystemProtected: boolean;
  permissions: NavarasPermission[];
}

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'cgsohub@gmail.com';

export const DEFAULT_ROLE_DEFINITIONS: RoleDefinitionDTO[] = [
  {
    roleKey: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Full platform ownership, administrator management, role permissions, settings, and security audit access.',
    badgeColor: '#FF9933',
    hierarchyLevel: 100,
    isSystemProtected: true,
    permissions: ALL_PERMISSIONS.map((p) => p.key),
  },
  {
    roleKey: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    description: 'Manage students, events, projects, innovation ideas, student voices, announcements, and analytics.',
    badgeColor: '#8B5CF6',
    hierarchyLevel: 90,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'manage_users',
      'verify_students',
      'manage_events',
      'review_projects',
      'review_ideas',
      'feature_ideas',
      'manage_stories',
      'manage_certificates',
      'manage_xp',
      'manage_community',
      'manage_opportunities',
      'manage_announcements',
      'manage_branches',
      'manage_meetings',
      'view_analytics',
      'view_audit',
      'manage_sponsorships',
      'manage_job_partnerships',
      'manage_college_partnerships',
      'manage_advertising',
      'manage_finance',
      'manage_own_college',
      'view_college_students',
      'verify_college_projects',
      'mentor_projects',
      'manage_teams',
      'issue_badges',
      'view_platform_scale_analytics',
      'manage_daily_tasks',
      'review_task_submissions',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'faculty_coordinator',
    label: 'Faculty Coordinator',
    shortLabel: 'Faculty',
    description: 'Review student projects and innovation ideas, oversee academic activities, and view reports.',
    badgeColor: '#06B6D4',
    hierarchyLevel: 75,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'verify_students',
      'review_projects',
      'review_ideas',
      'feature_ideas',
      'mentor_projects',
      'manage_daily_tasks',
      'review_task_submissions',
      'manage_meetings',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'college_admin',
    label: 'College Administrator',
    shortLabel: 'College Admin',
    description: 'Manage your assigned college chapter, verify campus students, review college projects, and export chapter reports.',
    badgeColor: '#000080',
    hierarchyLevel: 70,
    isSystemProtected: false,
    permissions: [
      'manage_own_college',
      'view_college_students',
      'verify_college_projects',
      'verify_students',
      'review_projects',
      'manage_daily_tasks',
      'review_task_submissions',
      'manage_events',
      'manage_announcements',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'core_team',
    label: 'Core Team Member',
    shortLabel: 'Core Team',
    description: 'Coordinate campus initiatives, assist reviews, support events, and mentor student teams.',
    badgeColor: '#138808',
    hierarchyLevel: 65,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'manage_events',
      'review_projects',
      'review_ideas',
      'manage_community',
      'manage_announcements',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'technical_team',
    label: 'Technical Team Member',
    shortLabel: 'Tech Team',
    description: 'Support technical tracks, review prototypes, and assist engineering workshops and hackathons.',
    badgeColor: '#3B82F6',
    hierarchyLevel: 60,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'review_projects',
      'review_ideas',
      'manage_meetings',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'mentor',
    label: 'Mentor',
    shortLabel: 'Mentor',
    description: 'Guide student teams, review submitted projects with structured rubric feedback, and recommend digital badges.',
    badgeColor: '#0D9488',
    hierarchyLevel: 55,
    isSystemProtected: false,
    permissions: [
      'mentor_projects',
      'review_projects',
      'review_ideas',
      'manage_teams',
      'issue_badges',
      'review_task_submissions',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'event_manager',
    label: 'Event Manager',
    shortLabel: 'Event Manager',
    description: 'Create and edit events, manage student registrations, and track session attendance.',
    badgeColor: '#F59E0B',
    hierarchyLevel: 55,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'manage_events',
      'manage_meetings',
      'manage_announcements',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'innovation_coordinator',
    label: 'Innovation Coordinator',
    shortLabel: 'Innovation Lead',
    description: 'Review innovation ideas, manage ideation challenges, and feature standout concepts.',
    badgeColor: '#EC4899',
    hierarchyLevel: 55,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'review_ideas',
      'feature_ideas',
      'review_projects',
      'manage_opportunities',
      'manage_daily_tasks',
      'review_task_submissions',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'community_manager',
    label: 'Community Manager',
    shortLabel: 'Community Lead',
    description: 'Manage community discussions, moderate posts, publish announcements, and boost engagement.',
    badgeColor: '#14B8A6',
    hierarchyLevel: 50,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'manage_community',
      'manage_stories',
      'manage_announcements',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'hr_admin',
    label: 'HR Admin',
    shortLabel: 'HR Admin',
    description: 'Manage internal NAVARAS hiring opportunities, review student applications, schedule interviews, issue written offers, and manage internal team membership. Cannot approve payments.',
    badgeColor: '#0EA5E9',
    hierarchyLevel: 72,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'manage_hiring',
      'review_hiring_applications',
      'manage_internal_team',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'project_manager',
    label: 'Project Manager',
    shortLabel: 'Project Mgr',
    description: 'Assign internal work, set deliverables and deadlines, and review team member submissions with feedback. Cannot approve hiring offers or payments.',
    badgeColor: '#6366F1',
    hierarchyLevel: 68,
    isSystemProtected: false,
    permissions: [
      'view_users',
      'assign_internal_work',
      'review_projects',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'finance_admin',
    label: 'Finance Admin',
    shortLabel: 'Finance Admin',
    description: 'Manage internal compensation agreements, review and approve pending payments, record verified payouts and receipts, and audit payroll records. Separate from hiring permissions.',
    badgeColor: '#22C55E',
    hierarchyLevel: 74,
    isSystemProtected: false,
    permissions: [
      'manage_finance',
      'manage_workforce_payroll',
      'approve_workforce_payments',
      'view_audit',
      'view_analytics',
      'submit_ideas',
      'submit_projects',
      'register_events',
    ],
  },
  {
    roleKey: 'student_innovator',
    label: 'Student Innovator',
    shortLabel: 'Innovator',
    description: 'Active builder submitting ideas, showcasing projects, earning XP, and qualifying for certificates.',
    badgeColor: '#10B981',
    hierarchyLevel: 30,
    isSystemProtected: false,
    permissions: ['submit_ideas', 'submit_projects', 'register_events'],
  },
  {
    roleKey: 'general_student',
    label: 'General Student',
    shortLabel: 'Student',
    description: 'Standard student membership with access to community activities, event registration, and idea sharing.',
    badgeColor: '#64748B',
    hierarchyLevel: 10,
    isSystemProtected: false,
    permissions: ['submit_ideas', 'submit_projects', 'register_events'],
  },
];

export const ROLE_MAP: Record<NavarasRoleKey, RoleDefinitionDTO> = Object.fromEntries(
  DEFAULT_ROLE_DEFINITIONS.map((r) => [r.roleKey, r])
) as Record<NavarasRoleKey, RoleDefinitionDTO>;

export const CONSOLE_ACCESS_PERMISSIONS: NavarasPermission[] = [
  'full_access',
  'manage_admins',
  'manage_roles',
  'manage_users',
  'verify_students',
  'manage_events',
  'review_projects',
  'review_ideas',
  'manage_stories',
  'manage_certificates',
  'manage_xp',
  'manage_community',
  'manage_opportunities',
  'manage_announcements',
  'manage_branches',
  'manage_meetings',
  'manage_appearance',
  'manage_settings',
  'view_analytics',
  'manage_sponsorships',
  'manage_job_partnerships',
  'manage_college_partnerships',
  'manage_advertising',
  'manage_finance',
  'manage_own_college',
  'view_college_students',
  'verify_college_projects',
  'mentor_projects',
  'manage_teams',
  'issue_badges',
  'view_platform_scale_analytics',
  'manage_daily_tasks',
  'review_task_submissions',
  'manage_hiring',
  'review_hiring_applications',
  'manage_internal_team',
  'assign_internal_work',
  'manage_workforce_payroll',
  'approve_workforce_payments',
];

export interface AppearanceConfigDTO {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  headingFont: string;
  bodyFont: string;
  logoUrl: string;
  faviconUrl: string;
  heroBackground: 'tricolor-wave' | 'midnight-grid' | 'aurora-navy';
  showTricolorAnimation: boolean;
  animationIntensity: 'subtle' | 'balanced' | 'vivid';
  defaultTheme: 'dark' | 'light';
  tagline: string;
}

export const DEFAULT_APPEARANCE: AppearanceConfigDTO = {
  primaryColor: '#FF9933',
  secondaryColor: '#8B5CF6',
  accentColor: '#06B6D4',
  backgroundColor: '#080B16',
  headingFont: 'Space Grotesk',
  bodyFont: 'Inter',
  logoUrl: '',
  faviconUrl: '/favicon.svg',
  heroBackground: 'tricolor-wave',
  showTricolorAnimation: true,
  animationIntensity: 'balanced',
  defaultTheme: 'dark',
  tagline: 'NAVARAS – ONE CAMPUS. MANY MINDS. ONE INNOVATIVE INDIA.',
};
