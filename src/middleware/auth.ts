import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getRoleDefinition, upsertPlatformUser } from '../db/service.ts';
import type { NavarasPermission, NavarasRoleKey } from '../db/permissions.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  platformUser?: {
    uid: string;
    email: string;
    displayName: string;
    roleKey: NavarasRoleKey;
    accountStatus: string;
    verified: boolean;
    collegeId: number | null;
    hierarchyLevel: number;
    permissions: NavarasPermission[];
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;

    const dbUser = await upsertPlatformUser({
      uid: decoded.uid,
      email: decoded.email || '',
      emailVerified: Boolean(decoded.email_verified),
      displayName: typeof decoded.name === 'string' ? decoded.name : undefined,
    });

    const roleDef = await getRoleDefinition(dbUser.roleKey);
    req.platformUser = {
      uid: dbUser.uid,
      email: dbUser.email,
      displayName: dbUser.displayName,
      roleKey: dbUser.roleKey as NavarasRoleKey,
      accountStatus: dbUser.accountStatus,
      verified: dbUser.verified,
      collegeId: dbUser.collegeId ?? null,
      hierarchyLevel: roleDef.hierarchyLevel,
      permissions: roleDef.permissions,
    };

    if (dbUser.accountStatus === 'suspended' && req.path !== '/auth/sync') {
      res.status(403).json({ error: 'Account suspended. Contact a NAVARAS administrator.' });
      return;
    }

    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export function hasPermission(user: AuthRequest['platformUser'], perm: NavarasPermission): boolean {
  if (!user || user.accountStatus !== 'active') return false;
  if (user.roleKey === 'super_admin') return true;
  if (user.permissions.includes('full_access')) return true;
  return user.permissions.includes(perm);
}

export function requirePermission(perm: NavarasPermission) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!hasPermission(req.platformUser, perm)) {
      res.status(403).json({ error: `Forbidden: Missing required permission (${perm}).` });
      return;
    }
    next();
  };
}

export function requireAnyPermission(perms: NavarasPermission[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!perms.some((p) => hasPermission(req.platformUser, p))) {
      res.status(403).json({ error: 'Forbidden: Insufficient role permissions.' });
      return;
    }
    next();
  };
}
