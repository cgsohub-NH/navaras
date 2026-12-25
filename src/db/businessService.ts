import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adCampaigns,
  businessTransactions,
  opportunityApplications,
  partnerColleges,
  partnerCompanies,
  partnerOpportunities,
  sponsors,
  sponsorshipAgreements,
} from './schema.ts';

/** Allow only http:, https:, or root-relative paths — prevents javascript:/data: URL injection */
export function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed.slice(0, 500);
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString().slice(0, 500);
    }
    return '';
  } catch {
    return '';
  }
}

export function cleanText(raw: unknown, max = 200): string {
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

export function cleanAmount(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(100_000_000, Math.round(n));
}

export function cleanInt(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(1_000_000, Math.round(n));
}

// ==================== 1. SPONSORSHIP MANAGEMENT ====================

export async function listSponsors(publicOnly = false) {
  if (publicOnly) {
    return db
      .select({
        id: sponsors.id,
        name: sponsors.name,
        packageTier: sponsors.packageTier,
        industry: sponsors.industry,
        websiteUrl: sponsors.websiteUrl,
        logoUrl: sponsors.logoUrl,
        bannerUrl: sponsors.bannerUrl,
        startDate: sponsors.startDate,
        endDate: sponsors.endDate,
      })
      .from(sponsors)
      .where(eq(sponsors.status, 'active'))
      .orderBy(desc(sponsors.createdAt));
  }
  return db.select().from(sponsors).orderBy(desc(sponsors.createdAt));
}

export async function createSponsor(input: Record<string, unknown>, actorUid: string) {
  const name = cleanText(input.name, 140);
  if (name.length < 2) throw new Error('Sponsor name is required.');
  const tier = ['Title', 'Platinum', 'Gold', 'Silver', 'Partner'].includes(String(input.packageTier))
    ? String(input.packageTier)
    : 'Silver';
  const status = ['active', 'negotiating', 'expired', 'archived'].includes(String(input.status))
    ? String(input.status)
    : 'active';
  const paymentStatus = ['pending', 'verified', 'overdue', 'cancelled'].includes(String(input.paymentStatus))
    ? String(input.paymentStatus)
    : 'pending';

  const [row] = await db
    .insert(sponsors)
    .values({
      name,
      packageTier: tier,
      industry: cleanText(input.industry, 100),
      contactName: cleanText(input.contactName, 120),
      contactEmail: cleanText(input.contactEmail, 160),
      websiteUrl: sanitizeHttpUrl(input.websiteUrl),
      logoUrl: sanitizeHttpUrl(input.logoUrl),
      bannerUrl: sanitizeHttpUrl(input.bannerUrl),
      amountInr: cleanAmount(input.amountInr),
      paymentStatus,
      status,
      startDate: cleanText(input.startDate, 30),
      endDate: cleanText(input.endDate, 30),
      notes: cleanText(input.notes, 800),
      createdByUid: actorUid,
    })
    .returning();
  return row;
}

export async function updateSponsor(id: number, input: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) patch.name = cleanText(input.name, 140);
  if (['Title', 'Platinum', 'Gold', 'Silver', 'Partner'].includes(String(input.packageTier))) {
    patch.packageTier = String(input.packageTier);
  }
  if (input.industry !== undefined) patch.industry = cleanText(input.industry, 100);
  if (input.contactName !== undefined) patch.contactName = cleanText(input.contactName, 120);
  if (input.contactEmail !== undefined) patch.contactEmail = cleanText(input.contactEmail, 160);
  if (input.websiteUrl !== undefined) patch.websiteUrl = sanitizeHttpUrl(input.websiteUrl);
  if (input.logoUrl !== undefined) patch.logoUrl = sanitizeHttpUrl(input.logoUrl);
  if (input.bannerUrl !== undefined) patch.bannerUrl = sanitizeHttpUrl(input.bannerUrl);
  if (input.amountInr !== undefined) patch.amountInr = cleanAmount(input.amountInr);
  if (['pending', 'verified', 'overdue', 'cancelled'].includes(String(input.paymentStatus))) {
    patch.paymentStatus = String(input.paymentStatus);
  }
  if (['active', 'negotiating', 'expired', 'archived'].includes(String(input.status))) {
    patch.status = String(input.status);
  }
  if (input.startDate !== undefined) patch.startDate = cleanText(input.startDate, 30);
  if (input.endDate !== undefined) patch.endDate = cleanText(input.endDate, 30);
  if (input.notes !== undefined) patch.notes = cleanText(input.notes, 800);

  const [row] = await db.update(sponsors).set(patch).where(eq(sponsors.id, id)).returning();
  return row || null;
}

