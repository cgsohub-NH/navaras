import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminAuditLogs,
  analyticsSnapshots,
  appearanceSettings,
  platformUsers,
  roleDefinitions,
} from './schema.ts';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  DEFAULT_APPEARANCE,
  DEFAULT_ROLE_DEFINITIONS,
  ROLE_MAP,
  type AppearanceConfigDTO,
  type NavarasPermission,
  type NavarasRoleKey,
  type RoleDefinitionDTO,
} from './permissions.ts';

function safeParsePermissions(raw: string, fallback: NavarasPermission[]): NavarasPermission[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NavarasPermission[]) : fallback;
  } catch {
    return fallback;
  }
}

export async function ensureDefaultRoles(): Promise<RoleDefinitionDTO[]> {
  try {
    const existing = await db.select().from(roleDefinitions);
    const existingKeys = new Set(existing.map((r) => r.roleKey));

    const missing = DEFAULT_ROLE_DEFINITIONS.filter((r) => !existingKeys.has(r.roleKey));
    if (missing.length > 0) {
      await db
        .insert(roleDefinitions)
        .values(
          missing.map((r) => ({
            roleKey: r.roleKey,
            label: r.label,
            shortLabel: r.shortLabel,
            description: r.description,
            badgeColor: r.badgeColor,
            hierarchyLevel: r.hierarchyLevel,
            isSystemProtected: r.isSystemProtected,
            permissionsJson: JSON.stringify(r.permissions),
            updatedByUid: 'system',
          }))
        )
        .onConflictDoNothing();
    }

    const rows = missing.length > 0 ? await db.select().from(roleDefinitions) : existing;
    return rows
      .map((row) => ({
        roleKey: row.roleKey as NavarasRoleKey,
        label: row.label,
        shortLabel: row.shortLabel,
        description: row.description,
        badgeColor: row.badgeColor,
        hierarchyLevel: row.hierarchyLevel,
        isSystemProtected: row.isSystemProtected,
        permissions: safeParsePermissions(
          row.permissionsJson,
          ROLE_MAP[row.roleKey as NavarasRoleKey]?.permissions || []
        ),
      }))
      .sort((a, b) => b.hierarchyLevel - a.hierarchyLevel);
  } catch (error) {
    console.error('Failed to load/seed role definitions:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getRoleDefinition(roleKey: string): Promise<RoleDefinitionDTO> {
  const roles = await ensureDefaultRoles();
  return (
    roles.find((r) => r.roleKey === roleKey) ||
    roles.find((r) => r.roleKey === 'general_student') ||
    ROLE_MAP.general_student
  );
}

export async function upsertPlatformUser(input: {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName?: string;
  memberId?: string;
  branch?: string;
  yearOfStudy?: string;
  semester?: string;
  photoDataUrl?: string;
  xpTotal?: number;
}) {
  try {
    const isBootstrap =
      input.emailVerified &&
      input.email.trim().toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

    const existingRows = await db
      .select()
      .from(platformUsers)
      .where(eq(platformUsers.uid, input.uid))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      const inserted = await db
        .insert(platformUsers)
        .values({
          uid: input.uid,
          email: input.email.trim().toLowerCase(),
          displayName: (input.displayName || input.email.split('@')[0] || 'NAVARAS Member').slice(0, 120),
          memberId: (input.memberId || '').slice(0, 40),
          branch: (input.branch || '').slice(0, 120),
          yearOfStudy: (input.yearOfStudy || '').slice(0, 40),
          semester: (input.semester || '').slice(0, 40),
          photoDataUrl: (input.photoDataUrl || '').slice(0, 20000),
          roleKey: isBootstrap ? 'super_admin' : 'general_student',
          accountStatus: 'active',
          verified: isBootstrap ? true : input.emailVerified,
          xpTotal: Number.isFinite(input.xpTotal) ? Math.max(0, Math.round(input.xpTotal!)) : 0,
        })
        .onConflictDoUpdate({
          target: platformUsers.uid,
          set: {
            email: input.email.trim().toLowerCase(),
            updatedAt: new Date(),
          },
        })
        .returning();
      return inserted[0];
    }

    const patch: Partial<typeof platformUsers.$inferInsert> = {
      email: input.email.trim().toLowerCase(),
      updatedAt: new Date(),
    };
    if (input.displayName) patch.displayName = input.displayName.slice(0, 120);
    if (input.memberId) patch.memberId = input.memberId.slice(0, 40);
    if (input.branch) patch.branch = input.branch.slice(0, 120);
    if (input.yearOfStudy) patch.yearOfStudy = input.yearOfStudy.slice(0, 40);
    if (input.semester) patch.semester = input.semester.slice(0, 40);
    if (input.photoDataUrl) patch.photoDataUrl = input.photoDataUrl.slice(0, 20000);
    if (typeof input.xpTotal === 'number' && Number.isFinite(input.xpTotal)) {
      patch.xpTotal = Math.max(0, Math.round(input.xpTotal));
    }
    if (isBootstrap && existing.roleKey !== 'super_admin') {
      patch.roleKey = 'super_admin';
      patch.accountStatus = 'active';
      patch.verified = true;
    }

    const updated = await db
      .update(platformUsers)
      .set(patch)
      .where(eq(platformUsers.uid, input.uid))
      .returning();
    return updated[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listPlatformUsers() {
  try {
    return await db
      .select()
      .from(platformUsers)
      .orderBy(desc(platformUsers.createdAt));
  } catch (error) {
    console.error('Failed to list platform users:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getPublicRoleBadgeMap(): Promise<Record<string, NavarasRoleKey>> {
  try {
    const rows = await db
      .select({ uid: platformUsers.uid, roleKey: platformUsers.roleKey })
      .from(platformUsers);
    const map: Record<string, NavarasRoleKey> = {};
    for (const r of rows) {
      map[r.uid] = r.roleKey as NavarasRoleKey;
    }
    return map;
  } catch (error) {
    console.error('Failed to fetch public role badge map:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function writeAuditLog(entry: {
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  previousValue?: string;
  nextValue?: string;
}) {
  try {
    await db.insert(adminAuditLogs).values({
      action: entry.action.slice(0, 80),
      entityType: entry.entityType.slice(0, 60),
      entityId: entry.entityId.slice(0, 140),
      summary: entry.summary.slice(0, 400),
      actorUid: entry.actorUid,
      actorEmail: entry.actorEmail.slice(0, 200),
      actorName: entry.actorName.slice(0, 120),
      previousValue: (entry.previousValue || '').slice(0, 500),
      nextValue: (entry.nextValue || '').slice(0, 500),
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export async function getAuditLogs(limitCount = 100) {
  try {
    return await db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(Math.min(200, Math.max(1, limitCount)));
  } catch (error) {
    console.error('Failed to fetch audit logs:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getGlobalAppearance(): Promise<AppearanceConfigDTO> {
  try {
    const rows = await db
      .select()
      .from(appearanceSettings)
      .where(eq(appearanceSettings.id, 'global'))
      .limit(1);

    if (rows.length === 0) {
      await db
        .insert(appearanceSettings)
        .values({
          id: 'global',
          ...DEFAULT_APPEARANCE,
          updatedByUid: 'system',
        })
        .onConflictDoNothing();
      return DEFAULT_APPEARANCE;
    }

    const row = rows[0];
    return {
      primaryColor: row.primaryColor,
      secondaryColor: row.secondaryColor,
      accentColor: row.accentColor,
      backgroundColor: row.backgroundColor,
      headingFont: row.headingFont,
      bodyFont: row.bodyFont,
      logoUrl: row.logoUrl,
      faviconUrl: row.faviconUrl,
      heroBackground: row.heroBackground as AppearanceConfigDTO['heroBackground'],
      showTricolorAnimation: row.showTricolorAnimation,
      animationIntensity: row.animationIntensity as AppearanceConfigDTO['animationIntensity'],
      defaultTheme: row.defaultTheme as AppearanceConfigDTO['defaultTheme'],
      tagline: row.tagline,
    };
  } catch (error) {
    console.error('Failed to load appearance settings:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveGlobalAppearance(
  patch: Partial<AppearanceConfigDTO>,
  actorUid: string
): Promise<AppearanceConfigDTO> {
  try {
    const current = await getGlobalAppearance();
    const next: AppearanceConfigDTO = {
      primaryColor: isValidHex(patch.primaryColor) ? patch.primaryColor! : current.primaryColor,
      secondaryColor: isValidHex(patch.secondaryColor) ? patch.secondaryColor! : current.secondaryColor,
      accentColor: isValidHex(patch.accentColor) ? patch.accentColor! : current.accentColor,
      backgroundColor: isValidHex(patch.backgroundColor) ? patch.backgroundColor! : current.backgroundColor,
      headingFont: ALLOWED_HEADING_FONTS.includes(patch.headingFont || '')
        ? patch.headingFont!
        : current.headingFont,
      bodyFont: ALLOWED_BODY_FONTS.includes(patch.bodyFont || '')
        ? patch.bodyFont!
        : current.bodyFont,
      logoUrl: typeof patch.logoUrl === 'string' ? patch.logoUrl.trim().slice(0, 20000) : current.logoUrl,
      faviconUrl:
        typeof patch.faviconUrl === 'string' && patch.faviconUrl.trim()
          ? patch.faviconUrl.trim().slice(0, 20000)
          : current.faviconUrl,
      heroBackground: ['tricolor-wave', 'midnight-grid', 'aurora-navy'].includes(patch.heroBackground || '')
        ? (patch.heroBackground as AppearanceConfigDTO['heroBackground'])
        : current.heroBackground,
      showTricolorAnimation:
        typeof patch.showTricolorAnimation === 'boolean'
          ? patch.showTricolorAnimation
          : current.showTricolorAnimation,
      animationIntensity: ['subtle', 'balanced', 'vivid'].includes(patch.animationIntensity || '')
        ? (patch.animationIntensity as AppearanceConfigDTO['animationIntensity'])
        : current.animationIntensity,
      defaultTheme: patch.defaultTheme === 'light' || patch.defaultTheme === 'dark'
        ? patch.defaultTheme
        : current.defaultTheme,
      tagline:
        typeof patch.tagline === 'string' && patch.tagline.trim().length >= 3
          ? patch.tagline.trim().slice(0, 160)
          : current.tagline,
    };

    await db
      .insert(appearanceSettings)
      .values({
        id: 'global',
        ...next,
        updatedByUid: actorUid,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: appearanceSettings.id,
        set: {
          ...next,
          updatedByUid: actorUid,
          updatedAt: new Date(),
        },
      });

    return next;
  } catch (error) {
    console.error('Failed to save appearance settings:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordAnalyticsSnapshot(
  counts: {
    totalStudents: number;
    verifiedStudents: number;
    activeTeamMembers: number;
    totalProjects: number;
    totalIdeas: number;
    totalEvents: number;
    totalCertificates: number;
    totalCommunityMembers: number;
  },
  actorUid: string
) {
  try {
    const [row] = await db
      .insert(analyticsSnapshots)
      .values({
        totalStudents: Math.max(0, Math.round(counts.totalStudents || 0)),
        verifiedStudents: Math.max(0, Math.round(counts.verifiedStudents || 0)),
        activeTeamMembers: Math.max(0, Math.round(counts.activeTeamMembers || 0)),
        totalProjects: Math.max(0, Math.round(counts.totalProjects || 0)),
        totalIdeas: Math.max(0, Math.round(counts.totalIdeas || 0)),
        totalEvents: Math.max(0, Math.round(counts.totalEvents || 0)),
        totalCertificates: Math.max(0, Math.round(counts.totalCertificates || 0)),
        totalCommunityMembers: Math.max(0, Math.round(counts.totalCommunityMembers || 0)),
        capturedByUid: actorUid,
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to record analytics snapshot:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getAnalyticsSnapshots(limitCount = 12) {
  try {
    return await db
      .select()
      .from(analyticsSnapshots)
      .orderBy(desc(analyticsSnapshots.createdAt))
      .limit(limitCount);
  } catch (error) {
    console.error('Failed to fetch analytics snapshots:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

function isValidHex(val?: string): boolean {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

const ALLOWED_HEADING_FONTS = ['Space Grotesk', 'Sora', 'Manrope', 'Inter', 'Plus Jakarta Sans'];
const ALLOWED_BODY_FONTS = ['Inter', 'Manrope', 'DM Sans', 'Sora', 'Plus Jakarta Sans'];
