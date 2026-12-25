import { Router } from 'express';
import {
  createAdCampaign,
  createBusinessTransaction,
  createPartnerCollege,
  createPartnerCompany,
  createPartnerOpportunity,
  createSponsor,
  createSponsorAgreement,
  deleteAdCampaign,
  deletePartnerCollege,
  deletePartnerCompany,
  deletePartnerOpportunity,
  deleteSponsor,
  deleteSponsorAgreement,
  getFinancialSummary,
  listAdCampaigns,
  listOpportunityApplications,
  listPartnerColleges,
  listPartnerCompanies,
  listPartnerOpportunities,
  listSponsorAgreements,
  listSponsors,
  listTransactionsByCategory,
  submitOpportunityApplication,
  trackAdMetric,
  updateAdCampaign,
  updateApplicationStatus,
  updatePartnerCollege,
  updatePartnerCompany,
  updatePartnerOpportunity,
  updateSponsor,
  updateSponsorAgreementStatus,
  updateTransactionVerification,
} from '../db/businessService.ts';
import type { NavarasPermission } from '../db/permissions.ts';
import { writeAuditLog } from '../db/service.ts';
import {
  requireAnyPermission,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../middleware/auth.ts';

export const businessRouter = Router();

function parseId(raw: unknown): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ==================== PUBLIC BUSINESS HUB (FREE STUDENT ACCESS) ====================

businessRouter.get('/business/public', async (_req, res) => {
  try {
    const [sponsorList, companyList, oppList, collegeList, bannerList] = await Promise.all([
      listSponsors(true),
      listPartnerCompanies(true),
      listPartnerOpportunities(true),
      listPartnerColleges(true),
      listAdCampaigns('business_hub_top'),
    ]);
    res.json({
      sponsors: sponsorList,
      companies: companyList,
      opportunities: oppList,
      colleges: collegeList,
      banners: bannerList,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load business hub.' });
  }
});

businessRouter.get('/business/ads/active', async (req, res) => {
  try {
    const placement = typeof req.query.placement === 'string' ? req.query.placement : 'business_hub_top';
    const banners = await listAdCampaigns(placement);
    res.json({ banners });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load campaigns.' });
  }
});

businessRouter.post('/business/ads/:id/impression', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid campaign ID.' });
    return;
  }
  try {
    const ok = await trackAdMetric(id, 'impression');
    res.json({ ok });
  } catch {
    res.status(500).json({ error: 'Failed to track impression.' });
  }
});

businessRouter.post('/business/ads/:id/click', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid campaign ID.' });
    return;
  }
  try {
    const ok = await trackAdMetric(id, 'click');
    res.json({ ok });
  } catch {
    res.status(500).json({ error: 'Failed to track click.' });
  }
});

// Free student application / referral submission to verified partner opportunity
businessRouter.post('/business/opportunities/:id/apply', requireAuth, async (req: AuthRequest, res) => {
  const oppId = parseId(req.params.id);
  if (!oppId) {
    res.status(400).json({ error: 'Invalid opportunity ID.' });
    return;
  }
  try {
    const application = await submitOpportunityApplication(
      oppId,
      {
        uid: req.platformUser!.uid,
        email: req.platformUser!.email,
        name: req.platformUser!.displayName,
      },
      (req.body || {}) as Record<string, unknown>
    );
    res.status(201).json({ application });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not submit application.' });
  }
});

// ==================== 1. ADMIN: SPONSORSHIP MANAGEMENT ====================

businessRouter.get(
  '/admin/business/sponsors',
  requireAuth,
  requirePermission('manage_sponsorships'),
  async (_req, res) => {
    try {
      const [sponsorList, agreementList, transactions] = await Promise.all([
        listSponsors(false),
        listSponsorAgreements(),
        listTransactionsByCategory('sponsorship'),
      ]);
      res.json({ sponsors: sponsorList, agreements: agreementList, transactions });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load sponsors.' });
    }
  }
);

businessRouter.post(
  '/admin/business/sponsors',
  requireAuth,
  requirePermission('manage_sponsorships'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const sponsor = await createSponsor((req.body || {}) as Record<string, unknown>, actor.uid);
      await writeAuditLog({
        action: 'CREATE_SPONSOR',
        entityType: 'sponsor',
        entityId: String(sponsor.id),
        summary: `Added sponsor ${sponsor.name} (${sponsor.packageTier})`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });
      res.status(201).json({ sponsor });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create sponsor.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/sponsors/:id',
  requireAuth,
  requirePermission('manage_sponsorships'),
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid sponsor ID.' });
      return;
    }
    try {
      const sponsor = await updateSponsor(id, (req.body || {}) as Record<string, unknown>);
      if (!sponsor) {
        res.status(404).json({ error: 'Sponsor not found.' });
        return;
      }
      res.json({ sponsor });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update sponsor.' });
    }
  }
);

