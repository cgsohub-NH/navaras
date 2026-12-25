import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  KeyRound,
  Pin,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  addAllowedEmail,
  checkInMeeting,
  createMeeting,
  deleteAllowedEmail,
  deleteMeeting,
  deleteOpportunity,
  deleteQuestion,
  fetchAllOpportunitiesForAdmin,
  fetchAllowedEmails,
  fetchMeetingAttendance,
  fetchMeetings,
  fetchQuestions,
  updateMeetingStatus,
  updateOpportunityStatus,
  updateQuestion,
} from '../lib/campusModulesService';
import { formatTimestamp, isValidEmail } from '../lib/validation';
import type {
  AllowedEmail,
  MeetingAttendance,
  MeetingItem,
  OpportunityItem,
  QuestionItem,
} from '../types';

interface AdminExtendedProps {
  section: 'opportunities' | 'questions' | 'meetings' | 'access';
  adminUid: string;
  adminName: string;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function AdminExtendedTabs({
  section,
  adminUid,
  adminName,
  onNotify,
}: AdminExtendedProps) {
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [meetings, setMeetings] = useState<MeetingItem[]>([]);
  const [allowedEmails, setAllowedEmails] = useState<AllowedEmail[]>([]);
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  const [attendanceList, setAttendanceList] = useState<MeetingAttendance[]>([]);
  const [loading, setLoading] = useState(false);

  // Forms
  const [mTitle, setMTitle] = useState('');
  const [mDate, setMDate] = useState('');
  const [mTime, setMTime] = useState('');
  const [mLoc, setMLoc] = useState('');
  const [mLink, setMLink] = useState('');
  const [mAgenda, setMAgenda] = useState('');

  const [newEmail, setNewEmail] = useState('');
  const [newRoleTag, setNewRoleTag] = useState('Member');
  const [newNote, setNewNote] = useState('');

  const loadSection = useCallback(async () => {
    setLoading(true);
    try {
      if (section === 'opportunities') {
        const list = await fetchAllOpportunitiesForAdmin().catch(() => []);
        setOpportunities(list);
      } else if (section === 'questions') {
        const res = await fetchQuestions();
        setQuestions(res.isSample ? [] : res.items);
      } else if (section === 'meetings') {
        const list = await fetchMeetings();
        setMeetings(list);
      } else if (section === 'access') {
        const list = await fetchAllowedEmails().catch(() => []);
        setAllowedEmails(list);
      }
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => {
    loadSection();
  }, [loadSection]);

  const handleOpenAttendance = async (meetingId: string) => {
    if (activeMeetingId === meetingId) {
      setActiveMeetingId(null);
      return;
    }
    setActiveMeetingId(meetingId);
    const list = await fetchMeetingAttendance(meetingId);
    setAttendanceList(list);
  };

  const handleCreateMeeting = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createMeeting(
        {
          title: mTitle,
          date: mDate,
          time: mTime,
          location: mLoc,
          agenda: mAgenda,
          meetingLink: mLink,
          status: 'scheduled',
        },
        adminUid
      );
      setMTitle('');
      setMDate('');
      setMTime('');
      setMLoc('');
      setMLink('');
      setMAgenda('');
      onNotify('Meeting scheduled.', 'success');
      await loadSection();
    } catch {
      onNotify('Could not schedule meeting.', 'error');
    }
  };

  const handleAddEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newEmail)) {
      onNotify('Please enter a valid email address.', 'error');
      return;
    }
    try {
      await addAllowedEmail(newEmail, newNote, newRoleTag, adminUid);
      setNewEmail('');
      setNewNote('');
      onNotify('Email added to access list.', 'success');
      await loadSection();
    } catch {
      onNotify('Could not add email.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-10 text-sm text-slate-500">
        Loading records...
      </div>
    );
  }

  if (section === 'opportunities') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] divide-y divide-slate-100 dark:divide-slate-800/70">
        <div className="px-6 py-4">
          <h2 className="text-base font-semibold text-[#080B16] dark:text-white">
            Opportunities Moderation ({opportunities.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
            Approve student-submitted internships, hackathons, scholarships, and grants.
          </p>
        </div>
        {opportunities.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-500">No live opportunity submissions yet.</p>
        ) : (
          opportunities.map((op) => (
            <div
              key={op.id}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-semibold text-[#080B16] dark:text-white">{op.title}</p>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {op.organization} · {op.category} · {op.mode} · Due {op.deadline} · Status:{' '}
                  <strong className="capitalize text-[#080B16] dark:text-slate-200">
                    {op.status}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {op.status !== 'approved' && (
                  <button
                    onClick={async () => {
                      await updateOpportunityStatus(op.id, 'approved');
                      onNotify('Opportunity approved.', 'success');
                      loadSection();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                )}
                {op.status !== 'rejected' && (
                  <button
                    onClick={async () => {
                      await updateOpportunityStatus(op.id, 'rejected');
                      onNotify('Opportunity rejected.', 'info');
                      loadSection();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                )}
                <button
                  onClick={async () => {
                    await deleteOpportunity(op.id);
                    onNotify('Opportunity deleted.', 'info');
                    loadSection();
                  }}
                  className="text-rose-500 p-1.5"
                  aria-label="Delete opportunity"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (section === 'questions') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] divide-y divide-slate-100 dark:divide-slate-800/70">
        <div className="px-6 py-4">
          <h2 className="text-base font-semibold text-[#080B16] dark:text-white">
            Ask Seniors Moderation ({questions.length})
          </h2>
        </div>
        {questions.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-500">No live questions posted yet.</p>
        ) : (
          questions.map((q) => (
            <div
              key={q.id}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-semibold text-[#080B16] dark:text-white">{q.title}</p>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {q.authorName} · {q.category} · {q.answersCount} answers · {q.upvotesCount} upvotes
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={async () => {
                    await updateQuestion(q.id, { pinned: !q.pinned });
                    onNotify(q.pinned ? 'Unpinned question.' : 'Pinned question.', 'info');
                    loadSection();
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    q.pinned
                      ? 'border-[#8B5CF6] text-[#8B5CF6]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" /> {q.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button
                  onClick={async () => {
                    await updateQuestion(q.id, { resolved: !q.resolved });
                    loadSection();
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  {q.resolved ? 'Reopen' : 'Resolve'}
                </button>
                <button
                  onClick={async () => {
                    await deleteQuestion(q.id);
                    onNotify('Question deleted.', 'info');
                    loadSection();
                  }}
                  className="text-rose-500 p-1.5"
                  aria-label="Delete question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (section === 'meetings') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleCreateMeeting}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#080B16] dark:text-white">
            Schedule Campus Meeting
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Meeting Title"
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
            />
            <input
              required
              type="date"
              value={mDate}
              onChange={(e) => setMDate(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
            />
            <input
              required
              placeholder="Time (e.g. 5:00 PM)"
              value={mTime}
              onChange={(e) => setMTime(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
            />
            <input
              required
              placeholder="Location / Lab Room"
              value={mLoc}
              onChange={(e) => setMLoc(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
            />
            <input
              type="url"
              placeholder="Optional Video Call URL"
              value={mLink}
              onChange={(e) => setMLink(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
            />
          </div>
          <textarea
            required
            rows={2}
            placeholder="Agenda and key discussion points..."
            value={mAgenda}
            onChange={(e) => setMAgenda(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white px-5 py-2 text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Schedule Meeting
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] divide-y divide-slate-100 dark:divide-slate-800/70">
          <div className="px-6 py-4">
            <h2 className="text-base font-semibold text-[#080B16] dark:text-white">
              Meetings &amp; Attendance ({meetings.length})
            </h2>
          </div>
          {meetings.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-500">No meetings scheduled yet.</p>
          ) : (
            meetings.map((m) => (
              <div key={m.id} className="px-6 py-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#080B16] dark:text-white">
                      {m.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                      {m.date} · {m.time} · {m.location} ·{' '}
                      <span className="font-mono tabular-nums">{m.attendeeCount}</span> checked in
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        await checkInMeeting(m.id, adminUid, adminName, 'Admin', 'present');
                        onNotify('Checked in to meeting.', 'success');
                        loadSection();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#06B6D4] text-[#080B16] px-3 py-1.5 text-xs font-semibold"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> Check In
                    </button>
                    <button
                      onClick={() => handleOpenAttendance(m.id)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {activeMeetingId === m.id ? 'Hide Roll' : 'View Roll'}
                    </button>
                    <select
                      value={m.status}
                      onChange={async (e) => {
                        await updateMeetingStatus(
                          m.id,
                          e.target.value as 'scheduled' | 'completed' | 'cancelled'
                        );
                        loadSection();
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-2 py-1 text-xs text-[#080B16] dark:text-white"
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <button
                      onClick={async () => {
                        await deleteMeeting(m.id);
                        onNotify('Meeting deleted.', 'info');
                        loadSection();
                      }}
                      className="text-rose-500 p-1"
                      aria-label="Delete meeting"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {activeMeetingId === m.id && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#080B16] p-4 text-xs space-y-1.5">
                    {attendanceList.length === 0 ? (
                      <p className="text-slate-500">No attendance records yet.</p>
                    ) : (
                      attendanceList.map((a) => (
                        <div key={a.id} className="flex items-center justify-between">
                          <span className="font-medium text-[#080B16] dark:text-white">
                            {a.userName} {a.department ? `· ${a.department}` : ''}
                          </span>
                          <span className="capitalize text-emerald-600 dark:text-emerald-400">
                            {a.status} · {formatTimestamp(a.checkedInAt)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Allowed Emails / Access Management
  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddEmail}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#8B5CF6]" />
          <h2 className="text-base font-semibold text-[#080B16] dark:text-white">
            Allowed Campus Emails
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
          Maintain an admin-only onboarding registry of approved student, mentor, or faculty emails. This list is strictly inaccessible to non-admin users.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            required
            type="email"
            placeholder="student@campus.edu"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
          />
          <input
            placeholder="Role tag (e.g. Cohort Lead)"
            value={newRoleTag}
            onChange={(e) => setNewRoleTag(e.target.value)}
            className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
          />
          <input
            placeholder="Note (optional)"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080B16] px-3.5 py-2 text-sm text-[#080B16] dark:text-white"
          />
          <button
            type="submit"
            className="sm:col-span-1 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white py-2 text-xs font-semibold"
          >
            Add
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101629] divide-y divide-slate-100 dark:divide-slate-800/70">
        {allowedEmails.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-500">No allowlisted emails added yet.</p>
        ) : (
          allowedEmails.map((row) => (
            <div key={row.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#080B16] dark:text-white font-mono">
                  {row.email}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {row.roleTag || 'Member'}
                  {row.note ? ` · ${row.note}` : ''} · {formatTimestamp(row.createdAt)}
                </p>
              </div>
              <button
                onClick={async () => {
                  await deleteAllowedEmail(row.id);
                  onNotify('Email removed.', 'info');
                  loadSection();
                }}
                className="text-rose-500 p-1.5"
                aria-label="Remove allowed email"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
