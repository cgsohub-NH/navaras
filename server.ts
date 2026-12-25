import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { platformUsers, roleDefinitions } from './src/db/schema.ts';
import {
  ALL_PERMISSIONS,
  CONSOLE_ACCESS_PERMISSIONS,
  ROLE_MAP,
  type NavarasPermission,
  type NavarasRoleKey,
} from './src/db/permissions.ts';
import {
  ensureDefaultRoles,
  getAnalyticsSnapshots,
  getAuditLogs,
  getGlobalAppearance,
  getPublicRoleBadgeMap,
  getRoleDefinition,
  listPlatformUsers,
  recordAnalyticsSnapshot,
  saveGlobalAppearance,
  upsertPlatformUser,
  writeAuditLog,
} from './src/db/service.ts';
import {
  hasPermission,
  requireAnyPermission,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { businessRouter } from './src/routes/businessRoutes.ts';
import { platformRouter } from './src/routes/platformRoutes.ts';
import { ecosystemRouter } from './src/routes/ecosystemRoutes.ts';
import { dailyMissionsRouter } from './src/routes/dailyMissionsRoutes.ts';
import { mentorHubRouter } from './src/routes/mentorHubRoutes.ts';
import { workforceRouter } from './src/routes/workforceRoutes.ts';
import { ecosystemMasterRouter } from './src/routes/ecosystemMasterRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '6mb' }));
app.use('/api', businessRouter);
app.use('/api', platformRouter);
app.use('/api', ecosystemRouter);
app.use('/api', dailyMissionsRouter);
app.use('/api', mentorHubRouter);
app.use('/api', workforceRouter);
app.use('/api', ecosystemMasterRouter);

// ---- Public Configuration Endpoints ----
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/appearance', async (_req, res) => {
  try {
    const appearance = await getGlobalAppearance();
    res.json({ appearance });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load appearance.' });
  }
});

app.get('/api/roles', async (_req, res) => {
  try {
    const roles = await ensureDefaultRoles();
    res.json({ roles });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load roles.' });
  }
});

// Public non-PII map of { uid: roleKey } for displaying role badges across directory/community
app.get('/api/users/roles', async (_req, res) => {
  try {
    const roleMap = await getPublicRoleBadgeMap();
    res.json({ roleMap });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load role badges.' });
  }
});

// ---- Authenticated User Sync ----
app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = await upsertPlatformUser({
      uid: req.user!.uid,
      email: req.user!.email || '',
      emailVerified: Boolean(req.user!.email_verified),
      displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
      memberId: typeof body.memberId === 'string' ? body.memberId : undefined,
      branch: typeof body.branch === 'string' ? body.branch : undefined,
      yearOfStudy: typeof body.yearOfStudy === 'string' ? body.yearOfStudy : undefined,
      photoDataUrl: typeof body.photoDataUrl === 'string' ? body.photoDataUrl : undefined,
      xpTotal: typeof body.xpTotal === 'number' ? body.xpTotal : undefined,
    });
    const roleDef = await getRoleDefinition(updated.roleKey);
    res.json({
      user: {
        uid: updated.uid,
        roleKey: updated.roleKey,
        roleLabel: roleDef.label,
        accountStatus: updated.accountStatus,
        verified: updated.verified,
        permissions: roleDef.permissions,
        hierarchyLevel: roleDef.hierarchyLevel,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to sync account.' });
  }
});

