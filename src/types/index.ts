export type PageRoute =
  | '/'
  | '/about'
  | '/innovation'
  | '/events'
  | '/projects'
  | '/opportunities'
  | '/questions'
  | '/tasks'
  | '/skills'
  | '/leaderboard'
  | '/community'
  | '/team'
  | '/contact'
  | '/auth'
  | '/dashboard'
  | '/admin'
  | '/profile'
  | '/ideas'
  | '/share-idea'
  | '/certificates'
  | '/verify'
  | '/business'
  | '/teams'
  | '/learn'
  | '/career'
  | '/ventures'
  | '/network'
  | '/competitions'
  | '/plans'
  | '/missions'
  | '/mentors'
  | '/earning'
  | '/privacy'
  | '/terms';

export type EventCategory =
  | 'Hackathons'
  | 'Workshops'
  | 'Seminars'
  | 'Webinars'
  | 'Coding Competitions'
  | 'Innovation Challenges'
  | 'Guest Lectures'
  | 'Networking Events';

export type EventStatus = 'upcoming' | 'ongoing' | 'past';

export type TeamGroup =
  | 'Faculty Coordinators'
  | 'Founders'
  | 'Core Team'
  | 'Technical Team'
  | 'Creative Team'
  | 'Event Management Team'
  | 'Marketing Team'
  | 'Student Coordinators';

export type ProjectStatus = 'pending' | 'approved' | 'rejected';

export type OpportunityCategory =
  | 'Internship'
  | 'Hackathon'
  | 'Scholarship'
  | 'Workshop'
  | 'Grant'
  | 'Research';

export type OpportunityMode = 'Remote' | 'On-Campus' | 'Hybrid';

export type OpportunityStatus = 'pending' | 'approved' | 'rejected';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type SkillCategory =
  | 'Frontend'
  | 'Backend'
  | 'AI & ML'
  | 'Hardware & IoT'
  | 'Design'
  | 'Cybersecurity'
  | 'Leadership'
  | 'Other';

