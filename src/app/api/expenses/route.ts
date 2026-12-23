import { withValidatedRpc } from '@/lib/apiHelpers';
import { expenseInputSchema } from '@/lib/validators';

export async function POST(req: Request) {
  return withValidatedRpc(
    req,
    expenseInputSchema,
    'admin_add_expense',
    (entry, token) => ({
      p_token: token,
      p_entry: entry,
    }),
    {
      customValidate: (entry) => {
        if (!entry.isAdjustment && entry.amount <= 0) {
          return 'খরচের পরিমাণ ধনাত্মক হতে হবে।';
        }
        if (!entry.isAdjustment && entry.category === 'lottery' && entry.amount > 500) {
          return 'নিয়ম অনুযায়ী লটারি পুরস্কার সর্বোচ্চ ৳৫০০ হতে পারে।';
        }
        return null;
      },
    }
  );
}