export async function deleteSponsor(id: number) {
  await db.delete(sponsorshipAgreements).where(eq(sponsorshipAgreements.sponsorId, id));
  const [row] = await db.delete(sponsors).where(eq(sponsors.id, id)).returning();
  return row || null;
}

export async function listSponsorAgreements() {
  return db.select().from(sponsorshipAgreements).orderBy(desc(sponsorshipAgreements.createdAt));
}

export async function createSponsorAgreement(input: Record<string, unknown>, actorUid: string) {
  const sponsorId = Number(input.sponsorId);
  const title = cleanText(input.title, 160);
  if (!Number.isInteger(sponsorId) || sponsorId <= 0 || title.length < 2) {
    throw new Error('Valid sponsor and agreement title are required.');
  }
  const status = ['draft', 'signed', 'expired'].includes(String(input.status))
    ? String(input.status)
    : 'draft';

  const [row] = await db
    .insert(sponsorshipAgreements)
    .values({
      sponsorId,
      title,
      referenceCode: cleanText(input.referenceCode, 60),
      agreementUrl: sanitizeHttpUrl(input.agreementUrl),
      signedDate: cleanText(input.signedDate, 30),
      validUntil: cleanText(input.validUntil, 30),
      status,
      deliverables: cleanText(input.deliverables, 1000),
      createdByUid: actorUid,
    })
    .returning();
  return row;
}

export async function updateSponsorAgreementStatus(id: number, statusRaw: unknown) {
  const status = ['draft', 'signed', 'expired'].includes(String(statusRaw)) ? String(statusRaw) : 'draft';
  const [row] = await db
    .update(sponsorshipAgreements)
    .set({ status })
    .where(eq(sponsorshipAgreements.id, id))
    .returning();
  return row || null;
}

export async function deleteSponsorAgreement(id: number) {
  const [row] = await db.delete(sponsorshipAgreements).where(eq(sponsorshipAgreements.id, id)).returning();
  return row || null;
}

// ==================== 2. INTERNSHIP & JOB PARTNERSHIPS ====================

export async function listPartnerCompanies(publicOnly = false) {
  if (publicOnly) {
    return db
      .select({
        id: partnerCompanies.id,
        name: partnerCompanies.name,
        industry: partnerCompanies.industry,
        websiteUrl: partnerCompanies.websiteUrl,
        logoUrl: partnerCompanies.logoUrl,
        partnershipTier: partnerCompanies.partnershipTier,
        description: partnerCompanies.description,
        verified: partnerCompanies.verified,
      })
      .from(partnerCompanies)
      .where(and(eq(partnerCompanies.verified, true), eq(partnerCompanies.partnershipStatus, 'active')))
      .orderBy(desc(partnerCompanies.createdAt));
  }
  return db.select().from(partnerCompanies).orderBy(desc(partnerCompanies.createdAt));
}

export async function createPartnerCompany(input: Record<string, unknown>, actorUid: string) {
  const name = cleanText(input.name, 140);
  if (name.length < 2) throw new Error('Company name is required.');
  const tier = ['Enterprise', 'Hiring Partner', 'Standard'].includes(String(input.partnershipTier))
    ? String(input.partnershipTier)
    : 'Standard';
  const status = ['pending', 'active', 'paused', 'ended'].includes(String(input.partnershipStatus))
    ? String(input.partnershipStatus)
    : 'pending';

  const [row] = await db
    .insert(partnerCompanies)
    .values({
      name,
      industry: cleanText(input.industry, 100),
      websiteUrl: sanitizeHttpUrl(input.websiteUrl),
      logoUrl: sanitizeHttpUrl(input.logoUrl),
      contactName: cleanText(input.contactName, 120),
      contactEmail: cleanText(input.contactEmail, 160),
      partnershipTier: tier,
      partnershipStatus: status,
      partnershipFeeInr: cleanAmount(input.partnershipFeeInr),
      verified: Boolean(input.verified),
      description: cleanText(input.description, 800),
      createdByUid: actorUid,
    })
    .returning();
  return row;
}

