import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  History,
  Plus,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  APPLICATION_STATUS_LABELS,
  ENGAGEMENT_LABELS,
  PAYMENT_TYPE_LABELS,
  addInternalTeamMember,
  createDepartment,
  createInternalRole,
  createWorkAssignment,
  deleteOpportunity,
  fetchAdminWorkforceOverview,
  fetchWorkforceAuditLogs,
  fetchWorkforcePermissions,
  issueHiringOffer,
  reviewWorkAssignment,
  saveOpportunity,
  saveWorkforcePermissions,
  scheduleInterview,
  updateApplicationStatus,
  updateInternalTeamMember,
  withdrawOffer,
  type AdminWorkforceOverrideDTO,
  type AdminWorkforceOverviewResponse,
  type ApplicationStatus,
  type EngagementType,
  type HiringApplicationDTO,
  type HiringOpportunityDTO,
  type OpportunityStatus,
  type PaymentType,
  type WorkAssignmentDTO,
  type WorkforceAuditLogDTO,
  type WorkforceUserLite,
} from '../../lib/workforceClient';
import { useAppearance } from '../../contexts/AppearanceContext';
import { useToast } from '../../contexts/ToastContext';

type WorkforceTab = 'opportunities' | 'applications' | 'team' | 'assignments' | 'audit';

