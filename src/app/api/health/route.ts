import { NextResponse } from 'next/server';
import { getSupabaseEnv } from '@/lib/env';

export async function GET() {
  const { configured } = getSupabaseEnv();
  return NextResponse.json({
    ok: true,
    isCloudMode: configured,
    timestamp: new Date().toISOString(),
  });
}
