import { NextResponse } from 'next/server';
import { clearAuthCookies, getAuthCookies } from '@/lib/sessionCookie';
import { getSupabaseServerClient } from '@/lib/supabaseServer';

export async function POST() {
  const supabase = getSupabaseServerClient();
  const { token } = await getAuthCookies();

  if (supabase && token) {
    await supabase.rpc('app_logout', { p_token: token });
  }

  await clearAuthCookies();
  return NextResponse.json({ ok: true });
}