export function AdminTalentWorkforcePanel() {
  const { myRbac } = useAppearance();
  const { showToast } = useToast();
  const isSuperAdmin = myRbac?.roleKey === 'super_admin';

  const [tab, setTab] = useState<WorkforceTab>('opportunities');
  const [data, setData] = useState<AdminWorkforceOverviewResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<WorkforceAuditLogDTO[]>([]);
  const [permOverrides, setPermOverrides] = useState<AdminWorkforceOverrideDTO[]>([]);
  const [permUsers, setPermUsers] = useState<WorkforceUserLite[]>([]);
  const [loading, setLoading] = useState(true);

  // Opportunity form modal
  const [oppOpen, setOppOpen] = useState(false);
  const [editingOppId, setEditingOppId] = useState<number | undefined>();
  const [oppTitle, setOppTitle] = useState('');
  const [oppDesc, setOppDesc] = useState('');
  const [oppDeptId, setOppDeptId] = useState('');
  const [oppRoleId, setOppRoleId] = useState('');
  const [oppSkills, setOppSkills] = useState('');
  const [oppResp, setOppResp] = useState('');
  const [oppPositions, setOppPositions] = useState('1');
  const [oppHours, setOppHours] = useState('10-15 hrs/week');
  const [oppDuration, setOppDuration] = useState('3 months');
  const [oppEngType, setOppEngType] = useState<EngagementType>('internship');
  const [oppPayAmt, setOppPayAmt] = useState('3000');
  const [oppPayType, setOppPayType] = useState<PaymentType>('monthly');
  const [oppPayTerms, setOppPayTerms] = useState('');
  const [oppElig, setOppElig] = useState('Enrolled college students, age 18+');
  const [oppMinAge, setOppMinAge] = useState('18');
  const [oppDeadline, setOppDeadline] = useState('');
  const [oppStatus, setOppStatus] = useState<OpportunityStatus>('draft');

  // Interview & Offer modals
  const [interviewApp, setInterviewApp] = useState<HiringApplicationDTO | null>(null);
  const [ivDate, setIvDate] = useState('');
  const [ivMode, setIvMode] = useState('online');
  const [ivLink, setIvLink] = useState('');
  const [ivNotes, setIvNotes] = useState('');

  const [offerApp, setOfferApp] = useState<HiringApplicationDTO | null>(null);
  const [ofDeptId, setOfDeptId] = useState('');
  const [ofRoleId, setOfRoleId] = useState('');
  const [ofCustomRole, setOfCustomRole] = useState('');
  const [ofEngType, setOfEngType] = useState<EngagementType>('internship');
  const [ofPayAmt, setOfPayAmt] = useState('3000');
  const [ofPayType, setOfPayType] = useState<PaymentType>('monthly');
  const [ofHours, setOfHours] = useState('10-15 hrs/week');
  const [ofDuration, setOfDuration] = useState('3 months');
  const [ofTerms, setOfTerms] = useState(
    'Written engagement terms: Work deliverables must be reviewed by the assigned manager. Approved work is queued for separate Finance Admin payment verification.'
  );

  // Team / Dept / Role forms
  const [newDeptName, setNewDeptName] = useState('');
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [newRoleDeptId, setNewRoleDeptId] = useState('');
  const [addMemberUid, setAddMemberUid] = useState('');
  const [addMemberDeptId, setAddMemberDeptId] = useState('');
  const [addMemberRoleId, setAddMemberRoleId] = useState('');

  // Work assignment form
  const [asMemberId, setAsMemberId] = useState('');
  const [asProject, setAsProject] = useState('NAVARAS Platform');
  const [asTitle, setAsTitle] = useState('');
  const [asDesc, setAsDesc] = useState('');
  const [asDeliverables, setAsDeliverables] = useState('');
  const [asDeadline, setAsDeadline] = useState('');
  const [asPayAmt, setAsPayAmt] = useState('0');
  const [asPayType, setAsPayType] = useState<PaymentType>('fixed');
  const [asPriority, setAsPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');

  // Review modal
  const [reviewTask, setReviewTask] = useState<WorkAssignmentDTO | null>(null);
  const [rvDecision, setRvDecision] = useState<'approved' | 'revision_requested' | 'rejected'>('approved');
  const [rvFeedback, setRvFeedback] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const overview = await fetchAdminWorkforceOverview();
      setData(overview);
      const logs = await fetchWorkforceAuditLogs().catch(() => []);
      setAuditLogs(logs);
      if (isSuperAdmin) {
        const permData = await fetchWorkforcePermissions().catch(() => ({ overrides: [], users: [] }));
        setPermOverrides(permData.overrides);
        setPermUsers(permData.users);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load Talent & Workforce console.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openNewOpp = () => {
    setEditingOppId(undefined);
    setOppTitle('');
    setOppDesc('');
    setOppDeptId('');
    setOppRoleId('');
    setOppSkills('');
    setOppResp('');
    setOppPositions('1');
    setOppHours('10-15 hrs/week');
    setOppDuration('3 months');
    setOppEngType('internship');
    setOppPayAmt('3000');
    setOppPayType('monthly');
    setOppPayTerms('');
    setOppElig('Enrolled college students, age 18+');
    setOppMinAge('18');
    setOppDeadline('');
    setOppStatus('draft');
    setOppOpen(true);
  };

  const openEditOpp = (o: HiringOpportunityDTO) => {
    setEditingOppId(o.id);
    setOppTitle(o.title);
    setOppDesc(o.description);
    setOppDeptId(o.departmentId ? String(o.departmentId) : '');
    setOppRoleId(o.roleId ? String(o.roleId) : '');
    setOppSkills(o.skills.join(', '));
    setOppResp(o.responsibilities);
    setOppPositions(String(o.positionsTotal));
    setOppHours(o.workingHours);
    setOppDuration(o.durationLabel);
    setOppEngType(o.engagementType);
    setOppPayAmt(String(o.paymentAmountInr));
    setOppPayType(o.paymentType);
    setOppPayTerms(o.paymentTerms);
    setOppElig(o.eligibility);
    setOppMinAge(String(o.minAge));
    setOppDeadline(o.deadline);
    setOppStatus(o.status);
    setOppOpen(true);
  };

  const handleSaveOpp = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveOpportunity(
        {
          title: oppTitle,
          description: oppDesc,
          departmentId: oppDeptId ? Number(oppDeptId) : null,
          roleId: oppRoleId ? Number(oppRoleId) : null,
          skills: oppSkills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          responsibilities: oppResp,
          positionsTotal: Number(oppPositions) || 1,
          workingHours: oppHours,
          durationLabel: oppDuration,
          engagementType: oppEngType,
          paymentAmountInr: Number(oppPayAmt) || 0,
          paymentType: oppPayType,
          paymentTerms: oppPayTerms,
          eligibility: oppElig,
          minAge: Number(oppMinAge) || 18,
          deadline: oppDeadline,
          status: oppStatus,
        },
        editingOppId
      );
      showToast(editingOppId ? 'Opportunity updated.' : 'Hiring opportunity created.', 'success');
      setOppOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save opportunity.', 'error');
    }
  };

  const handleToggleOppStatus = async (o: HiringOpportunityDTO, next: OpportunityStatus) => {
    try {
      await saveOpportunity({ title: o.title, status: next }, o.id);
      showToast(`Opportunity marked ${next}.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleScheduleInterview = async (e: FormEvent) => {
    e.preventDefault();
    if (!interviewApp) return;
    try {
      await scheduleInterview(interviewApp.id, {
        scheduledAt: ivDate,
        mode: ivMode,
        meetingLink: ivLink,
        notes: ivNotes,
      });
      showToast('Interview scheduled and applicant status updated.', 'success');
      setInterviewApp(null);
      setIvDate('');
      setIvLink('');
      setIvNotes('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to schedule interview.', 'error');
    }
  };

  const handleIssueOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (!offerApp) return;
    try {
      await issueHiringOffer(offerApp.id, {
        departmentId: ofDeptId ? Number(ofDeptId) : null,
        roleId: ofRoleId ? Number(ofRoleId) : null,
        customRoleTitle: ofCustomRole,
        engagementType: ofEngType,
        compensationAmountInr: Number(ofPayAmt) || 0,
        compensationType: ofPayType,
        workingHours: ofHours,
        durationLabel: ofDuration,
        termsText: ofTerms,
      });
      showToast('Written offer issued to student.', 'success');
      setOfferApp(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to issue offer.', 'error');
    }
  };

  const handleCreateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!asMemberId) {
      showToast('Select an internal team member first.', 'error');
      return;
    }
    try {
      await createWorkAssignment({
        teamMemberId: Number(asMemberId),
        projectName: asProject,
        title: asTitle,
        description: asDesc,
        deliverables: asDeliverables,
        deadline: asDeadline,
        paymentAmountInr: Number(asPayAmt) || 0,
        paymentType: asPayType,
        priority: asPriority,
      });
      showToast('Work assignment created.', 'success');
      setAsTitle('');
      setAsDesc('');
      setAsDeliverables('');
      setAsPayAmt('0');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to assign work.', 'error');
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTask) return;
    try {
      const latestSub = reviewTask.submissions[0];
      const res = await reviewWorkAssignment(reviewTask.id, {
        decision: rvDecision,
        feedback: rvFeedback,
        submissionId: latestSub?.id,
      });
      showToast(
        res.queuedPayment
          ? 'Work approved & queued in Team Payroll as Pending Approval.'
          : `Review saved (${rvDecision.replace(/_/g, ' ')}).`,
        'success'
      );
      setReviewTask(null);
      setRvFeedback('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save review.', 'error');
    }
  };

  const togglePerm = async (
    uid: string,
    field: keyof Omit<AdminWorkforceOverrideDTO, 'userUid'>
  ) => {
    const existing = permOverrides.find((p) => p.userUid === uid) || {
      userUid: uid,
      canManageHiring: false,
      canReviewApplications: false,
      canManageTeam: false,
      canAssignWork: false,
      canManagePayroll: false,
      canApprovePayments: false,
    };
    const next = { ...existing, [field]: !existing[field] };
    try {
      await saveWorkforcePermissions(uid, {
        canManageHiring: next.canManageHiring,
        canReviewApplications: next.canReviewApplications,
        canManageTeam: next.canManageTeam,
        canAssignWork: next.canAssignWork,
        canManagePayroll: next.canManagePayroll,
        canApprovePayments: next.canApprovePayments,
      });
      showToast('Granular permissions updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save permissions.', 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-10 text-center text-sm text-slate-400">
        Loading NAVARAS Talent & Workforce console...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">Internal Operations</p>
          <h1 className="text-2xl font-bold text-white">NAVARAS Talent & Workforce</h1>
          <p className="text-xs text-slate-400 mt-1">
            Internal student hiring, roles, departments, work assignments & reviews. Payment approvals are strictly separated in Team Payroll & Payments.
          </p>
        </div>
        {data?.capabilities.manage_hiring && (
          <button
            onClick={openNewOpp}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF9933] hover:brightness-110 px-4 py-2 text-xs font-bold text-[#080B16]"
          >
            <Plus className="w-4 h-4" /> New Hiring Role
          </button>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'opportunities', label: `Opportunities (${data?.opportunities.length || 0})`, icon: Briefcase },
            { id: 'applications', label: `Applications & Offers (${data?.applications.length || 0})`, icon: FileText },
            { id: 'team', label: `Internal Team & Roles (${data?.teamMembers.length || 0})`, icon: Users },
            { id: 'assignments', label: `Work Assignments (${data?.assignments.length || 0})`, icon: ClipboardList },
            { id: 'audit', label: `Permissions & Audit (${auditLogs.length})`, icon: History },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
                tab === t.id
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#0C1224] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* OPPORTUNITIES */}
      {tab === 'opportunities' && (
        <div className="grid gap-4 md:grid-cols-2">
          {(data?.opportunities || []).length === 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-700 bg-[#0C1224] p-10 text-center text-sm text-slate-400">
              No internal hiring opportunities created yet. Click “New Hiring Role” to publish your first position.
            </div>
          ) : (
            data!.opportunities.map((o) => (
              <div key={o.id} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-cyan-300">
                      {ENGAGEMENT_LABELS[o.engagementType]} · {o.status}
                    </span>
                    <h3 className="text-base font-bold text-white">{o.title}</h3>
                    <p className="text-xs text-slate-400">
                      {o.departmentName || 'General'} · {o.positionsFilled}/{o.positionsTotal} filled
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-300">
                    ₹{o.paymentAmountInr.toLocaleString('en-IN')} / {PAYMENT_TYPE_LABELS[o.paymentType]}
                  </span>
                </div>
                <p className="text-xs text-slate-300 line-clamp-2">{o.description}</p>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                  {data?.capabilities.manage_hiring && (
                    <>
                      <button
                        onClick={() => openEditOpp(o)}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                      >
                        Edit
                      </button>
                      {o.status !== 'published' && (
                        <button
                          onClick={() => handleToggleOppStatus(o, 'published')}
                          className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-semibold text-emerald-300"
                        >
                          Publish
                        </button>
                      )}
                      {o.status === 'published' && (
                        <button
                          onClick={() => handleToggleOppStatus(o, 'closed')}
                          className="rounded-lg bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-xs font-semibold text-amber-300"
                        >
                          Close
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          await deleteOpportunity(o.id);
                          showToast('Opportunity deleted.', 'success');
                          loadAll();
                        }}
                        className="ml-auto text-rose-400 hover:text-rose-300 p-1"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* APPLICATIONS & OFFERS */}
      {tab === 'applications' && (
        <div className="space-y-4">
          {(data?.applications || []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-[#0C1224] p-10 text-center text-sm text-slate-400">
              No student applications received yet.
            </div>
          ) : (
            data!.applications.map((app) => (
              <div key={app.id} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white">{app.studentName}</h3>
                    <p className="text-xs text-slate-400">
                      {app.studentEmail} · {app.studentBranch || 'Student'} · Applied to{' '}
                      <span className="text-cyan-300">{app.opportunityTitle}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={app.status}
                      onChange={async (e) => {
                        try {
                          await updateApplicationStatus(app.id, e.target.value as ApplicationStatus);
                          showToast('Application status updated.', 'success');
                          loadAll();
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
                        }
                      }}
                      className="rounded-lg border border-slate-700 bg-[#080B16] px-2.5 py-1 text-xs text-white"
                    >
                      {Object.entries(APPLICATION_STATUS_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setInterviewApp(app)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300"
                    >
                      <Calendar className="w-3 h-3" /> Interview
                    </button>
                    <button
                      onClick={() => {
                        setOfferApp(app);
                        setOfDeptId('');
                        setOfRoleId('');
                        setOfCustomRole('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-500/35 px-2.5 py-1 text-xs font-semibold text-emerald-200"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Issue Offer
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-300">{app.coverNote}</p>
                <div className="flex flex-wrap gap-3 text-xs">
                  {app.skillsSummary && <span className="text-slate-400">Skills: {app.skillsSummary}</span>}
                  {app.resumeUrl && (
                    <a href={app.resumeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan-300 hover:underline">
                      Resume <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {app.portfolioUrl && (
                    <a href={app.portfolioUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-amber-300 hover:underline">
                      Portfolio <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {app.offers && app.offers.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    {app.offers.map((of) => (
                      <div key={of.id} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-500/5 border border-emerald-500/20 rounded-lg px-3 py-1.5">
                        <span className="text-emerald-200">
                          Offer #{of.id}: ₹{of.compensationAmountInr.toLocaleString('en-IN')} ({of.compensationType}) — <strong>{of.status}</strong>
                        </span>
                        {of.status === 'sent' && (
                          <button
                            onClick={async () => {
                              await withdrawOffer(of.id);
                              showToast('Offer withdrawn.', 'success');
                              loadAll();
                            }}
                            className="text-rose-300 hover:underline"
                          >
                            Withdraw
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* INTERNAL TEAM & ROLES */}
      {tab === 'team' && (
        <div className="space-y-6">
          {data?.capabilities.manage_internal_team && (
            <div className="grid gap-4 lg:grid-cols-3">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await createDepartment({ name: newDeptName, description: '' });
                    setNewDeptName('');
                    showToast('Department added.', 'success');
                    loadAll();
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed.', 'error');
                  }
                }}
                className="rounded-2xl border border-slate-800 bg-[#0C1224] p-4 space-y-2"
              >
                <p className="text-xs font-bold text-white">Add Department</p>
                <div className="flex gap-2">
                  <input
                    required
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="e.g. Partnerships"
                    className="flex-1 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-1.5 text-xs text-white"
                  />
                  <button type="submit" className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-[#05101A]">
                    Add
                  </button>
                </div>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await createInternalRole({
                      title: newRoleTitle,
                      departmentId: newRoleDeptId ? Number(newRoleDeptId) : null,
                      description: '',
                    });
                    setNewRoleTitle('');
                    showToast('Custom internal role added.', 'success');
                    loadAll();
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed.', 'error');
                  }
                }}
                className="rounded-2xl border border-slate-800 bg-[#0C1224] p-4 space-y-2"
              >
                <p className="text-xs font-bold text-white">Add Custom Role</p>
                <div className="flex gap-2">
                  <input
                    required
                    value={newRoleTitle}
                    onChange={(e) => setNewRoleTitle(e.target.value)}
                    placeholder="e.g. Video Editor"
                    className="flex-1 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-1.5 text-xs text-white"
                  />
                  <select
                    value={newRoleDeptId}
                    onChange={(e) => setNewRoleDeptId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#080B16] px-2 py-1.5 text-xs text-white"
                  >
                    <option value="">Dept</option>
                    {data.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-[#05101A]">
                    Add
                  </button>
                </div>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!addMemberUid) return;
                  try {
                    await addInternalTeamMember({
                      userUid: addMemberUid,
                      departmentId: addMemberDeptId ? Number(addMemberDeptId) : null,
                      roleId: addMemberRoleId ? Number(addMemberRoleId) : null,
                      customRoleTitle: '',
                      managerUid: '',
                    });
                    setAddMemberUid('');
                    showToast('Team member activated.', 'success');
                    loadAll();
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed.', 'error');
                  }
                }}
                className="rounded-2xl border border-slate-800 bg-[#0C1224] p-4 space-y-2"
              >
                <p className="text-xs font-bold text-white">Assign Existing Student</p>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={addMemberUid}
                    onChange={(e) => setAddMemberUid(e.target.value)}
                    className="flex-1 min-w-[120px] rounded-lg border border-slate-700 bg-[#080B16] px-2 py-1.5 text-xs text-white"
                  >
                    <option value="">Select user</option>
                    {data.users.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({u.email})
                      </option>
                    ))}
                  </select>
                  <select
                    value={addMemberRoleId}
                    onChange={(e) => setAddMemberRoleId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#080B16] px-2 py-1.5 text-xs text-white"
                  >
                    <option value="">Role</option>
                    {data.roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={addMemberDeptId}
                    onChange={(e) => setAddMemberDeptId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#080B16] px-2 py-1.5 text-xs text-white"
                  >
                    <option value="">Dept</option>
                    {data.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="rounded-lg bg-[#FF9933] px-3 py-1.5 text-xs font-bold text-[#080B16]">
                    Add
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Team Table */}
          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                {(data?.teamMembers || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No internal team members yet. Members join automatically when accepting a written offer.
                    </td>
                  </tr>
                ) : (
                  data!.teamMembers.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{m.displayName}</p>
                        <p className="text-[11px] text-slate-400">{m.email}</p>
                      </td>
                      <td className="px-4 py-3">{m.roleTitle}</td>
                      <td className="px-4 py-3 text-cyan-300">{m.departmentName || '—'}</td>
                      <td className="px-4 py-3 capitalize">
                        <span className={m.status === 'active' ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
                          {m.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {data?.capabilities.manage_internal_team && (
                          <button
                            onClick={async () => {
                              const next = m.status === 'active' ? 'inactive' : 'active';
                              await updateInternalTeamMember(m.id, { status: next });
                              showToast(`Team member marked ${next}.`, 'success');
                              loadAll();
                            }}
                            className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] hover:bg-slate-800"
                          >
                            {m.status === 'active' ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-4 space-y-2">
            <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Active Roles ({data?.roles.length || 0}) & Departments ({data?.departments.length || 0})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(data?.roles || []).map((r) => (
                <span key={r.id} className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-200">
                  {r.title}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WORK ASSIGNMENTS & REVIEWS */}
      {tab === 'assignments' && (
        <div className="space-y-6">
          {data?.capabilities.assign_internal_work && (
            <form onSubmit={handleCreateAssignment} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Assign Work to Team Member</h3>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <select
                  required
                  value={asMemberId}
                  onChange={(e) => setAsMemberId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white"
                >
                  <option value="">Select Team Member</option>
                  {data.teamMembers
                    .filter((m) => m.status === 'active')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} ({m.roleTitle})
                      </option>
                    ))}
                </select>
                <input
                  required
                  value={asProject}
                  onChange={(e) => setAsProject(e.target.value)}
                  placeholder="Project / Stream Name"
                  className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white"
                />
                <input
                  required
                  value={asTitle}
                  onChange={(e) => setAsTitle(e.target.value)}
                  placeholder="Task Title"
                  className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white"
                />
                <input
                  value={asDeadline}
                  onChange={(e) => setAsDeadline(e.target.value)}
                  type="date"
                  className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white"
                />
                <input
                  type="number"
                  min={0}
                  value={asPayAmt}
                  onChange={(e) => setAsPayAmt(e.target.value)}
                  placeholder="Payment (INR, optional)"
                  className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white"
                />
                <div className="flex gap-2">
                  <select
                    value={asPayType}
                    onChange={(e) => setAsPayType(e.target.value as PaymentType)}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#080B16] px-2 py-2 text-white"
                  >
                    <option value="fixed">Fixed</option>
                    <option value="milestone">Milestone</option>
                    <option value="hourly">Hourly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                  <select
                    value={asPriority}
                    onChange={(e) => setAsPriority(e.target.value as 'low' | 'normal' | 'high' | 'urgent')}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#080B16] px-2 py-2 text-white"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <textarea
                  value={asDesc}
                  onChange={(e) => setAsDesc(e.target.value)}
                  rows={2}
                  placeholder="Task instructions..."
                  className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white"
                />
                <input
                  value={asDeliverables}
                  onChange={(e) => setAsDeliverables(e.target.value)}
                  placeholder="Expected deliverables..."
                  className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white"
                />
              </div>
              <button type="submit" className="rounded-xl bg-[#FF9933] px-4 py-2 text-xs font-bold text-[#080B16]">
                Assign Task
              </button>
            </form>
          )}

          <div className="space-y-3">
            {(data?.assignments || []).map((a) => (
              <div key={a.id} className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-cyan-300 font-semibold">{a.projectName} · {a.priority.toUpperCase()}</p>
                    <h4 className="text-base font-bold text-white">{a.title}</h4>
                    <p className="text-xs text-slate-400">
                      Assigned to <strong className="text-slate-200">{a.assigneeName}</strong> · Due: {a.deadline || 'TBD'}
                      {a.paymentAmountInr > 0 && ` · ₹${a.paymentAmountInr.toLocaleString('en-IN')}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold capitalize px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white">
                      {a.status.replace(/_/g, ' ')}
                    </span>
                    {data?.capabilities.assign_internal_work && a.status !== 'approved' && (
                      <button
                        onClick={() => {
                          setReviewTask(a);
                          setRvDecision('approved');
                          setRvFeedback('');
                        }}
                        className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-xs font-semibold text-emerald-200"
                      >
                        Review Work
                      </button>
                    )}
                  </div>
                </div>
                {a.submissions.length > 0 && (
                  <div className="rounded-xl bg-black/25 border border-slate-800 p-3 text-xs text-slate-300">
                    <p className="font-semibold text-amber-300">Latest Submission:</p>
                    <p className="mt-0.5">{a.submissions[0].summary}</p>
                    {a.submissions[0].deliverableUrl && (
                      <a href={a.submissions[0].deliverableUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan-300 hover:underline mt-1">
                        Open Deliverable <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PERMISSIONS & AUDIT */}
      {tab === 'audit' && (
        <div className="space-y-6">
          {isSuperAdmin && (
            <div className="rounded-2xl border border-slate-800 bg-[#0C1224] p-5 space-y-3 overflow-x-auto">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#FF9933]" />
                <h3 className="text-sm font-bold text-white">Separated Hiring & Payment Permissions (Super Admin Only)</h3>
              </div>
              <p className="text-xs text-slate-400">
                Toggle granular per-user overrides. Keep hiring (`HR Admin`) and payment approval (`Finance Admin`) strictly separated.
              </p>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 px-2 text-center">Hiring</th>
                    <th className="py-2 px-2 text-center">Apps/Offers</th>
                    <th className="py-2 px-2 text-center">Team</th>
                    <th className="py-2 px-2 text-center">Assign Work</th>
                    <th className="py-2 px-2 text-center">Payroll</th>
                    <th className="py-2 px-2 text-center text-emerald-300">Approve Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {permUsers.slice(0, 40).map((u) => {
                    const ov = permOverrides.find((p) => p.userUid === u.uid);
                    return (
                      <tr key={u.uid}>
                        <td className="py-2 pr-3">
                          <p className="font-semibold text-white">{u.displayName}</p>
                          <p className="text-[10px] text-slate-400">{u.email} · {u.roleKey}</p>
                        </td>
                        {(
                          [
                            'canManageHiring',
                            'canReviewApplications',
                            'canManageTeam',
                            'canAssignWork',
                            'canManagePayroll',
                            'canApprovePayments',
                          ] as const
                        ).map((f) => (
                          <td key={f} className="py-2 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(ov?.[f])}
                              onChange={() => togglePerm(u.uid, f)}
                              className="accent-cyan-400"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-[#0C1224] divide-y divide-slate-800/70">
            <div className="px-5 py-3">
              <h3 className="text-sm font-bold text-white">Workforce Audit Trail ({auditLogs.length})</h3>
            </div>
            {auditLogs.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-400">No workforce actions recorded yet.</p>
            ) : (
              auditLogs.slice(0, 60).map((lg) => (
                <div key={lg.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono text-[10px] text-cyan-300 mr-2">{lg.action}</span>
                    <span className="text-slate-200">{lg.summary}</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {lg.actorName || lg.actorEmail} · {new Date(lg.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* OPPORTUNITY CREATE/EDIT MODAL */}
      {oppOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-cyan-500/30 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">{editingOppId ? 'Edit Hiring Opportunity' : 'New Internal Hiring Opportunity'}</h3>
              <button onClick={() => setOppOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveOpp} className="grid sm:grid-cols-2 gap-3 text-xs">
              <input required value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} placeholder="Job Title (e.g. Frontend Web Developer)" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <select value={oppDeptId} onChange={(e) => setOppDeptId(e.target.value)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="">Select Department</option>
                {data?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={oppRoleId} onChange={(e) => setOppRoleId(e.target.value)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="">Select Role</option>
                {data?.roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
              <textarea required rows={3} value={oppDesc} onChange={(e) => setOppDesc(e.target.value)} placeholder="Role description..." className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <textarea rows={3} value={oppResp} onChange={(e) => setOppResp(e.target.value)} placeholder="Key responsibilities..." className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={oppSkills} onChange={(e) => setOppSkills(e.target.value)} placeholder="Required skills (comma-separated)" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <select value={oppEngType} onChange={(e) => setOppEngType(e.target.value as EngagementType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="internship">Internship</option>
                <option value="employment">Employment</option>
                <option value="freelance">Freelance</option>
                <option value="project_contract">Project Contract</option>
              </select>
              <select value={oppStatus} onChange={(e) => setOppStatus(e.target.value as OpportunityStatus)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="closed">Closed</option>
              </select>
              <input type="number" min={0} value={oppPayAmt} onChange={(e) => setOppPayAmt(e.target.value)} placeholder="Payment Amount (INR)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <select value={oppPayType} onChange={(e) => setOppPayType(e.target.value as PaymentType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="monthly">Monthly</option>
                <option value="fixed">Fixed</option>
                <option value="milestone">Milestone</option>
                <option value="hourly">Hourly</option>
              </select>
              <input type="number" min={1} value={oppPositions} onChange={(e) => setOppPositions(e.target.value)} placeholder="Positions" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input type="number" min={16} max={25} value={oppMinAge} onChange={(e) => setOppMinAge(e.target.value)} placeholder="Min Age (default 18)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={oppHours} onChange={(e) => setOppHours(e.target.value)} placeholder="Working Hours (e.g. 10-15 hrs/wk)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={oppDuration} onChange={(e) => setOppDuration(e.target.value)} placeholder="Duration (e.g. 3 months)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={oppElig} onChange={(e) => setOppElig(e.target.value)} placeholder="Eligibility criteria" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input type="date" value={oppDeadline} onChange={(e) => setOppDeadline(e.target.value)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={oppPayTerms} onChange={(e) => setOppPayTerms(e.target.value)} placeholder="Payment terms note (optional)" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOppOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300">Cancel</button>
                <button type="submit" className="rounded-lg bg-[#FF9933] px-5 py-2 font-bold text-[#080B16]">Save Role</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INTERVIEW MODAL */}
      {interviewApp && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Schedule Interview — {interviewApp.studentName}</h3>
              <button onClick={() => setInterviewApp(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleScheduleInterview} className="space-y-3 text-xs">
              <input required type="datetime-local" value={ivDate} onChange={(e) => setIvDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <select value={ivMode} onChange={(e) => setIvMode(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="online">Online</option>
                <option value="in_person">In Person</option>
                <option value="phone">Phone</option>
              </select>
              <input type="url" value={ivLink} onChange={(e) => setIvLink(e.target.value)} placeholder="Meeting link (optional)" className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <textarea rows={2} value={ivNotes} onChange={(e) => setIvNotes(e.target.value)} placeholder="Notes for candidate..." className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setInterviewApp(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300">Cancel</button>
                <button type="submit" className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-[#080B16]">Schedule</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WRITTEN OFFER MODAL */}
      {offerApp && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-emerald-500/30 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Issue Written Offer — {offerApp.studentName}</h3>
              <button onClick={() => setOfferApp(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleIssueOffer} className="grid sm:grid-cols-2 gap-3 text-xs">
              <select value={ofDeptId} onChange={(e) => setOfDeptId(e.target.value)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="">Default Department</option>
                {data?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={ofRoleId} onChange={(e) => setOfRoleId(e.target.value)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="">Default Role</option>
                {data?.roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
              <input value={ofCustomRole} onChange={(e) => setOfCustomRole(e.target.value)} placeholder="Custom role title (optional)" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <select value={ofEngType} onChange={(e) => setOfEngType(e.target.value as EngagementType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="internship">Internship</option>
                <option value="employment">Employment</option>
                <option value="freelance">Freelance</option>
                <option value="project_contract">Project Contract</option>
              </select>
              <select value={ofPayType} onChange={(e) => setOfPayType(e.target.value as PaymentType)} className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="monthly">Monthly</option>
                <option value="fixed">Fixed</option>
                <option value="milestone">Milestone</option>
                <option value="hourly">Hourly</option>
              </select>
              <input type="number" min={0} value={ofPayAmt} onChange={(e) => setOfPayAmt(e.target.value)} placeholder="Amount (INR)" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={ofHours} onChange={(e) => setOfHours(e.target.value)} placeholder="Working hours" className="rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <input value={ofDuration} onChange={(e) => setOfDuration(e.target.value)} placeholder="Duration" className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <textarea rows={3} value={ofTerms} onChange={(e) => setOfTerms(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setOfferApp(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300">Cancel</button>
                <button type="submit" className="rounded-lg bg-emerald-500 px-5 py-2 font-bold text-[#05101A]">Send Written Offer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WORK REVIEW MODAL */}
      {reviewTask && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-cyan-500/30 bg-[#0B1224] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Review — {reviewTask.title}</h3>
              <button onClick={() => setReviewTask(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleReviewSubmit} className="space-y-3 text-xs">
              <select value={rvDecision} onChange={(e) => setRvDecision(e.target.value as 'approved' | 'revision_requested' | 'rejected')} className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white">
                <option value="approved">Approve Work (queues Pending Approval payment if applicable)</option>
                <option value="revision_requested">Request Revisions</option>
                <option value="rejected">Reject Deliverable</option>
              </select>
              <textarea required rows={3} value={rvFeedback} onChange={(e) => setRvFeedback(e.target.value)} placeholder="Actionable review feedback..." className="w-full rounded-lg border border-slate-700 bg-[#080B16] px-3 py-2 text-white" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReviewTask(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300">Cancel</button>
                <button type="submit" className="rounded-lg bg-cyan-500 px-5 py-2 font-bold text-[#05101A]">Submit Review</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