// ---- Admin Appearance & Branding ----
app.put('/api/appearance', requireAuth, requirePermission('manage_appearance'), async (req: AuthRequest, res) => {
  try {
    const previous = await getGlobalAppearance();
    const appearance = await saveGlobalAppearance(req.body || {}, req.platformUser!.uid);
    await writeAuditLog({
      action: 'UPDATE_APPEARANCE',
      entityType: 'appearance',
      entityId: 'global',
      summary: 'Updated global website appearance & tricolor branding settings',
      actorUid: req.platformUser!.uid,
      actorEmail: req.platformUser!.email,
      actorName: req.platformUser!.displayName,
      previousValue: JSON.stringify({
        primaryColor: previous.primaryColor,
        headingFont: previous.headingFont,
        showTricolorAnimation: previous.showTricolorAnimation,
      }),
      nextValue: JSON.stringify({
        primaryColor: appearance.primaryColor,
        headingFont: appearance.headingFont,
        showTricolorAnimation: appearance.showTricolorAnimation,
      }),
    });
    res.json({ appearance });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save appearance.' });
  }
});

// ---- Super Admin Role Permissions Management ----
app.put('/api/roles/:roleKey/permissions', requireAuth, requirePermission('manage_roles'), async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (actor.roleKey !== 'super_admin') {
      res.status(403).json({ error: 'Only a Super Admin can customize role permissions.' });
      return;
    }

    const roleKey = String(req.params.roleKey || '') as NavarasRoleKey;
    if (!(roleKey in ROLE_MAP)) {
      res.status(400).json({ error: 'Invalid role key.' });
      return;
    }
    if (roleKey === 'super_admin') {
      res.status(400).json({ error: 'Super Admin permissions are protected and cannot be reduced.' });
      return;
    }

    const validSet = new Set(ALL_PERMISSIONS.map((p) => p.key));
    const incoming = Array.isArray(req.body?.permissions) ? req.body.permissions : [];
    const cleaned = Array.from(
      new Set(
        incoming.filter((p: unknown): p is NavarasPermission => typeof p === 'string' && validSet.has(p as NavarasPermission))
      )
    );

    const prevDef = await getRoleDefinition(roleKey);
    await db
      .update(roleDefinitions)
      .set({
        permissionsJson: JSON.stringify(cleaned),
        updatedByUid: actor.uid,
        updatedAt: new Date(),
      })
      .where(eq(roleDefinitions.roleKey, roleKey));

    await writeAuditLog({
      action: 'UPDATE_ROLE_PERMISSIONS',
      entityType: 'role',
      entityId: roleKey,
      summary: `Updated permissions for role ${prevDef.label} (${cleaned.length} permissions)`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorName: actor.displayName,
      previousValue: prevDef.permissions.join(','),
      nextValue: cleaned.join(','),
    });

    const roles = await ensureDefaultRoles();
    res.json({ roles });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update permissions.' });
  }
});

// ---- Admin User & Role Management ----
app.get(
  '/api/admin/users',
  requireAuth,
  requireAnyPermission(CONSOLE_ACCESS_PERMISSIONS),
  async (_req: AuthRequest, res) => {
    try {
      const users = await listPlatformUsers();
      res.json({ users });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to list users.' });
    }
  }
);

// Mirror existing student directory records into PostgreSQL so admins can manage all registered accounts
app.post(
  '/api/admin/users/sync-batch',
  requireAuth,
  requireAnyPermission(['view_users', 'manage_roles', 'manage_users']),
  async (req: AuthRequest, res) => {
    try {
      const list = Array.isArray(req.body?.users) ? req.body.users.slice(0, 150) : [];
      for (const raw of list) {
        if (!raw || typeof raw.uid !== 'string' || !raw.uid.trim()) continue;
        await upsertPlatformUser({
          uid: raw.uid.trim(),
          email: typeof raw.email === 'string' && raw.email.trim() ? raw.email.trim() : `${raw.uid.trim()}@member.navaras`,
          emailVerified: Boolean(raw.verified),
          displayName: typeof raw.displayName === 'string' ? raw.displayName : undefined,
          memberId: typeof raw.memberId === 'string' ? raw.memberId : undefined,
          branch: typeof raw.branch === 'string' ? raw.branch : undefined,
          yearOfStudy: typeof raw.yearOfStudy === 'string' ? raw.yearOfStudy : undefined,
          photoDataUrl: typeof raw.photoDataUrl === 'string' ? raw.photoDataUrl : undefined,
          xpTotal: typeof raw.xpTotal === 'number' ? raw.xpTotal : undefined,
        });
      }
      const users = await listPlatformUsers();
      res.json({ users });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to sync directory.' });
    }
  }
);

