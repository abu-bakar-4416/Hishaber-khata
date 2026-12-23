import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ZodType } from 'zod';
import type { UserRole, UserSession } from '@/types';
import { getAuthCookies, clearAuthCookies } from './sessionCookie';
import { getSupabaseServerClient } from './supabaseServer';

export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return req.headers.get('x-real-ip') || 'local';
}

export async function parseJsonBody<T>(
  req: Request
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const data = (await req.json()) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: 'অবৈধ অনুরোধের তথ্য।' }, { status: 400 }),
    };
  }
}

export async function requireSession(
  allowedRoles?: UserRole[]
): Promise<
  | { ok: true; supabase: SupabaseClient; token: string; session: UserSession }
  | { ok: false; response: NextResponse }
> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'ক্লাউড ডেটাবেজ কনফিগার করা নেই।' },
        { status: 503 }
      ),
    };
  }

  const { token, session } = await getAuthCookies();
  if (!token || !session) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, unauthorized: true, error: 'আবার লগইন করুন।' },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'এই কাজের জন্য আপনার অনুমতি নেই।' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, supabase, token, session };
}

export async function withValidatedRpc<T>(
  req: Request,
  schema: ZodType<T>,
  rpcName: string,
  buildArgs: (data: T, token: string) => Record<string, unknown>,
  options?: {
    allowedRoles?: UserRole[];
    customValidate?: (data: T) => string | null;
  }
): Promise<NextResponse> {
  const auth = await requireSession(options?.allowedRoles ?? ['admin']);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody<unknown>(req);
  if (!body.ok) return body.response;

  const parsed = schema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || 'প্রদত্ত তথ্য সঠিক নয়।' },
      { status: 400 }
    );
  }

  if (options?.customValidate) {
    const customErr = options.customValidate(parsed.data);
    if (customErr) {
      return NextResponse.json({ ok: false, error: customErr }, { status: 400 });
    }
  }

  const { data: res, error } = await auth.supabase.rpc(
    rpcName,
    buildArgs(parsed.data, auth.token)
  );
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message || 'ডেটাবেজে সংরক্ষণ করা যায়নি।' },
      { status: 500 }
    );
  }

  if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
    if ('unauthorized' in res && res.unauthorized) {
      await clearAuthCookies();
      return NextResponse.json(
        { ok: false, unauthorized: true, error: 'সেশন শেষ হয়েছে।' },
        { status: 401 }
      );
    }
    const errMsg =
      'error' in res && typeof res.error === 'string' ? res.error : 'অনুরোধ সম্পন্ন হয়নি।';
    return NextResponse.json({ ok: false, error: errMsg }, { status: 400 });
  }

  return NextResponse.json(res ?? { ok: true });
}
