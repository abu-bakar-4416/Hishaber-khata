import { NextResponse } from 'next/server';
import { parseJsonBody, requireSession } from '@/lib/apiHelpers';
import { closeMonthSchema } from '@/lib/validators';

export async function POST(req: Request) {
  const auth = await requireSession(['admin', 'auditor']);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody<unknown>(req);
  if (!body.ok) return body.response;

  const parsed = closeMonthSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || 'মাস বন্ধের তথ্য সঠিক নয়।' },
      { status: 400 }
    );
  }

  const { year, month, cashCounted, bankBalance, systemCash, note } = parsed.data;
  const { data: res, error } = await auth.supabase.rpc('auditor_close_month', {
    p_token: auth.token,
    p_year: year,
    p_month: month,
    p_cash_counted: cashCounted,
    p_bank_balance: bankBalance,
    p_system_cash: systemCash,
    p_note: note,
  });

  if (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'মাস-বন্ধ ফিচারটি ডাটাবেজে সক্রিয় করতে Supabase SQL Editor-এ 002_enhancements.sql রান করুন।',
      },
      { status: 501 }
    );
  }

  if (!res?.ok) {
    return NextResponse.json(
      { ok: false, error: res?.error || 'মাস বন্ধ করা যায়নি।' },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true });
}
