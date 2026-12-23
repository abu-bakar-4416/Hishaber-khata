import { NextResponse } from 'next/server';
import { getSupabaseEnv } from '@/lib/env';
import { getAuthCookies } from '@/lib/sessionCookie';

export async function GET() {
  const { configured } = getSupabaseEnv();
  if (!configured) {
    return NextResponse.json({
      ok: true,
      isCloudMode: false,
      session: null,
    });
  }

  const { token, session } = await getAuthCookies();
  return NextResponse.json({
    ok: true,
    isCloudMode: true,
    session: token && session ? session : null,
  });
}
