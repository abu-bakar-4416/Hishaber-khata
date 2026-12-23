import type { AppData, UserRole } from '@/types';
import { calculateSummary, getMemberTotals } from './calculations';
import { formatMemberNo, getDividendStatus2026, getMonthLabel } from './format';

export async function exportToExcel(data: AppData, role: UserRole): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const summary = calculateSummary(data);

  // ১. সারসংক্ষেপ শিট
  const summaryRows = [
    ['বিবরণ', 'টাকা'],
    ['হাতে থাকা টাকা', summary.cashInHand],
    ['প্রারম্ভিক ভর্তি', data.opening.admissionTotal],
    ['প্রারম্ভিক সঞ্চয় ও কল্যাণ (একত্রিত)', data.opening.combinedSavingsAndWelfare],
    ['নতুন ভর্তি আদায়', summary.newAdmission],
    ['নতুন সঞ্চয় আদায়', summary.newSavings],
    ['নতুন কল্যাণ আদায়', summary.newWelfareIncome],
    ['মোট ব্যবসার বিনিয়োগ', summary.totalBusinessCost],
    ['মোট ব্যবসার বিক্রয়মূল্য', summary.totalBusinessSaleValue],
    ['মোট কিস্তি আদায়', summary.totalInstallmentsCollected],
    ['ব্যবসায় বকেয়া', summary.totalBusinessReceivable],
    ['প্রত্যাশিত লাভ', summary.totalBusinessExpectedProfit],
    ['কর্জে হাসানাহ বকেয়া', summary.totalQardOutstanding],
    ['মোট কল্যাণ খরচ', summary.welfareTotalSpent],
    ['মোট আনুষঙ্গিক খরচ', data.opening.miscExpense + summary.newMiscExpense],
    ['লটারি খরচ', summary.newLotteryExpense],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'সারাংশ');

  // ২. সদস্য তালিকা (ক্যাশিয়ার/অ্যাডমিন ও নিরীক্ষকের জন্য)
  if (role === 'admin' || role === 'auditor') {
    const memberRows = [
      [
        'সদস্য নং',
        'নাম',
        'মোবাইল',
        'ঠিকানা',
        'শেয়ার',
        '২০২৬ পরিশোধিত মাস',
        '২০২৭ পরিশোধিত মাস',
        'ভর্তি (টাকা)',
        'সঞ্চয় (টাকা)',
        'কল্যাণ (টাকা)',
        'মোট জমা (টাকা)',
        'লভ্যাংশ অবস্থা',
        'নোট',
      ],
      ...data.members.map((m) => {
        const totals = getMemberTotals(m, data);
        const divStatus = getDividendStatus2026(m.paidMonths2026.length);
        return [
          formatMemberNo(m.id),
          m.name,
          role === 'admin' ? m.phone || 'নেই' : 'গোপনীয়',
          role === 'admin' ? m.address || '' : 'গোপনীয়',
          m.shares,
          m.paidMonths2026.length,
          m.paidMonths2027.length,
          totals.totalAdmission,
          totals.totalSavings,
          totals.totalWelfare,
          totals.totalDeposited,
          divStatus.label,
          m.note || '',
        ];
      }),
    ];
    const wsMembers = XLSX.utils.aoa_to_sheet(memberRows);
    XLSX.utils.book_append_sheet(wb, wsMembers, 'সদস্য_তালিকা');

    const receiptRows = [
      ['তারিখ', 'সদস্য নং', 'বই নং', 'রশিদ নং', 'মাস/খাত', 'ভর্তি', 'সঞ্চয়', 'কল্যাণ', 'সংশোধনী?', 'নোট'],
      ...data.receipts.map((r) => [
        r.date,
        formatMemberNo(r.memberId),
        r.bookNo,
        r.receiptNo,
        getMonthLabel(r.year, r.month),
        r.admissionAmount,
        r.savingsAmount,
        r.welfareAmount,
        r.isAdjustment ? 'হ্যাঁ' : 'না',
        r.note || '',
      ]),
    ];
    const wsReceipts = XLSX.utils.aoa_to_sheet(receiptRows);
    XLSX.utils.book_append_sheet(wb, wsReceipts, 'জমার_রশিদ');
  }

  // ৩. ব্যবসার হিসাব
  const businessRows = [
    ['তারিখ', 'বিবরণ', 'ক্রেতা', 'বিনিয়োগ (ক্রয়)', 'বিক্রয়মূল্য', 'প্রত্যাশিত লাভ', 'আদায়', 'বকেয়া', 'শেষ মেয়াদ'],
    ...data.sales.map((s) => {
      const collected = s.installments.reduce((sum, i) => sum + i.amount, 0);
      return [
        s.date,
        s.title,
        s.buyerName,
        s.costPrice,
        s.salePrice,
        s.salePrice - s.costPrice,
        collected,
        Math.max(0, s.salePrice - collected),
        s.dueDate,
      ];
    }),
  ];
  const wsBusiness = XLSX.utils.aoa_to_sheet(businessRows);
  XLSX.utils.book_append_sheet(wb, wsBusiness, 'ব্যবসার_হিসাব');

  // ৪. কর্জে হাসানাহ
  const qardRows = [
    ['তারিখ', 'প্রাপক', 'ঋণের পরিমাণ', 'ফেরত হয়েছে', 'বকেয়া', 'সম্ভাব্য ফেরত তারিখ', 'কারণ'],
    ...data.loans.map((l) => {
      const returned = l.repayments.reduce((sum, r) => sum + r.amount, 0);
      return [
        l.date,
        role === 'admin' || role === 'auditor' ? l.borrowerName : 'সদস্য/প্রাপক (গোপনীয়)',
        l.principal,
        returned,
        Math.max(0, l.principal - returned),
        l.expectedReturnDate || '—',
        l.reason,
      ];
    }),
  ];
  const wsQard = XLSX.utils.aoa_to_sheet(qardRows);
  XLSX.utils.book_append_sheet(wb, wsQard, 'কর্জে_হাসানাহ');

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `al-amanah-hishab-${today}.xlsx`);
}

export function exportBackupJson(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `al-amanah-backup-${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
