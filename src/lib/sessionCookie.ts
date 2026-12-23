import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { UserSession } from '@/types';
import { getSupabaseEnv } from './env';

const TOKEN_COOKIE = 'al_amanah_token';
const SESSION_COOKIE = 'al_amanah_session';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSigningSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  const { supabaseAnonKey, supabaseUrl } = getSupabaseEnv();
  return crypto
    .createHash('sha256')
    .update(`al-amanah-session:${supabaseUrl}:${supabaseAnonKey}`)
    .digest('hex');
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', getSigningSecret()).update(payloadB64).digest('base64url');
}

function encodeSigned<T>(value: T): string {
  const payload = Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

function decodeSigned<T>(raw: string | undefined): T | null {
  if (!raw || !raw.includes('.')) return null;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig) return null;
  const expected = signPayload(payload);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export async function setAuthCookies(token: string, session: UserSession): Promise<void> {
  const store = await cookies();
  const secure = process.env.NODE_ENV === 'production';

  store.set(TOKEN_COOKIE, encodeSigned({ token }), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });

  store.set(SESSION_COOKIE, encodeSigned(session), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function getAuthCookies(): Promise<{ token: string | null; session: UserSession | null }> {
  const store = await cookies();
  const tokenObj = decodeSigned<{ token: string }>(store.get(TOKEN_COOKIE)?.value);
  const sessionObj = decodeSigned<UserSession>(store.get(SESSION_COOKIE)?.value);
  return {
    token: tokenObj?.token ?? null,
    session: sessionObj ?? null,
  };
}

export async function clearAuthCookies(): Promise<void> {
  const store = await cookies();
  store.delete(TOKEN_COOKIE);
  store.delete(SESSION_COOKIE);
}
