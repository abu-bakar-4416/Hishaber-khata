import { NextResponse } from 'next/server';
import { getClientIp, parseJsonBody } from '@/lib/apiHelpers';
import { checkLoginRateLimit, clearLoginRateLimit, recordFailedLogin } from '@/lib/rateLimit';
import { setAuthCookies } from '@/lib/sessionCookie';
import { getSupabaseServerClient } from '@/lib/supabaseServer';
import { loginSchema } from '@/lib/validators';
import type { UserSession } from '@/types';
import { toEnglishDigits } from '@/utils/format';

export async function POST(req: Request) {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'ক্লাউড ডেটাবেজ সংযুক্ত নয়।' },
      { status: 503 }
    );
  }

  const body = await parseJsonBody<unknown>(req);
  if (!body.ok) return body.response;

  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || 'সঠিক তথ্য দিন।' },
      { status: 400 }
    );
  }

  const { role, memberIdInput, passwordInput } = parsed.data;
  const ip = getClientIp(req);
  const rateKey = `${ip}:${role}:${role === 'member' ? toEnglishDigits(memberIdInput).trim() : 'staff'}`;
  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'অনেকবার ভুল চেষ্টা হয়েছে। অনুগ্রহ করে ৫ মিনিট পর আবার চেষ্টা করুন।' },
      { status: 429 }
    );
  }

  const memberId = role === 'member' ? Number(toEnglishDigits(memberIdInput).trim()) : null;
  if (role === 'member' && (!Number.isInteger(memberId) || (memberId ?? 0) < 1)) {
    return NextResponse.json(
      { ok: false, error: 'সঠিক সদস্য নম্বর লিখুন (যেমন: ১ বা ১২)।' },
      { status: 400 }
    );
  }

  const pwd = role === 'member' ? toEnglishDigits(passwordInput).trim() : passwordInput.trim();
  const { data: res, error } = await supabase.rpc('app_login', {
    p_role: role,
    p_member_id: memberId,
    p_password: pwd,
  });

  if (error || !res?.ok) {
    recordFailedLogin(rateKey);
    const errMsg =
      role === 'auditor' && res?.error?.includes('সদস্য নম্বর')
        ? 'নিরীক্ষক লগইন সক্রিয় করতে Supabase-এ 002_enhancements.sql মাইগ্রেশন রান করুন।'
        : res?.error || error?.message || 'লগইন করা যায়নি।';
    return NextResponse.json({ ok: false, error: errMsg }, { status: 401 });
  }

  clearLoginRateLimit(rateKey);
  const token = res.token as string;
  const session = res.session as UserSession;
  await setAuthCookies(token, session);

  return NextResponse.json({ ok: true, session });
}
