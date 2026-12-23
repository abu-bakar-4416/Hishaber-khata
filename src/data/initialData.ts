import { AppData, Member } from '../types';

const INCOMPLETE_PHONE_IDS = new Set([2, 4, 7, 33, 47, 70, 76, 82, 86]);
const SHARED_PHONE_IDS = new Set([22, 23, 24]);
const MONTH_MISMATCH_IDS = new Set([7, 10, 46]);

function buildInitialMembers(): Member[] {
  const members: Member[] = [];

  for (let id = 1; id <= 90; id++) {
    // তালিকা অনুযায়ী: ৮–১২ মাস: ৫১ জন (১–৫১), ১–৭ মাস: ৩১ জন (৫২–৮২), ০ মাস: ৮ জন (৮৩–৯০)
    let paidMonths2026: number[] = [];
    if (id <= 51) {
      const count = id <= 25 ? 11 : id <= 40 ? 10 : 8;
      paidMonths2026 = Array.from({ length: count }, (_, idx) => idx + 1);
    } else if (id <= 82) {
      const count = id <= 65 ? 6 : id <= 75 ? 4 : 2;
      paidMonths2026 = Array.from({ length: count }, (_, idx) => idx + 1);
    }

    let phone = `0170000${String(id).padStart(4, '0')}`;
    const notes: string[] = [];

    if (INCOMPLETE_PHONE_IDS.has(id)) {
      phone = '';
      notes.push('মোবাইল নম্বর অসম্পূর্ণ বা নেই — যাচাই প্রয়োজন');
    } else if (SHARED_PHONE_IDS.has(id)) {
      phone = '01700000022';
      notes.push('সদস্য ২২, ২৩, ২৪-এর একই মোবাইল নম্বর — যাচাই প্রয়োজন');
    }

    if (MONTH_MISMATCH_IDS.has(id)) {
      notes.push('মাসের সংখ্যা ও সময়কাল রশিদের সাথে মেলানো বাকি');
    }

    members.push({
      id,
      name: `সদস্য ${String(id).padStart(2, '0')}`,
      phone,
      address: '',
      shares: 1,
      paidMonths2026,
      paidMonths2027: [],
      admissionPaid: 200,
      openingSavings: paidMonths2026.length * 500,
      openingWelfare: paidMonths2026.length * 20,
      note: notes.join(' | '),
    });
  }

  return members;
}

export const INITIAL_APP_DATA: AppData = {
  settings: {
    organizationName: 'আল-আমানাহ পরিষদ',
    shareMonthlyAmount: 500,
    welfareMonthlyAmount: 20,
    adminPassword: 'admin',
    auditorPassword: 'auditor',
  },
  opening: {
    asOfDate: '2026-11-20',
    admissionTotal: 18000,
    combinedSavingsAndWelfare: 658740,
    openingSavingsSplit: 0,
    openingWelfareSplit: 0,
    businessInvestment: 487625,
    qardHasanahOutstanding: 26840,
    welfareExpense: 5000,
    miscExpense: 3850,
  },
  members: buildInitialMembers(),
  receipts: [],
  expenses: [],
  sales: [
    {
      id: 'sale-opening-1',
      date: '2026-11-20',
      title: 'প্রারম্ভিক বই মুরাবাহা বিনিয়োগ (মিটিং হিসাব)',
      buyerName: 'চলমান মুরাবাহা পোর্টফোলিও',
      costPrice: 487625,
      salePrice: 487625,
      totalInstallments: 12,
      dueDate: '2027-12-31',
      note: '২০ নভেম্বর ২০২৬ পর্যন্ত মোট ব্যবসায় বিনিয়োগ। কিস্তি ও বিক্রয়মূল্য অনুযায়ী নতুন চালান যোগ করতে পারেন।',
      installments: [],
    },
  ],
  loans: [
    {
      id: 'loan-opening-1',
      date: '2026-11-20',
      borrowerName: 'প্রারম্ভিক কর্জে হাসানাহ (মিটিং হিসাব)',
      principal: 26840,
      expectedReturnDate: '2027-06-30',
      reason: '২০ নভেম্বর ২০২৬ পর্যন্ত প্রদত্ত কর্জে হাসানাহ',
      repayments: [],
    },
  ],
  auditLog: [
    {
      id: 'audit-init',
      timestamp: '2026-11-20T10:00:00.000Z',
      actor: 'সিস্টেম',
      action: 'প্রারম্ভিক হিসাব সংযুক্ত',
      details: '২০ নভেম্বর ২০২৬ মিটিংয়ের ভিত্তিতে ৯০ জন সদস্য ও ৳১,৫৩,৪২৫ প্রারম্ভিক হাতে থাকা টাকা সেট করা হয়েছে।',
    },
  ],
  closedMonths: [],
};
