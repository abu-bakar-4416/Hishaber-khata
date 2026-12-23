import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const loginSchema = z.object({
  role: z.enum(['admin', 'auditor', 'member']),
  memberIdInput: z.string().optional().default(''),
  passwordInput: z.string().min(1, 'পাসওয়ার্ড লিখুন।').max(128),
});

export const receiptInputSchema = z.object({
  entry: z.object({
    date: z.string().regex(isoDateRegex, 'সঠিক তারিখ (YYYY-MM-DD) দিন।'),
    memberId: z.number().int().positive(),
    bookNo: z.string().max(40).default(''),
    receiptNo: z.string().max(40).default(''),
    year: z.number().int().min(2025).max(2040),
    month: z.number().int().min(0).max(12),
    admissionAmount: z.number().int().min(-500000).max(5000000),
    savingsAmount: z.number().int().min(-500000).max(5000000),
    welfareAmount: z.number().int().min(-500000).max(5000000),
    note: z.string().max(400).optional().default(''),
    isAdjustment: z.boolean().optional().default(false),
    adjustsId: z.string().max(80).optional(),
  }),
  markMonthPaid: z.boolean().default(true),
});

export const expenseInputSchema = z.object({
  date: z.string().regex(isoDateRegex, 'সঠিক তারিখ দিন।'),
  category: z.enum(['welfare', 'misc', 'lottery']),
  welfareSubcategory: z.enum(['শিক্ষা', 'চিকিৎসা', 'স্বাবলম্বী']).optional(),
  beneficiaryName: z.string().max(120).optional(),
  amount: z.number().int().min(-1000000).max(10000000),
  reason: z.string().trim().min(1, 'খরচের কারণ লেখা আবশ্যক।').max(500),
  voucherRef: z.string().max(80).optional(),
  voucherImageDataUrl: z
    .string()
    .max(1_500_000, 'ভাউচারের ছবি অনেক বড় (সর্বোচ্চ ১ মেগাবাইট)।')
    .optional(),
  isAdjustment: z.boolean().optional().default(false),
  adjustsId: z.string().max(80).optional(),
});

export const memberUpsertSchema = z.object({
  member: z.object({
    id: z.number().int().min(0).optional(),
    name: z.string().trim().min(1, 'সদস্যের নাম লিখুন।').max(120),
    phone: z.string().max(30).default(''),
    address: z.string().max(240).default(''),
    shares: z.number().int().min(1).max(100),
    paidMonths2026: z.array(z.number().int().min(1).max(12)).max(12),
    paidMonths2027: z.array(z.number().int().min(1).max(12)).max(12),
    admissionPaid: z.number().int().min(0).max(100000),
    openingSavings: z.number().int().min(0).max(10000000),
    openingWelfare: z.number().int().min(0).max(1000000),
    note: z.string().max(400).optional().default(''),
  }),
  isCreate: z.boolean(),
});

export const saleInputSchema = z.object({
  date: z.string().regex(isoDateRegex),
  title: z.string().trim().min(1).max(200),
  buyerName: z.string().trim().min(1).max(120),
  buyerPhone: z.string().max(30).optional(),
  costPrice: z.number().int().min(0).max(50000000),
  salePrice: z.number().int().min(1).max(50000000),
  totalInstallments: z.number().int().min(1).max(120),
  dueDate: z.string().regex(isoDateRegex),
  note: z.string().max(400).optional(),
});

export const installmentInputSchema = z.object({
  date: z.string().regex(isoDateRegex),
  amount: z.number().int().min(1).max(50000000),
  note: z.string().max(300).optional(),
});

export const loanInputSchema = z.object({
  date: z.string().regex(isoDateRegex),
  borrowerName: z.string().trim().min(1).max(120),
  memberId: z.number().int().positive().optional(),
  principal: z.number().int().min(1).max(50000000),
  expectedReturnDate: z.string().regex(isoDateRegex).optional(),
  reason: z.string().trim().min(1).max(400),
});

export const repaymentInputSchema = z.object({
  date: z.string().regex(isoDateRegex),
  amount: z.number().int().min(1).max(50000000),
  note: z.string().max(300).optional(),
});

export const openingSplitSchema = z.object({
  savingsSplit: z.number().int().min(0).max(10000000),
  welfareSplit: z.number().int().min(0).max(10000000),
});

export const passwordUpdateSchema = z.object({
  currentPassword: z.string().min(1, 'বর্তমান পাসওয়ার্ড লিখুন।').max(128),
  newPassword: z.string().trim().min(4, 'নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।').max(128),
});

export const closeMonthSchema = z.object({
  year: z.number().int().min(2025).max(2040),
  month: z.number().int().min(1).max(12),
  cashCounted: z.number().int().min(0).max(100000000),
  bankBalance: z.number().int().min(0).max(100000000),
  systemCash: z.number().int().min(-100000000).max(100000000),
  note: z.string().max(400).optional().default(''),
});
