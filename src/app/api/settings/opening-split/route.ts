import { withValidatedRpc } from '@/lib/apiHelpers';
import { openingSplitSchema } from '@/lib/validators';

export async function PATCH(req: Request) {
  return withValidatedRpc(
    req,
    openingSplitSchema,
    'admin_update_opening_split',
    (data, token) => ({
      p_token: token,
      p_savings: data.savingsSplit,
      p_welfare: data.welfareSplit,
    })
  );
}