export async function updatePartnerCompany(id: number, input: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) patch.name = cleanText(input.name, 140);
  if (input.industry !== undefined) patch.industry = cleanText(input.industry, 100);
  if (input.websiteUrl !== undefined) patch.websiteUrl = sanitizeHttpUrl(input.websiteUrl);
  if (input.logoUrl !== undefined) patch.logoUrl = sanitizeHttpUrl(input.logoUrl);
  if (input.contactName !== undefined) patch.contactName = cleanText(input.contactName, 120);
  if (input.contactEmail !== undefined) patch.contactEmail = cleanText(input.contactEmail, 160);
  if (['Enterprise', 'Hiring Partner', 'Standard'].includes(String(input.partnershipTier))) {
    patch.partnershipTier = String(input.partnershipTier);
  }
  if (['pending', 'active', 'paused', 'ended'].includes(String(input.partnershipStatus))) {
    patch.partnershipStatus = String(input.partnershipStatus);
  }
  if (input.partnershipFeeInr !== undefined) patch.partnershipFeeInr = cleanAmount(input.partnershipFeeInr);
  if (typeof input.verified === 'boolean') patch.verified = input.verified;
  if (input.description !== undefined) patch.description = cleanText(input.description, 800);

  const [row] = await db.update(partnerCompanies).set(patch).where(eq(partnerCompanies.id, id)).returning();
  return row || null;
}

export async function deletePartnerCompany(id: number) {
  await db.delete(opportunityApplications).where(eq(opportunityApplications.companyId, id));
  await db.delete(partnerOpportunities).where(eq(partnerOpportunities.companyId, id));
  const [row] = await db.delete(partnerCompanies).where(eq(partnerCompanies.id, id)).returning();
  return row || null;
}

export async function listPartnerOpportunities(publicOnly = false) {
  if (publicOnly) {
    return db
      .select({
        id: partnerOpportunities.id,
        companyId: partnerOpportunities.companyId,
        title: partnerOpportunities.title,
        opportunityType: partnerOpportunities.opportunityType,
        location: partnerOpportunities.location,
        compensation: partnerOpportunities.compensation,
        applicationUrl: partnerOpportunities.applicationUrl,
        deadline: partnerOpportunities.deadline,
        description: partnerOpportunities.description,
        verified: partnerOpportunities.verified,
        status: partnerOpportunities.status,
        createdAt: partnerOpportunities.createdAt,
      })
      .from(partnerOpportunities)
      .where(and(eq(partnerOpportunities.verified, true), eq(partnerOpportunities.status, 'open')))
      .orderBy(desc(partnerOpportunities.createdAt));
  }
  return db.select().from(partnerOpportunities).orderBy(desc(partnerOpportunities.createdAt));
}

export async function createPartnerOpportunity(input: Record<string, unknown>, actorUid: string) {
  const companyId = Number(input.companyId);
  const title = cleanText(input.title, 160);
  if (!Number.isInteger(companyId) || companyId <= 0 || title.length < 2) {
    throw new Error('Valid company and opportunity title are required.');
  }
  const opportunityType = input.opportunityType === 'job' ? 'job' : 'internship';
  const status = ['open', 'closed', 'draft'].includes(String(input.status)) ? String(input.status) : 'open';

  const [row] = await db
    .insert(partnerOpportunities)
    .values({
      companyId,
      title,
      opportunityType,
      location: cleanText(input.location, 100) || 'Remote',
      compensation: cleanText(input.compensation, 100),
      applicationUrl: sanitizeHttpUrl(input.applicationUrl),
      deadline: cleanText(input.deadline, 40),
      description: cleanText(input.description, 1200),
      verified: Boolean(input.verified),
      status,
      createdByUid: actorUid,
    })
    .returning();
  return row;
}

