import { isSupabaseConfigured, supabase } from './supabase';
import type { IdeaItem } from '../types';

export interface SupabaseProfileRow {
  id: string;
  full_name: string;
  branch: string;
  year: string;
  avatar_url: string;
  created_at: string;
}

export interface SupabaseIdeaRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  status: IdeaItem['status'];
  votes_count: number;
  is_top_5_certified: boolean;
  created_at: string;
  profiles?: Pick<SupabaseProfileRow, 'full_name' | 'branch' | 'year' | 'avatar_url'> | null;
}

function mapRowToIdeaItem(row: SupabaseIdeaRow): IdeaItem {
  const parts = row.description.split('\n\nProposed Solution:\n');
  const problemStatement = parts[0]?.replace(/^Problem:\n/, '').trim() || row.description;
  const proposedSolution = parts[1]?.trim() || row.description;

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    problemStatement,
    proposedSolution,
    description: row.description,
    uniqueness: '',
    expectedImpact: '',
    technologies: [],
    teamType: 'individual',
    teamMembers: [],
    ownerId: row.user_id,
    ownerName: row.profiles?.full_name || 'NAVARAS Innovator',
    ownerBranch: row.profiles?.branch || undefined,
    ownerYear: row.profiles?.year || undefined,
    status: row.status || 'approved',
    featured: Boolean(row.is_top_5_certified),
    mostInnovative: Boolean(row.is_top_5_certified),
    likesCount: row.votes_count ?? 0,
    commentsCount: 0,
    collaborationsCount: 0,
    createdAt: row.created_at,
  };
}

export async function getSupabaseSession() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function signInWithSupabaseGoogle() {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/dashboard`,
    },
  });
  if (error) throw error;
}

export async function signInWithSupabaseEmail(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUpWithSupabaseEmail(
  email: string,
  password: string,
  meta: { fullName: string; branch?: string; year?: string }
) {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: meta.fullName,
      },
    },
  });
  if (error) throw error;

  if (data.user) {
    await supabase.from('profiles').upsert(
      {
        id: data.user.id,
        full_name: meta.fullName,
        branch: meta.branch || '',
        year: meta.year || '',
      },
      { onConflict: 'id' }
    );
  }
  return data;
}

export async function signOutSupabase() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchSupabaseIdeas(limit = 80): Promise<IdeaItem[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('ideas')
    .select(
      'id, user_id, title, description, category, status, votes_count, is_top_5_certified, created_at, profiles(full_name, branch, year, avatar_url)'
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return ((data as unknown as SupabaseIdeaRow[]) || []).map(mapRowToIdeaItem);
}

export async function createSupabaseIdea(payload: {
  title: string;
  problemStatement: string;
  proposedSolution: string;
  description?: string;
  category: string;
}): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userRes, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userRes.user) {
    throw new Error('Please sign in with your Supabase account before submitting an idea.');
  }

  const combinedDescription = [
    `Problem:\n${payload.problemStatement.trim()}`,
    `Proposed Solution:\n${payload.proposedSolution.trim()}`,
    payload.description?.trim() ? `Details:\n${payload.description.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const { data, error } = await supabase
    .from('ideas')
    .insert({
      user_id: userRes.user.id,
      title: payload.title.trim(),
      description: combinedDescription,
      category: payload.category,
      status: 'approved',
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function checkSupabaseIdeaVoted(ideaId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return false;
  const { data, error } = await supabase
    .from('idea_votes')
    .select('id')
    .eq('idea_id', ideaId)
    .eq('user_id', userRes.user.id)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function toggleSupabaseIdeaVote(ideaId: string, currentlyVoted: boolean): Promise<boolean> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userRes, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userRes.user) {
    throw new Error('Please sign in to vote on ideas.');
  }

  if (currentlyVoted) {
    const { error } = await supabase
      .from('idea_votes')
      .delete()
      .eq('idea_id', ideaId)
      .eq('user_id', userRes.user.id);
    if (error) throw new Error(error.message);
    return false;
  }

  const { error } = await supabase
    .from('idea_votes')
    .insert({ idea_id: ideaId, user_id: userRes.user.id });
  if (error) throw new Error(error.message);
  return true;
}

export function subscribeToSupabaseIdeas(onChange: () => void): (() => void) | null {
  const client = supabase;
  if (!isSupabaseConfigured || !client) return null;
  const channel = client
    .channel('navaras-ideas-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ideas' }, () => {
      onChange();
    })
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}

export interface LiveSiteCounts {
  totalMembers: number;
  innovativeProjects: number;
  eventsOrganized: number;
  studentCollaborations: number;
  isLive: boolean;
}

async function safeExactTableCount(tableName: string): Promise<number> {
  if (!supabase) return 0;
  try {
    const { count, error } = await supabase
      .from(tableName)
      .select('*', { count: 'exact', head: true });
    if (error || typeof count !== 'number') return 0;
    return Math.max(0, count);
  } catch {
    return 0;
  }
}

/**
 * Fetches live exact row counts directly from Supabase tables:
 * - profiles   -> Total Members
 * - ideas      -> Innovative Projects
 * - events     -> Events Organized (defaults to 0 if table is empty or missing)
 * - idea_votes -> Student Collaborations
 */
export async function fetchLiveSupabaseCounts(): Promise<LiveSiteCounts> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      totalMembers: 0,
      innovativeProjects: 0,
      eventsOrganized: 0,
      studentCollaborations: 0,
      isLive: false,
    };
  }

  const [totalMembers, innovativeProjects, eventsOrganized, studentCollaborations] = await Promise.all([
    safeExactTableCount('profiles'),
    safeExactTableCount('ideas'),
    safeExactTableCount('events'),
    safeExactTableCount('idea_votes'),
  ]);

  return {
    totalMembers,
    innovativeProjects,
    eventsOrganized,
    studentCollaborations,
    isLive: true,
  };
}

/**
 * Subscribes to realtime changes across profiles, ideas, events, and idea_votes
 * so the Stats Card refreshes automatically when users register, submit ideas, or vote.
 */
export function subscribeToSupabaseLiveCounts(onChange: () => void): (() => void) | null {
  const client = supabase;
  if (!isSupabaseConfigured || !client) return null;

  const channel = client
    .channel('navaras-live-stats')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ideas' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'idea_votes' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, onChange)
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
