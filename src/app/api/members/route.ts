import { withValidatedRpc } from '@/lib/apiHelpers';
import { memberUpsertSchema } from '@/lib/validators';

export async function POST(req: Request) {
  return withValidatedRpc(req, memberUpsertSchema, 'admin_upsert_member', (data, token) => ({
    p_token: token,
    p_member: data.member,
    p_is_create: data.isCreate,
  }));
}