export interface UserProfile {
  uid: string;
  displayName: string;
  memberId?: string;
  college?: string;
  department?: string;
  branch?: string;
  courseName?: string;
  yearOfStudy?: string;
  currentSemester?: string;
  graduationYear?: string;
  photoDataUrl?: string;
  verified?: boolean;
  verifiedAt?: unknown;
  bio?: string;
  skills?: string[];
  interests?: string[];
  github?: string;
  linkedin?: string;
  portfolio?: string;
  initials?: string;
  avatarColor?: string;
  xpTotal?: number;
  completedTasksCount?: number;
  answersCount?: number;
  isPublic: boolean;
  role: 'student' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  enrollmentNumber?: string;
  termsAccepted?: boolean;
  privacyAccepted?: boolean;
  notificationsEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EventItem {
  id: string;
  title: string;
  category: EventCategory;
  status: EventStatus;
  date: string;
  time: string;
  venue: string;
  description: string;
  bannerKey?: string;
  capacity: number;
  registeredCount: number;
  organizer?: string;
  featured: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RegistrationItem {
  id: string;
  eventId: string;
  eventTitle: string;
  userId: string;
  userName: string;
  userDepartment?: string;
  status: 'confirmed' | 'waitlisted' | 'cancelled';
  createdAt?: unknown;
}

export interface ProjectItem {
  id: string;
  title: string;
  shortDescription: string;
  problemStatement?: string;
  proposedSolution?: string;
  technologies?: string[];
  category: string;
  teamMembers?: string[];
  leaderName: string;
  ownerId: string;
  githubUrl?: string;
  demoUrl?: string;
  thumbnailKey?: string;
  status: ProjectStatus;
  featured: boolean;
  likesCount: number;
  commentsCount: number;
  ratingCount?: number;
  innovationSum?: number;
  feasibilitySum?: number;
  designSum?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectCommentReply {
  id: string;
  userId: string;
  authorName: string;
  authorDepartment?: string;
  text: string;
  createdAt?: unknown;
}

export interface ProjectComment {
  id: string;
  userId: string;
  authorName: string;
  authorDepartment?: string;
  text: string;
  repliesCount?: number;
  createdAt?: unknown;
}

export interface ProjectRating {
  userId: string;
  innovation: number;
  feasibility: number;
  design: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OpportunityItem {
  id: string;
  title: string;
  organization: string;
  category: OpportunityCategory;
  mode: OpportunityMode;
  deadline: string;
  location?: string;
  stipendOrPrize?: string;
  applyUrl: string;
  description: string;
  submittedBy: string;
  submitterName: string;
  status: OpportunityStatus;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuestionItem {
  id: string;
  title: string;
  body: string;
  category: string;
  authorId: string;
  authorName: string;
  authorDepartment?: string;
  resolved: boolean;
  pinned: boolean;
  answersCount: number;
  upvotesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuestionAnswer {
  id: string;
  authorId: string;
  authorName: string;
  authorDepartment?: string;
  body: string;
  isAccepted: boolean;
  createdAt?: unknown;
}

export interface SubtaskItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  xpReward: number;
  xpAwarded: boolean;
  subtasksJson?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SkillItem {
  id: string;
  ownerId: string;
  name: string;
  category: SkillCategory;
  status: 'learning' | 'mastered';
  progress: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MeetingItem {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  agenda: string;
  meetingLink?: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  attendeeCount: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MeetingAttendance {
  id: string;
  userId: string;
  userName: string;
  department?: string;
  status: 'present' | 'rsvp';
  checkedInAt?: unknown;
}

export interface AllowedEmail {
  id: string;
  email: string;
  note?: string;
  roleTag?: string;
  addedBy: string;
  createdAt?: unknown;
}

export interface TeamMember {
  id: string;
  name: string;
  designation: string;
  group: TeamGroup;
  department: string;
  bio?: string;
  linkedin?: string;
  github?: string;
  initials?: string;
  order: number;
  createdAt?: unknown;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  authorName: string;
  authorId: string;
  pinned: boolean;
  createdAt?: unknown;
}

export interface DiscussionPost {
  id: string;
  title: string;
  body: string;
  topic: string;
  authorId: string;
  authorName: string;
  authorDepartment?: string;
  repliesCount: number;
  createdAt?: unknown;
}

export interface DiscussionReply {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}

export interface Testimonial {
  id: string;
  name: string;
  department: string;
  year?: string;
  role?: string;
  quote: string;
  initials?: string;
  createdAt?: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'event' | 'project' | 'community' | 'system';
  read: boolean;
  createdAt?: unknown;
}

export interface ConnectionRequest {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  message?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
}

export interface SiteStats {
  totalMembers: number;
  innovativeProjects: number;
  eventsOrganized: number;
  studentCollaborations: number;
  officialEmail: string;
  campusAddress: string;
  tagline?: string;
  introVideoUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  seeded?: boolean;
}

// ---- Turn 4: Branches, Ideas, Certificates, Snapshots, XP Ledger, Student Voices, Audit Logs ----

export interface BranchItem {
  id: string;
  name: string;
  shortCode: string;
  active: boolean;
  order: number;
  createdAt?: unknown;
}

export type IdeaStatus =
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'in_development'
  | 'completed';

export type IdeaTeamType = 'individual' | 'team';

export interface IdeaItem {
  id: string;
  title: string;
  category: string;
  problemStatement: string;
  proposedSolution: string;
  description: string;
  uniqueness: string;
  expectedImpact: string;
  technologies: string[];
  imageDataUrl?: string;
  documentName?: string;
  documentUrl?: string;
  teamType: IdeaTeamType;
  teamMembers?: string[];
  ownerId: string;
  ownerName: string;
  ownerMemberId?: string;
  ownerBranch?: string;
  ownerYear?: string;
  status: IdeaStatus;
  featured: boolean;
  mostInnovative: boolean;
  adminFeedback?: string;
  likesCount: number;
  commentsCount: number;
  collaborationsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IdeaComment {
  id: string;
  userId: string;
  authorName: string;
  authorBranch?: string;
  text: string;
  createdAt?: unknown;
}

export interface IdeaCollaborationRequest {
  id: string;
  ideaId: string;
  userId: string;
  userName: string;
  userBranch?: string;
  userYear?: string;
  message: string;
  skillsOffered?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
}

export type CertificatePeriodType = 'monthly' | 'semester' | 'annual' | 'overall';

export interface CertificateItem {
  certId: string;
  snapshotId: string;
  studentUid: string;
  studentName: string;
  memberId?: string;
  branch?: string;
  college?: string;
  rank: number;
  rankTitle: string;
  points: number;
  periodType: CertificatePeriodType;
  periodLabel: string;
  issuedDateLabel: string;
  issuedByUid: string;
  issuedByName: string;
  status: 'issued' | 'revoked';
  revokedReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardSnapshotEntry {
  uid: string;
  displayName: string;
  memberId?: string;
  branch?: string;
  college?: string;
  rank: number;
  rankTitle: string;
  points: number;
}

export interface LeaderboardSnapshot {
  snapshotId: string;
  periodType: CertificatePeriodType;
  periodLabel: string;
  entriesJson: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
}

export interface XPTransaction {
  id: string;
  userId: string;
  userName: string;
  amount: number;
  reason: string;
  category: 'event' | 'project' | 'idea' | 'mentorship' | 'leadership' | 'adjustment';
  periodType: CertificatePeriodType;
  awardedByUid: string;
  awardedByName: string;
  createdAt?: unknown;
}

export type StudentStoryCategory =
  | 'featured'
  | 'stories'
  | 'innovators'
  | 'builders'
  | 'achievements';

export interface StudentStory {
  id: string;
  studentName: string;
  branch: string;
  academicYear: string;
  story: string;
  avatarDataUrl?: string;
  achievement?: string;
  initials?: string;
  collegeName?: string;
  designation?: string;
  category?: StudentStoryCategory;
  about?: string;
  skills?: string[];
  projects?: string[];
  awards?: string[];
  linkedUserUid?: string;
  memberStatus?: string;
  verified?: boolean;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  instagramUrl?: string;
  published: boolean;
  featured: boolean;
  displayOrder: number;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: 'user' | 'branch' | 'idea' | 'certificate' | 'xp' | 'story' | 'snapshot' | 'system';
  entityId: string;
  summary: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

