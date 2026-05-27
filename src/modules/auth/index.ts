import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { queryOne } from '@/infra/db';

function resolveSecret(): string {
  const fromEnv = process.env.JWT_SECRET;
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is required in production (min 16 chars).');
  }
  // dev fallback only
  return 'flow182-dev-secret-change-me';
}

const SECRET = new TextEncoder().encode(resolveSecret());
const COOKIE = process.env.SESSION_COOKIE || 'flow182_session';

export type SessionUser = {
  id: number;
  email: string;
  name: string | null;
  plan: string;
  credits: number;
  avatar_url: string | null;
};

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(SECRET);
  cookies().set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearSession() {
  cookies().delete(COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const c = cookies().get(COOKIE);
    if (!c) return null;
    const { payload } = await jwtVerify(c.value, SECRET);
    const uid = Number(payload.uid);
    if (!uid) return null;
    return queryOne<SessionUser>(
      'SELECT id, email, name, plan, credits, avatar_url FROM users WHERE id=$1',
      [uid]
    );
  } catch {
    return null;
  }
}