businessRouter.delete(
  '/admin/business/sponsors/:id',
  requireAuth,
  requirePermission('manage_sponsorships'),
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid sponsor ID.' });
      return;
    }
    try {
      const actor = req.platformUser!;
      const deleted = await deleteSponsor(id);
      if (!deleted) {
        res.status(404).json({ error: 'Sponsor not found.' });
        return;
      }
      await writeAuditLog({
        action: 'DELETE_SPONSOR',
        entityType: 'sponsor',
        entityId: String(id),
        summary: `Deleted sponsor ${deleted.name}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete sponsor.' });
    }
  }
);

businessRouter.post(
  '/admin/business/agreements',
  requireAuth,
  requirePermission('manage_sponsorships'),
  async (req: AuthRequest, res) => {
    try {
      const agreement = await createSponsorAgreement(
        (req.body || {}) as Record<string, unknown>,
        req.platformUser!.uid
      );
      res.status(201).json({ agreement });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to add agreement.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/agreements/:id',
  requireAuth,
  requirePermission('manage_sponsorships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid agreement ID.' });
      return;
    }
    try {
      const agreement = await updateSponsorAgreementStatus(id, req.body?.status);
      if (!agreement) {
        res.status(404).json({ error: 'Agreement not found.' });
        return;
      }
      res.json({ agreement });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update agreement.' });
    }
  }
);

businessRouter.delete(
  '/admin/business/agreements/:id',
  requireAuth,
  requirePermission('manage_sponsorships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid agreement ID.' });
      return;
    }
    try {
      await deleteSponsorAgreement(id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete agreement.' });
    }
  }
);

// ==================== 2. ADMIN: INTERNSHIP & JOB PARTNERSHIPS ====================

businessRouter.get(
  '/admin/business/jobs-hub',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (_req, res) => {
    try {
      const [companies, opportunities, applications] = await Promise.all([
        listPartnerCompanies(false),
        listPartnerOpportunities(false),
        listOpportunityApplications(),
      ]);
      res.json({ companies, opportunities, applications });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load job partnerships.' });
    }
  }
);

businessRouter.post(
  '/admin/business/companies',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const company = await createPartnerCompany((req.body || {}) as Record<string, unknown>, actor.uid);
      await writeAuditLog({
        action: 'CREATE_PARTNER_COMPANY',
        entityType: 'partner_company',
        entityId: String(company.id),
        summary: `Added hiring partner ${company.name}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });
      res.status(201).json({ company });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create company.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/companies/:id',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid company ID.' });
      return;
    }
    try {
      const company = await updatePartnerCompany(id, (req.body || {}) as Record<string, unknown>);
      if (!company) {
        res.status(404).json({ error: 'Company not found.' });
        return;
      }
      res.json({ company });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update company.' });
    }
  }
);

businessRouter.delete(
  '/admin/business/companies/:id',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid company ID.' });
      return;
    }
    try {
      await deletePartnerCompany(id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete company.' });
    }
  }
);

businessRouter.post(
  '/admin/business/opportunities',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (req: AuthRequest, res) => {
    try {
      const opportunity = await createPartnerOpportunity(
        (req.body || {}) as Record<string, unknown>,
        req.platformUser!.uid
      );
      res.status(201).json({ opportunity });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create opportunity.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/opportunities/:id',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }
    try {
      const opportunity = await updatePartnerOpportunity(id, (req.body || {}) as Record<string, unknown>);
      if (!opportunity) {
        res.status(404).json({ error: 'Opportunity not found.' });
        return;
      }
      res.json({ opportunity });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update opportunity.' });
    }
  }
);

businessRouter.delete(
  '/admin/business/opportunities/:id',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }
    try {
      await deletePartnerOpportunity(id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete opportunity.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/applications/:id',
  requireAuth,
  requirePermission('manage_job_partnerships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }
    try {
      const application = await updateApplicationStatus(id, req.body?.status);
      if (!application) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      res.json({ application });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update application.' });
    }
  }
);

// ==================== 3. ADMIN: COLLEGE PARTNERSHIPS ====================

businessRouter.get(
  '/admin/business/colleges',
  requireAuth,
  requirePermission('manage_college_partnerships'),
  async (_req, res) => {
    try {
      const colleges = await listPartnerColleges(false);
      res.json({ colleges });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load colleges.' });
    }
  }
);

businessRouter.post(
  '/admin/business/colleges',
  requireAuth,
  requirePermission('manage_college_partnerships'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const college = await createPartnerCollege((req.body || {}) as Record<string, unknown>, actor.uid);
      await writeAuditLog({
        action: 'CREATE_PARTNER_COLLEGE',
        entityType: 'partner_college',
        entityId: String(college.id),
        summary: `Registered partner college ${college.name} (${college.chapterName || 'Chapter'})`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });
      res.status(201).json({ college });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to register college.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/colleges/:id',
  requireAuth,
  requirePermission('manage_college_partnerships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid college ID.' });
      return;
    }
    try {
      const college = await updatePartnerCollege(id, (req.body || {}) as Record<string, unknown>);
      if (!college) {
        res.status(404).json({ error: 'College not found.' });
        return;
      }
      res.json({ college });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update college.' });
    }
  }
);

