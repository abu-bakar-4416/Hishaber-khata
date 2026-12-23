import { withValidatedRpc } from '@/lib/apiHelpers';
import { saleInputSchema } from '@/lib/validators';

export async function POST(req: Request) {
  return withValidatedRpc(req, saleInputSchema, 'admin_add_sale', (sale, token) => ({
    p_token: token,
    p_sale: sale,
  }));
}
