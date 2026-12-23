import { withValidatedRpc } from '@/lib/apiHelpers';
import { receiptInputSchema } from '@/lib/validators';

export async function POST(req: Request) {
  return withValidatedRpc(
    req,
    receiptInputSchema,
    'admin_add_receipt',
    (data, token) => ({
      p_token: token,
      p_entry: data.entry,
      p_mark_month_paid: data.markMonthPaid,
    }),
    {
      customValidate: ({ entry }) => {
        const total = entry.admissionAmount + entry.savingsAmount + entry.welfareAmount;
        if (!entry.isAdjustment && (!entry.receiptNo.trim() || total <= 0)) {
          return 'রশিদ নম্বর ও ধনাত্মক জমার অঙ্ক আবশ্যক।';
        }
        if (entry.isAdjustment && !entry.note.trim()) {
          return 'সংশোধনীর জন্য কারণ লেখা আবশ্যক।';
        }
        return null;
      },
    }
  );
}