export async function updatePartnerOpportunity(id: number, input: Record<string, unknown>) {
  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = cleanText(input.title, 160);
  if (input.opportunityType === 'job' || input.opportunityType === 'internship') {
    patch.opportunityType = input.opportunityType;
  }
  if (input.location !== undefined) patch.location = cleanText(input.location, 100);
  if (input.compensation !== undefined) patch.compensation = cleanText(input.compensation, 100);
  if (input.applicationUrl !== undefined) patch.applicationUrl = sanitizeHttpUrl(input.applicationUrl);
  if (input.deadline !== undefined) patch.deadline = cleanText(input.deadline, 40);
  if (input.description !== undefined) patch.description = cleanText(input.description, 1200);
  if (typeof input.verified === 'boolean') patch.verified = input.verified;
  if (['open', 'closed', 'draft'].includes(String(input.status))) patch.status = String(input.status);

  const [row] = await db
    .update(partnerOpportunities)
    .set(patch)
    .where(eq(partnerOpportunities.id, id))
    .returning();
  return row || null;
}

export async function deletePartnerOpportunity(id: number) {
  await db.delete(opportunityApplications).where(eq(opportunityApplications.opportunityId, id));
  const [row] = await db.delete(partnerOpportunities).where(eq(partnerOpportunities.id, id)).returning();
  return row || null;
}

export async function listOpportunityApplications(applicantUid?: string) {
  if (applicantUid) {
    return db
      .select()
      .from(opportunityApplications)
      .where(eq(opportunityApplications.applicantUid, applicantUid))
      .orderBy(desc(opportunityApplications.createdAt));
  }
  return db.select().from(opportunityApplications).orderBy(desc(opportunityApplications.createdAt));
}

export async function submitOpportunityApplication(
  opportunityId: number,
  user: { uid: string; email: string; name: string },
  input: Record<string, unknown>
) {
  const [opp] = await db
    .select()
    .from(partnerOpportunities)
    .where(and(eq(partnerOpportunities.id, opportunityId), eq(partnerOpportunities.status, 'open')))
    .limit(1);
  if (!opp) throw new Error('Opportunity not found or closed.');

  const existing = await db
    .select({ id: opportunityApplications.id })
    .from(opportunityApplications)
    .where(
      and(
        eq(opportunityApplications.opportunityId, opportunityId),
        eq(opportunityApplications.applicantUid, user.uid)
      )
    )
    .limit(1);
  if (existing.length > 0) throw new Error('You have already applied for this opportunity.');

  const [row] = await db
    .insert(opportunityApplications)
    .values({
      opportunityId: opp.id,
      companyId: opp.companyId,
      applicantUid: user.uid,
      applicantName: cleanText(input.applicantName, 120) || user.name || 'Student',
      applicantEmail: user.email,
      branch: cleanText(input.branch, 120),
      resumeUrl: sanitizeHttpUrl(input.resumeUrl),
      referralCode: cleanText(input.referralCode, 40),
      note: cleanText(input.note, 600),
      status: 'submitted',
    })
    .returning();
  return row;
}

export async function updateApplicationStatus(id: number, statusRaw: unknown) {
  const status = ['submitted', 'shortlisted', 'referred', 'hired', 'rejected'].includes(String(statusRaw))
    ? String(statusRaw)
    : 'submitted';
  const [row] = await db
    .update(opportunityApplications)
    .set({ status })
    .where(eq(opportunityApplications.id, id))
    .returning();
  return row || null;
}

// ==================== 3. COLLEGE PARTNERSHIPS ====================

export async function listPartnerColleges(publicOnly = false) {
  if (publicOnly) {
    return db
      .select({
        id: partnerColleges.id,
        name: partnerColleges.name,
        city: partnerColleges.city,
        state: partnerColleges.state,
        chapterName: partnerColleges.chapterName,
        partnershipStatus: partnerColleges.partnershipStatus,
        activeStudentsCount: partnerColleges.activeStudentsCount,
        eventsHostedCount: partnerColleges.eventsHostedCount,
        projectsSubmittedCount: partnerColleges.projectsSubmittedCount,
      })
      .from(partnerColleges)
      .where(sql`${partnerColleges.partnershipStatus} IN ('active', 'mou_signed')`)
      .orderBy(desc(partnerColleges.activeStudentsCount));
  }
  return db.select().from(partnerColleges).orderBy(desc(partnerColleges.createdAt));
}

