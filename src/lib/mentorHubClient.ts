import { authFetch } from './apiClient';

export type MentorshipRequestType =
  | 'career_guidance'
  | 'project_feedback'
  | 'skill_guidance'
  | 'doubt_solving';

export const REQUEST_TYPE_LABELS: Record<MentorshipRequestType, string> = {
  career_guidance: 'Career Guidance',
  project_feedback: 'Project Feedback',
  skill_guidance: 'Skill Guidance',
  doubt_solving: 'Doubt Solving',
};

export interface MentorProfileDTO {
  id: number;
  userUid: string;
  displayName: string;
  headline: string;
  bio: string;
  companyOrCollege: string;
  roleTitle: string;
  expertise: string[];
  sessionTypes: MentorshipRequestType[];
  yearsExperience: number;
  availabilityLabel: string;
  linkedinUrl: string;
  portfolioUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  verified: boolean;
  ratingAvg: number;
  ratingCount: number;
  sessionsCompleted: number;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface MentorshipRequestDTO {
  id: number;
  mentorId: number;
  mentorName?: string;
  mentorHeadline?: string;
  studentUid: string;
  studentName: string;
  studentBranch: string;
  topic: string;
  requestType: MentorshipRequestType;
  message: string;
  consentToShareProfile: boolean;
  status: 'pending' | 'accepted' | 'completed' | 'declined';
  mentorReply: string;
  studentRating: number | null;
  studentFeedback: string;
  createdAt: string;
  updatedAt: string;
}

export interface SkillRoadmapDefinition {
  key:
    | 'ai'
    | 'machine_learning'
    | 'coding'
    | 'robotics'
    | 'web_development'
    | 'app_development'
    | 'ui_ux_design'
    | 'digital_marketing';
  title: string;
  accent: string;
  summary: string;
  freeResourceUrl: string;
  freeResourceLabel: string;
  steps: { id: string; label: string; level: 'Foundation' | 'Intermediate' | 'Project' }[];
}

export const SKILL_ROADMAPS: SkillRoadmapDefinition[] = [
  {
    key: 'ai',
    title: 'Artificial Intelligence',
    accent: 'from-[#FF9933] to-amber-400',
    summary: 'Prompt engineering, LLM application architecture, RAG, and safe AI product building.',
    freeResourceUrl: 'https://www.elementsofai.com/',
    freeResourceLabel: 'Elements of AI (Free)',
    steps: [
      { id: 'ai-1', label: 'AI fundamentals, ethics & problem framing', level: 'Foundation' },
      { id: 'ai-2', label: 'Python scripting & working with APIs', level: 'Foundation' },
      { id: 'ai-3', label: 'Prompt design, structured outputs & evaluation', level: 'Intermediate' },
      { id: 'ai-4', label: 'Embeddings, semantic search & RAG basics', level: 'Intermediate' },
      { id: 'ai-5', label: 'Deploy an AI mini-app to solve a campus problem', level: 'Project' },
    ],
  },
  {
    key: 'machine_learning',
    title: 'Machine Learning',
    accent: 'from-cyan-400 to-blue-500',
    summary: 'Data preprocessing, classical models, deep learning basics, and model evaluation.',
    freeResourceUrl: 'https://developers.google.com/machine-learning/crash-course',
    freeResourceLabel: 'Google ML Crash Course',
    steps: [
      { id: 'ml-1', label: 'Linear algebra, probability & NumPy/Pandas', level: 'Foundation' },
      { id: 'ml-2', label: 'Data cleaning, EDA & visualization', level: 'Foundation' },
      { id: 'ml-3', label: 'Regression, classification & tree models', level: 'Intermediate' },
      { id: 'ml-4', label: 'Cross-validation, bias checks & feature tuning', level: 'Intermediate' },
      { id: 'ml-5', label: 'Publish a trained model notebook with metrics', level: 'Project' },
    ],
  },
  {
    key: 'coding',
    title: 'Coding & DSA',
    accent: 'from-[#138808] to-emerald-400',
    summary: 'Core programming logic, data structures, algorithms, Git, and problem-solving speed.',
    freeResourceUrl: 'https://cs50.harvard.edu/x/',
    freeResourceLabel: 'CS50x (Free)',
    steps: [
      { id: 'code-1', label: 'Variables, loops, functions & clean code habits', level: 'Foundation' },
      { id: 'code-2', label: 'Git, GitHub workflows & debugging', level: 'Foundation' },
      { id: 'code-3', label: 'Arrays, hash maps, stacks, queues & recursion', level: 'Intermediate' },
      { id: 'code-4', label: 'Trees, graphs, DP & complexity analysis', level: 'Intermediate' },
      { id: 'code-5', label: 'Build & document a CLI or utility tool on GitHub', level: 'Project' },
    ],
  },
  {
    key: 'robotics',
    title: 'Robotics & IoT',
    accent: 'from-orange-400 to-rose-500',
    summary: 'Microcontrollers, sensors, motor control, embedded C/Python, and ROS2 fundamentals.',
    freeResourceUrl: 'https://docs.arduino.cc/learn/',
    freeResourceLabel: 'Arduino Docs (Free)',
    steps: [
      { id: 'rob-1', label: 'Electronics basics: voltage, circuits & breadboards', level: 'Foundation' },
      { id: 'rob-2', label: 'Arduino / ESP32 programming with sensors', level: 'Foundation' },
      { id: 'rob-3', label: 'Actuators, PWM motor drivers & power safety', level: 'Intermediate' },
      { id: 'rob-4', label: 'Wi-Fi/MQTT telemetry & ROS2 basics', level: 'Intermediate' },
      { id: 'rob-5', label: 'Prototype a campus automation or sensor bot', level: 'Project' },
    ],
  },
  {
    key: 'web_development',
    title: 'Web Development',
    accent: 'from-cyan-400 to-[#FF9933]',
    summary: 'Responsive HTML/CSS, TypeScript, React, REST APIs, databases, and secure deployment.',
    freeResourceUrl: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
    freeResourceLabel: 'MDN Web Docs (Free)',
    steps: [
      { id: 'web-1', label: 'Semantic HTML, accessible CSS & responsive grids', level: 'Foundation' },
      { id: 'web-2', label: 'JavaScript/TypeScript fundamentals & async fetch', level: 'Foundation' },
      { id: 'web-3', label: 'React components, state & routing', level: 'Intermediate' },
      { id: 'web-4', label: 'REST APIs, PostgreSQL & auth security', level: 'Intermediate' },
      { id: 'web-5', label: 'Ship a live full-stack web app with HTTPS', level: 'Project' },
    ],
  },
  {
    key: 'app_development',
    title: 'App Development',
    accent: 'from-emerald-400 to-cyan-400',
    summary: 'Mobile-first UX, PWA/Capacitor or React Native/Flutter, offline sync & store prep.',
    freeResourceUrl: 'https://web.dev/learn/pwa',
    freeResourceLabel: 'web.dev Learn PWA',
    steps: [
      { id: 'app-1', label: 'Mobile navigation, touch targets & state flow', level: 'Foundation' },
      { id: 'app-2', label: 'Local storage, offline indicators & caching', level: 'Foundation' },
      { id: 'app-3', label: 'API integration, push alerts & auth tokens', level: 'Intermediate' },
      { id: 'app-4', label: 'Performance tuning for low-end Android devices', level: 'Intermediate' },
      { id: 'app-5', label: 'Package an installable mobile app or APK', level: 'Project' },
    ],
  },
  {
    key: 'ui_ux_design',
    title: 'UI/UX Design',
    accent: 'from-pink-400 to-[#FF9933]',
    summary: 'User research, wireframing, typography, color contrast, prototyping & design systems.',
    freeResourceUrl: 'https://www.nngroup.com/articles/',
    freeResourceLabel: 'NN/g UX Articles',
    steps: [
      { id: 'ux-1', label: 'User interviews, problem statements & flows', level: 'Foundation' },
      { id: 'ux-2', label: 'Low-fidelity wireframes & information hierarchy', level: 'Foundation' },
      { id: 'ux-3', label: 'Design tokens, spacing, type & WCAG contrast', level: 'Intermediate' },
      { id: 'ux-4', label: 'Interactive prototypes & usability testing', level: 'Intermediate' },
      { id: 'ux-5', label: 'Publish a 2-screen case study in your portfolio', level: 'Project' },
    ],
  },
  {
    key: 'digital_marketing',
    title: 'Digital Marketing',
    accent: 'from-amber-400 to-[#138808]',
    summary: 'SEO, content strategy, community building, analytics, campaigns & ethical growth.',
    freeResourceUrl: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
    freeResourceLabel: 'Google SEO Guide',
    steps: [
      { id: 'dm-1', label: 'Audience personas, positioning & messaging', level: 'Foundation' },
      { id: 'dm-2', label: 'Content writing & short-form visual storytelling', level: 'Foundation' },
      { id: 'dm-3', label: 'On-page SEO, social metadata & distribution', level: 'Intermediate' },
      { id: 'dm-4', label: 'Campaign analytics, funnels & A/B experiments', level: 'Intermediate' },
      { id: 'dm-5', label: 'Run & measure a real campus event campaign', level: 'Project' },
    ],
  },
];

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchVerifiedMentors(search = '', expertise = 'all'): Promise<MentorProfileDTO[]> {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (expertise && expertise !== 'all') params.set('expertise', expertise);
  const res = await fetch(`/api/mentors?${params.toString()}`);
  const data = await readJson<{ mentors: MentorProfileDTO[] }>(res);
  return data.mentors;
}

export async function fetchMyMentorProfile(): Promise<MentorProfileDTO | null> {
  const res = await authFetch('/api/mentors/my-profile');
  const data = await readJson<{ mentor: MentorProfileDTO | null }>(res);
  return data.mentor;
}

export async function applyAsMentor(payload: {
  displayName: string;
  headline: string;
  bio: string;
  companyOrCollege: string;
  roleTitle: string;
  expertise: string[];
  sessionTypes: MentorshipRequestType[];
  yearsExperience: number;
  availabilityLabel: string;
  linkedinUrl: string;
  portfolioUrl: string;
}): Promise<MentorProfileDTO> {
  const res = await authFetch('/api/mentors/apply', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ mentor: MentorProfileDTO }>(res);
  return data.mentor;
}

export async function fetchMyMentorshipRequests(): Promise<{
  sent: MentorshipRequestDTO[];
  incoming: MentorshipRequestDTO[];
}> {
  const res = await authFetch('/api/mentors/requests/mine');
  return readJson(res);
}

export async function createMentorshipRequest(
  mentorId: number,
  payload: {
    topic: string;
    requestType: MentorshipRequestType;
    message: string;
    consentToShareProfile: boolean;
  }
): Promise<MentorshipRequestDTO> {
  const res = await authFetch(`/api/mentors/${mentorId}/request`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ request: MentorshipRequestDTO }>(res);
  return data.request;
}

export async function respondMentorshipRequest(
  requestId: number,
  payload: { status: 'accepted' | 'completed' | 'declined'; mentorReply: string }
): Promise<MentorshipRequestDTO> {
  const res = await authFetch(`/api/mentors/requests/${requestId}/respond`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ request: MentorshipRequestDTO }>(res);
  return data.request;
}

export async function rateMentorshipRequest(
  requestId: number,
  payload: { rating: number; feedback: string }
): Promise<MentorshipRequestDTO> {
  const res = await authFetch(`/api/mentors/requests/${requestId}/rate`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ request: MentorshipRequestDTO }>(res);
  return data.request;
}

export async function fetchAdminMentors(): Promise<{
  mentors: MentorProfileDTO[];
  stats: {
    total: number;
    pending: number;
    approved: number;
    totalRequests: number;
    completedSessions: number;
  };
}> {
  const res = await authFetch('/api/admin/mentors');
  return readJson(res);
}

export async function verifyAdminMentor(
  mentorId: number,
  payload: { status: 'approved' | 'rejected' | 'pending'; adminNote?: string }
): Promise<MentorProfileDTO> {
  const res = await authFetch(`/api/admin/mentors/${mentorId}/verify`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  const data = await readJson<{ mentor: MentorProfileDTO }>(res);
  return data.mentor;
}

export async function fetchSavedLearningState(): Promise<{
  savedCourseIds: number[];
  roadmaps: Record<string, string[]>;
}> {
  const res = await authFetch('/api/learning/saved');
  return readJson(res);
}

export async function toggleSavedCourse(courseId: number): Promise<{ saved: boolean; courseId: number }> {
  const res = await authFetch(`/api/learning/saved/${courseId}/toggle`, {
    method: 'POST',
  });
  return readJson(res);
}

export async function saveRoadmapProgress(
  roadmapKey: string,
  completedSteps: string[]
): Promise<{ roadmapKey: string; completedSteps: string[] }> {
  const res = await authFetch(`/api/learning/roadmaps/${encodeURIComponent(roadmapKey)}`, {
    method: 'PUT',
    body: JSON.stringify({ completedSteps }),
  });
  return readJson(res);
}
