import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/apiHelpers';
import { clearAuthCookies } from '@/lib/sessionCookie';

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const { data: res, error } = await auth.supabase.rpc('get_app_data', { p_token: auth.token });
  if (error || !res?.ok) {
    if (res?.unauthorized) {
      await clearAuthCookies();
      return NextResponse.json({ ok: false, unauthorized: true }, { status: 401 });
    }
    return NextResponse.json(
      { ok: false, error: error?.message || 'ডেটাবেজ থেকে তথ্য আনা যায়নি।' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    session: auth.session,
    data: res.data,
    memberBandStats: res.memberBandStats,
  });
}