export async function createPartnerCollege(input: Record<string, unknown>, actorUid: string) {
  const name = cleanText(input.name, 160);
  if (name.length < 2) throw new Error('College name is required.');
  const status = ['pending', 'active', 'mou_signed', 'inactive'].includes(String(input.partnershipStatus))
    ? String(input.partnershipStatus)
    : 'pending';

  const [row] = await db
    .insert(partnerColleges)
    .values({
      name,
      city: cleanText(input.city, 80),
      state: cleanText(input.state, 80),
      chapterName: cleanText(input.chapterName, 120),
      coordinatorName: cleanText(input.coordinatorName, 120),
      coordinatorEmail: cleanText(input.coordinatorEmail, 160),
      coordinatorPhone: cleanText(input.coordinatorPhone, 40),
      partnershipStatus: status,
      agreementRef: cleanText(input.agreementRef, 80),
      agreementUrl: sanitizeHttpUrl(input.agreementUrl),
      annualFeeInr: cleanAmount(input.annualFeeInr),
      activeStudentsCount: cleanInt(input.activeStudentsCount),
      eventsHostedCount: cleanInt(input.eventsHostedCount),
      projectsSubmittedCount: cleanInt(input.projectsSubmittedCount),
      createdByUid: actorUid,
    })
    .returning();
  return row;
}

export async function updatePartnerCollege(id: number, input: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) patch.name = cleanText(input.name, 160);
  if (input.city !== undefined) patch.city = cleanText(input.city, 80);
  if (input.state !== undefined) patch.state = cleanText(input.state, 80);
  if (input.chapterName !== undefined) patch.chapterName = cleanText(input.chapterName, 120);
  if (input.coordinatorName !== undefined) patch.coordinatorName = cleanText(input.coordinatorName, 120);
  if (input.coordinatorEmail !== undefined) patch.coordinatorEmail = cleanText(input.coordinatorEmail, 160);
  if (input.coordinatorPhone !== undefined) patch.coordinatorPhone = cleanText(input.coordinatorPhone, 40);
  if (['pending', 'active', 'mou_signed', 'inactive'].includes(String(input.partnershipStatus))) {
    patch.partnershipStatus = String(input.partnershipStatus);
  }
  if (input.agreementRef !== undefined) patch.agreementRef = cleanText(input.agreementRef, 80);
  if (input.agreementUrl !== undefined) patch.agreementUrl = sanitizeHttpUrl(input.agreementUrl);
  if (input.annualFeeInr !== undefined) patch.annualFeeInr = cleanAmount(input.annualFeeInr);
  if (input.activeStudentsCount !== undefined) patch.activeStudentsCount = cleanInt(input.activeStudentsCount);
  if (input.eventsHostedCount !== undefined) patch.eventsHostedCount = cleanInt(input.eventsHostedCount);
  if (input.projectsSubmittedCount !== undefined) patch.projectsSubmittedCount = cleanInt(input.projectsSubmittedCount);

  const [row] = await db.update(partnerColleges).set(patch).where(eq(partnerColleges.id, id)).returning();
  return row || null;
}

export async function deletePartnerCollege(id: number) {
  const [row] = await db.delete(partnerColleges).where(eq(partnerColleges.id, id)).returning();
  return row || null;
}

// ==================== 4. ADVERTISING & PROMOTIONS ====================

export async function listAdCampaigns(publicPlacement?: string) {
  if (publicPlacement) {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await db
      .select({
        id: adCampaigns.id,
        title: adCampaigns.title,
        advertiserName: adCampaigns.advertiserName,
        placement: adCampaigns.placement,
        bannerUrl: adCampaigns.bannerUrl,
        targetUrl: adCampaigns.targetUrl,
        startDate: adCampaigns.startDate,
        endDate: adCampaigns.endDate,
      })
      .from(adCampaigns)
      .where(and(eq(adCampaigns.status, 'active'), eq(adCampaigns.placement, publicPlacement)))
      .orderBy(desc(adCampaigns.createdAt));

    return rows.filter((c) => {
      if (c.startDate && c.startDate > today) return false;
      if (c.endDate && c.endDate < today) return false;
      return true;
    });
  }
  return db.select().from(adCampaigns).orderBy(desc(adCampaigns.createdAt));
}