businessRouter.delete(
  '/admin/business/colleges/:id',
  requireAuth,
  requirePermission('manage_college_partnerships'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid college ID.' });
      return;
    }
    try {
      await deletePartnerCollege(id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete college.' });
    }
  }
);

// ==================== 4. ADMIN: ADVERTISING & PROMOTIONS ====================

businessRouter.get(
  '/admin/business/ads',
  requireAuth,
  requirePermission('manage_advertising'),
  async (_req, res) => {
    try {
      const [campaigns, transactions] = await Promise.all([
        listAdCampaigns(),
        listTransactionsByCategory('advertising'),
      ]);
      const verifiedRevenueInr = transactions
        .filter((t) => t.paymentStatus === 'verified')
        .reduce((sum, t) => sum + t.amountInr, 0);
      const pendingRevenueInr = transactions
        .filter((t) => t.paymentStatus === 'pending')
        .reduce((sum, t) => sum + t.amountInr, 0);
      res.json({ campaigns, verifiedRevenueInr, pendingRevenueInr, transactions });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load ad campaigns.' });
    }
  }
);

businessRouter.post(
  '/admin/business/ads',
  requireAuth,
  requirePermission('manage_advertising'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const campaign = await createAdCampaign((req.body || {}) as Record<string, unknown>, actor.uid);
      await writeAuditLog({
        action: 'CREATE_AD_CAMPAIGN',
        entityType: 'ad_campaign',
        entityId: String(campaign.id),
        summary: `Created campaign "${campaign.title}" for ${campaign.advertiserName}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });
      res.status(201).json({ campaign });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create campaign.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/ads/:id',
  requireAuth,
  requirePermission('manage_advertising'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid campaign ID.' });
      return;
    }
    try {
      const campaign = await updateAdCampaign(id, (req.body || {}) as Record<string, unknown>);
      if (!campaign) {
        res.status(404).json({ error: 'Campaign not found.' });
        return;
      }
      res.json({ campaign });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to update campaign.' });
    }
  }
);

businessRouter.delete(
  '/admin/business/ads/:id',
  requireAuth,
  requirePermission('manage_advertising'),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid campaign ID.' });
      return;
    }
    try {
      await deleteAdCampaign(id);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete campaign.' });
    }
  }
);

// ==================== FINANCIAL DASHBOARD & VERIFIED TRANSACTIONS ====================

businessRouter.get(
  '/admin/business/finance',
  requireAuth,
  requirePermission('manage_finance'),
  async (_req, res) => {
    try {
      const summary = await getFinancialSummary();
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load financial dashboard.' });
    }
  }
);

businessRouter.post(
  '/admin/business/transactions',
  requireAuth,
  requireAnyPermission([
    'manage_finance',
    'manage_sponsorships',
    'manage_job_partnerships',
    'manage_college_partnerships',
    'manage_advertising',
  ]),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const body = (req.body || {}) as Record<string, unknown>;
      const cat = String(body.category || '');
      const requiredByCat: Record<string, NavarasPermission> = {
        sponsorship: 'manage_sponsorships',
        job_partnership: 'manage_job_partnerships',
        college_partnership: 'manage_college_partnerships',
        advertising: 'manage_advertising',
      };
      const catPerm = requiredByCat[cat];
      if (!catPerm) {
        res.status(400).json({ error: 'Invalid transaction category.' });
        return;
      }
      const isSuper = actor.roleKey === 'super_admin';
      const perms = new Set(actor.permissions || []);
      if (!isSuper && !perms.has('manage_finance') && !perms.has(catPerm)) {
        res.status(403).json({ error: 'You do not have permission to record transactions for this business module.' });
        return;
      }
      const transaction = await createBusinessTransaction(body, actor.uid);
      await writeAuditLog({
        action: 'RECORD_BUSINESS_TX',
        entityType: 'business_transaction',
        entityId: String(transaction.id),
        summary: `Recorded pending ${transaction.category} payment of INR ${transaction.amountInr} for ${transaction.entityName}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
      });
      res.status(201).json({ transaction });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to record transaction.' });
    }
  }
);

businessRouter.patch(
  '/admin/business/transactions/:id/status',
  requireAuth,
  requirePermission('manage_finance'),
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid transaction ID.' });
      return;
    }
    try {
      const actor = req.platformUser!;
      const transaction = await updateTransactionVerification(id, req.body?.paymentStatus, actor.uid);
      if (!transaction) {
        res.status(404).json({ error: 'Transaction not found.' });
        return;
      }
      await writeAuditLog({
        action: 'VERIFY_BUSINESS_TX',
        entityType: 'business_transaction',
        entityId: String(transaction.id),
        summary: `Marked payment #${transaction.id} (${transaction.entityName}, INR ${transaction.amountInr}) as ${transaction.paymentStatus}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
        nextValue: transaction.paymentStatus,
      });
      res.json({ transaction });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to verify payment.' });
    }
  }
);
