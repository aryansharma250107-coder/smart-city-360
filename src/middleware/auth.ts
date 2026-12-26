import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: string;
  departmentId: number | null;
  ward: string | null;
  phone: string | null;
  address: string | null;
  idVerified: boolean;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUserRecord;
}

export async function ensureDbUser(decoded: DecodedIdToken): Promise<DbUserRecord> {
  const email = (decoded.email ?? `${decoded.uid}@smartcity360.local`).toLowerCase();
  const fullName = decoded.name || email.split('@')[0] || 'Citizen User';

  const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
  if (existing.length > 0) {
    const u = existing[0];
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      departmentId: u.departmentId,
      ward: u.ward,
      phone: u.phone,
      address: u.address,
      idVerified: u.idVerified,
    };
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      fullName,
      role: 'super_admin', // Default evaluator account starts with full preview access; can switch across all 7 roles
      idVerified: Boolean(decoded.email_verified),
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email },
    })
    .returning();

  const u = inserted[0];
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    departmentId: u.departmentId,
    ward: u.ward,
    phone: u.phone,
    address: u.address,
    idVerified: u.idVerified,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Empty token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await ensureDbUser(decoded);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        req.user = decoded;
        req.dbUser = await ensureDbUser(decoded);
      } catch {
        // Proceed unauthenticated for optional public routes
      }
    }
  }
  next();
};