export async function createAdCampaign(input: Record<string, unknown>, actorUid: string) {
  const title = cleanText(input.title, 140);
  const advertiserName = cleanText(input.advertiserName, 140);
  if (title.length < 2 || advertiserName.length < 2) {
    throw new Error('Campaign title and advertiser name are required.');
  }
  const placement = ['homepage_partner_strip', 'business_hub_top', 'projects_banner', 'events_banner'].includes(
    String(input.placement)
  )
    ? String(input.placement)
    : 'business_hub_top';
  const status = ['scheduled', 'active', 'paused', 'ended'].includes(String(input.status))
    ? String(input.status)
    : 'scheduled';

  const [row] = await db
    .insert(adCampaigns)
    .values({
      title,
      advertiserName,
      placement,
      bannerUrl: sanitizeHttpUrl(input.bannerUrl),
      targetUrl: sanitizeHttpUrl(input.targetUrl),
      startDate: cleanText(input.startDate, 30),
      endDate: cleanText(input.endDate, 30),
      budgetInr: cleanAmount(input.budgetInr),
      status,
      impressions: 0,
      clicks: 0,
      createdByUid: actorUid,
    })
    .returning();
  return row;
}

export async function updateAdCampaign(id: number, input: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.title !== undefined) patch.title = cleanText(input.title, 140);
  if (input.advertiserName !== undefined) patch.advertiserName = cleanText(input.advertiserName, 140);
  if (['homepage_partner_strip', 'business_hub_top', 'projects_banner', 'events_banner'].includes(String(input.placement))) {
    patch.placement = String(input.placement);
  }
  if (input.bannerUrl !== undefined) patch.bannerUrl = sanitizeHttpUrl(input.bannerUrl);
  if (input.targetUrl !== undefined) patch.targetUrl = sanitizeHttpUrl(input.targetUrl);
  if (input.startDate !== undefined) patch.startDate = cleanText(input.startDate, 30);
  if (input.endDate !== undefined) patch.endDate = cleanText(input.endDate, 30);
  if (input.budgetInr !== undefined) patch.budgetInr = cleanAmount(input.budgetInr);
  if (['scheduled', 'active', 'paused', 'ended'].includes(String(input.status))) {
    patch.status = String(input.status);
  }

  const [row] = await db.update(adCampaigns).set(patch).where(eq(adCampaigns.id, id)).returning();
  return row || null;
}

export async function deleteAdCampaign(id: number) {
  const [row] = await db.delete(adCampaigns).where(eq(adCampaigns.id, id)).returning();
  return row || null;
}

export async function trackAdMetric(id: number, type: 'impression' | 'click') {
  const [existing] = await db
    .select({ id: adCampaigns.id, status: adCampaigns.status })
    .from(adCampaigns)
    .where(eq(adCampaigns.id, id))
    .limit(1);
  if (!existing || existing.status !== 'active') return false;

  if (type === 'impression') {
    await db
      .update(adCampaigns)
      .set({ impressions: sql`${adCampaigns.impressions} + 1` })
      .where(eq(adCampaigns.id, id));
  } else {
    await db
      .update(adCampaigns)
      .set({ clicks: sql`${adCampaigns.clicks} + 1` })
      .where(eq(adCampaigns.id, id));
  }
  return true;
}

// ==================== FINANCIAL LEDGER & SUMMARY ====================

const VALID_TX_CATEGORIES = ['sponsorship', 'job_partnership', 'college_partnership', 'advertising'];

export async function listBusinessTransactions() {
  return db.select().from(businessTransactions).orderBy(desc(businessTransactions.createdAt));
}

export async function createBusinessTransaction(input: Record<string, unknown>, actorUid: string) {
  const category = VALID_TX_CATEGORIES.includes(String(input.category))
    ? String(input.category)
    : 'sponsorship';
  const entityName = cleanText(input.entityName, 160);
  const amountInr = cleanAmount(input.amountInr);
  if (entityName.length < 2 || amountInr <= 0) {
    throw new Error('Partner/entity name and a positive INR amount are required.');
  }

  // Newly recorded transactions start as 'pending' unless verified explicitly via verify endpoint
  const [row] = await db
    .insert(businessTransactions)
    .values({
      category,
      entityId: cleanInt(input.entityId),
      entityName,
      description: cleanText(input.description, 400),
      amountInr,
      paymentStatus: 'pending',
      paymentReference: cleanText(input.paymentReference, 100),
      paidDate: cleanText(input.paidDate, 30) || new Date().toISOString().slice(0, 10),
      recordedByUid: actorUid,
    })
    .returning();
  return row;
}

