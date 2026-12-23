import { withValidatedRpc } from '@/lib/apiHelpers';
import { loanInputSchema } from '@/lib/validators';

export async function POST(req: Request) {
  return withValidatedRpc(req, loanInputSchema, 'admin_add_loan', (loan, token) => ({
    p_token: token,
    p_loan: loan,
  }));
}
