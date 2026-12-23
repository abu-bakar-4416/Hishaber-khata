import { NextResponse } from 'next/server';
import { parseJsonBody, requireSession } from '@/lib/apiHelpers';
import { passwordUpdateSchema } from '@/lib/validators';

export async function PATCH(req: Request) {
  const auth = await requireSession(['admin']);
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody<unknown>(req);
  if (!body.ok) return body.response;

  const parsed = passwordUpdateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || 'পাসওয়ার্ড সঠিক নয়।' },
      { status: 400 }
    );
  }

  const { currentPassword, newPassword } = parsed.data;

  // প্রথমে v2 RPC চেষ্টা করি; লাইভ ডাটাবেজে না থাকলে বিদ্যমান app_login + admin_update_password দিয়ে যাচাই করি
  const { data: v2Res, error: v2Err } = await auth.supabase.rpc('admin_update_password_v2', {
    p_token: auth.token,
    p_current_password: currentPassword.trim(),
    p_new_password: newPassword.trim(),
  });

  if (!v2Err && v2Res) {
    if (!v2Res.ok) {
      return NextResponse.json(
        { ok: false, error: v2Res.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: true });
  }

  const { data: verifyRes } = await auth.supabase.rpc('app_login', {
    p_role: 'admin',
    p_member_id: null,
    p_password: currentPassword.trim(),
  });

  if (!verifyRes?.ok) {
    return NextResponse.json(
      { ok: false, error: 'বর্তমান অ্যাডমিন পাসওয়ার্ড সঠিক নয়।' },
      { status: 400 }
    );
  }

  if (verifyRes.token) {
    await auth.supabase.rpc('app_logout', { p_token: verifyRes.token });
  }

  const { data: updRes, error: updErr } = await auth.supabase.rpc('admin_update_password', {
    p_token: auth.token,
    p_new_password: newPassword.trim(),
  });

  if (updErr || !updRes?.ok) {
    return NextResponse.json(
      { ok: false, error: updRes?.error || updErr?.message || 'পাসওয়ার্ড আপডেট করা যায়নি।' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