app.patch(
  '/api/admin/users/:uid/role',
  requireAuth,
  requirePermission('manage_roles'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const targetUid = String(req.params.uid || '').trim();
      const nextRole = String(req.body?.roleKey || '').trim() as NavarasRoleKey;

      if (!targetUid || !(nextRole in ROLE_MAP)) {
        res.status(400).json({ error: 'Invalid user ID or role key.' });
        return;
      }
      if (targetUid === actor.uid) {
        res.status(403).json({ error: 'You cannot change your own role.' });
        return;
      }

      const [target] = await db
        .select()
        .from(platformUsers)
        .where(eq(platformUsers.uid, targetUid))
        .limit(1);

      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const currentRoleDef = await getRoleDefinition(target.roleKey);
      const nextRoleDef = await getRoleDefinition(nextRole);

      // Strict escalation protection
      if (actor.roleKey !== 'super_admin') {
        if (nextRole === 'super_admin' || nextRole === 'admin') {
          res.status(403).json({ error: 'Only a Super Admin can assign Admin or Super Admin roles.' });
          return;
        }
        if (currentRoleDef.hierarchyLevel >= actor.hierarchyLevel) {
          res.status(403).json({ error: 'You cannot modify a user with equal or higher authority.' });
          return;
        }
      }

      if (target.roleKey === 'super_admin' && actor.roleKey !== 'super_admin') {
        res.status(403).json({ error: 'Super Admin accounts are protected.' });
        return;
      }

      const [updated] = await db
        .update(platformUsers)
        .set({ roleKey: nextRole, updatedAt: new Date() })
        .where(eq(platformUsers.uid, targetUid))
        .returning();

      await writeAuditLog({
        action: 'ASSIGN_ROLE',
        entityType: 'user',
        entityId: targetUid,
        summary: `Changed role of ${target.displayName} from ${currentRoleDef.label} to ${nextRoleDef.label}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
        previousValue: target.roleKey,
        nextValue: nextRole,
      });

      res.json({ user: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to assign role.' });
    }
  }
);

app.patch(
  '/api/admin/users/:uid/status',
  requireAuth,
  requirePermission('manage_users'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const targetUid = String(req.params.uid || '').trim();
      const status = req.body?.accountStatus === 'suspended' ? 'suspended' : 'active';

      if (targetUid === actor.uid) {
        res.status(403).json({ error: 'You cannot suspend your own account.' });
        return;
      }

      const [target] = await db
        .select()
        .from(platformUsers)
        .where(eq(platformUsers.uid, targetUid))
        .limit(1);

      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      if (target.roleKey === 'super_admin' && actor.roleKey !== 'super_admin') {
        res.status(403).json({ error: 'Super Admin accounts cannot be suspended.' });
        return;
      }

      const [updated] = await db
        .update(platformUsers)
        .set({ accountStatus: status, updatedAt: new Date() })
        .where(eq(platformUsers.uid, targetUid))
        .returning();

      await writeAuditLog({
        action: status === 'suspended' ? 'SUSPEND_USER' : 'ACTIVATE_USER',
        entityType: 'user',
        entityId: targetUid,
        summary: `${status === 'suspended' ? 'Suspended' : 'Activated'} account for ${target.displayName}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
        previousValue: target.accountStatus,
        nextValue: status,
      });

      res.json({ user: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update status.' });
    }
  }
);

app.patch(
  '/api/admin/users/:uid/verify',
  requireAuth,
  requirePermission('verify_students'),
  async (req: AuthRequest, res) => {
    try {
      const actor = req.platformUser!;
      const targetUid = String(req.params.uid || '').trim();
      const verified = Boolean(req.body?.verified);

      const [target] = await db
        .select()
        .from(platformUsers)
        .where(eq(platformUsers.uid, targetUid))
        .limit(1);

      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const [updated] = await db
        .update(platformUsers)
        .set({ verified, updatedAt: new Date() })
        .where(eq(platformUsers.uid, targetUid))
        .returning();

      await writeAuditLog({
        action: verified ? 'VERIFY_USER' : 'UNVERIFY_USER',
        entityType: 'user',
        entityId: targetUid,
        summary: `${verified ? 'Verified' : 'Unverified'} student ${target.displayName}`,
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorName: actor.displayName,
        previousValue: String(target.verified),
        nextValue: String(verified),
      });

      res.json({ user: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to verify user.' });
    }
  }
);

// ---- Audit Logs & Analytics ----
app.get('/api/admin/audit-logs', requireAuth, requirePermission('view_audit'), async (_req, res) => {
  try {
    const logs = await getAuditLogs(120);
    res.json({ logs });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load audit logs.' });
  }
});

app.get('/api/admin/analytics/summary', requireAuth, requirePermission('view_analytics'), async (_req, res) => {
  try {
    const users = await listPlatformUsers();
    const roleCounts: Record<string, number> = {};
    const branchCounts: Record<string, number> = {};
    const monthlyRegs: Record<string, number> = {};

    let verifiedCount = 0;
    let activeTeamCount = 0;

    for (const u of users) {
      roleCounts[u.roleKey] = (roleCounts[u.roleKey] || 0) + 1;
      const br = u.branch?.trim() || 'Unspecified';
      branchCounts[br] = (branchCounts[br] || 0) + 1;
      if (u.verified) verifiedCount++;
      if (!['general_student', 'student_innovator'].includes(u.roleKey) && u.accountStatus === 'active') {
        activeTeamCount++;
      }
      const d = u.createdAt ? new Date(u.createdAt) : new Date();
      const monthKey = `${d.toLocaleString('en-IN', { month: 'short' })} ${String(d.getFullYear()).slice(2)}`;
      monthlyRegs[monthKey] = (monthlyRegs[monthKey] || 0) + 1;
    }

    const snapshots = await getAnalyticsSnapshots(12);
    res.json({
      totalUsers: users.length,
      verifiedCount,
      activeTeamCount,
      roleDistribution: Object.entries(roleCounts).map(([roleKey, count]) => ({
        roleKey,
        label: ROLE_MAP[roleKey as NavarasRoleKey]?.shortLabel || roleKey,
        count,
      })),
      branchDistribution: Object.entries(branchCounts)
        .map(([branch, count]) => ({ branch, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      registrationTrend: Object.entries(monthlyRegs).map(([month, count]) => ({ month, count })),
      snapshots,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load analytics.' });
  }
});

app.post('/api/admin/analytics/snapshot', requireAuth, requirePermission('view_analytics'), async (req: AuthRequest, res) => {
  try {
    const actor = req.platformUser!;
    if (!hasPermission(actor, 'view_analytics')) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const snap = await recordAnalyticsSnapshot(req.body || {}, actor.uid);
    res.json({ snapshot: snap });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to capture snapshot.' });
  }
});

// ---- Vite Dev Middleware / Production Static Fallback ----
async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path === '/manifest.webmanifest' || req.path === '/manifest.json') {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (req.path === '/sw.js' || req.path === '/dev-sw.js' || req.path === '/registerSW.js') {
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
    next();
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8's /@vite/client still attempts transport.connect() against port 24678
    // even when hmr/ws are false in middleware mode; skip that dead connection while
    // keeping all Vite client helpers (updateStyle, injectQuery, createHotContext) intact.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) return next();
        res.type('application/javascript').send(
          transformed.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled in middleware mode */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            )
        );
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.webmanifest') || filePath.endsWith('manifest.json')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('registerSW.js') ||
            filePath.endsWith('index.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.use((_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`NAVARAS server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NAVARAS server:', err);
  process.exit(1);
});
