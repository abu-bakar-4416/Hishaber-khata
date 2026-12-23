import { NextResponse } from 'next/server';
import { withValidatedRpc } from '@/lib/apiHelpers';
import { installmentInputSchema } from '@/lib/validators';

export async function POST(
  req: Request,
  context: { params: Promise<{ saleId: string }> }
) {
  const { saleId } = await context.params;
  if (!saleId) {
    return NextResponse.json({ ok: false, error: 'চালান আইডি আবশ্যক।' }, { status: 400 });
  }

  return withValidatedRpc(
    req,
    installmentInputSchema,
    'admin_add_installment',
    (inst, token) => ({
      p_token: token,
      p_sale_id: saleId,
      p_inst: inst,
    })
  );
}