export async function updateTransactionVerification(
  id: number,
  statusRaw: unknown,
  verifierUid: string
) {
  const paymentStatus = ['pending', 'verified', 'rejected'].includes(String(statusRaw))
    ? String(statusRaw)
    : 'pending';

  const [row] = await db
    .update(businessTransactions)
    .set({
      paymentStatus,
      verifiedByUid: paymentStatus === 'verified' ? verifierUid : '',
      verifiedAt: paymentStatus === 'verified' ? new Date() : null,
    })
    .where(eq(businessTransactions.id, id))
    .returning();
  return row || null;
}

export async function listTransactionsByCategory(
  category: 'sponsorship' | 'job_partnership' | 'college_partnership' | 'advertising'
) {
  return db
    .select()
    .from(businessTransactions)
    .where(eq(businessTransactions.category, category))
    .orderBy(desc(businessTransactions.createdAt));
}

export async function getFinancialSummary() {
  const txs = await listBusinessTransactions();

  let sponsorshipRevenue = 0;
  let jobPartnershipRevenue = 0;
  let collegePartnershipRevenue = 0;
  let advertisingRevenue = 0;
  let pendingPaymentsTotal = 0;
  let pendingPaymentsCount = 0;
  let verifiedPaymentsTotal = 0;
  let verifiedPaymentsCount = 0;

  const monthlyMap: Record<
    string,
    { month: string; sponsorship: number; job_partnership: number; college_partnership: number; advertising: number; total: number }
  > = {};

  for (const tx of txs) {
    if (tx.paymentStatus === 'pending') {
      pendingPaymentsTotal += tx.amountInr;
      pendingPaymentsCount += 1;
    }
    if (tx.paymentStatus !== 'verified') continue;

    verifiedPaymentsTotal += tx.amountInr;
    verifiedPaymentsCount += 1;

    if (tx.category === 'sponsorship') sponsorshipRevenue += tx.amountInr;
    else if (tx.category === 'job_partnership') jobPartnershipRevenue += tx.amountInr;
    else if (tx.category === 'college_partnership') collegePartnershipRevenue += tx.amountInr;
    else if (tx.category === 'advertising') advertisingRevenue += tx.amountInr;

    const dt = tx.paidDate ? new Date(tx.paidDate) : tx.createdAt ? new Date(tx.createdAt) : new Date();
    const safeDt = Number.isNaN(dt.getTime()) ? new Date() : dt;
    const key = `${safeDt.getFullYear()}-${String(safeDt.getMonth() + 1).padStart(2, '0')}`;
    const label = `${safeDt.toLocaleString('en-IN', { month: 'short' })} ${String(safeDt.getFullYear()).slice(2)}`;
    if (!monthlyMap[key]) {
      monthlyMap[key] = {
        month: label,
        sponsorship: 0,
        job_partnership: 0,
        college_partnership: 0,
        advertising: 0,
        total: 0,
      };
    }
    const bucket = monthlyMap[key];
    if (tx.category === 'sponsorship') bucket.sponsorship += tx.amountInr;
    else if (tx.category === 'job_partnership') bucket.job_partnership += tx.amountInr;
    else if (tx.category === 'college_partnership') bucket.college_partnership += tx.amountInr;
    else if (tx.category === 'advertising') bucket.advertising += tx.amountInr;
    bucket.total += tx.amountInr;
  }

  const monthlyRevenue = Object.entries(monthlyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value);

  return {
    sponsorshipRevenue,
    jobPartnershipRevenue,
    collegePartnershipRevenue,
    advertisingRevenue,
    verifiedPaymentsTotal,
    verifiedPaymentsCount,
    pendingPaymentsTotal,
    pendingPaymentsCount,
    totalRevenue: verifiedPaymentsTotal,
    monthlyRevenue,
    transactions: txs,
  };
}
