import { NextResponse } from 'next/server';
import { withValidatedRpc } from '@/lib/apiHelpers';
import { repaymentInputSchema } from '@/lib/validators';

export async function POST(
  req: Request,
  context: { params: Promise<{ loanId: string }> }
) {
  const { loanId } = await context.params;
  if (!loanId) {
    return NextResponse.json({ ok: false, error: 'ঋণ আইডি আবশ্যক।' }, { status: 400 });
  }

  return withValidatedRpc(
    req,
    repaymentInputSchema,
    'admin_add_loan_repayment',
    (rep, token) => ({
      p_token: token,
      p_loan_id: loanId,
      p_rep: rep,
    })
  );
}
