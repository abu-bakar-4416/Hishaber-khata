import type { AppData, Member } from '../types';

export interface SummaryStats {
  openingIncome: number;
  openingOutflow: number;
  openingCash: number;
  newAdmission: number;
  newSavings: number;
  newWelfareIncome: number;
  totalNewReceipts: number;
  newWelfareExpense: number;
  newMiscExpense: number;
  newLotteryExpense: number;
  totalNewExpenses: number;
  totalSalesInvestmentNew: number;
  totalInstallmentsCollected: number;
  totalBusinessCost: number;
  totalBusinessSaleValue: number;
  totalBusinessExpectedProfit: number;
  totalBusinessReceivable: number;
  totalQardGivenNew: number;
  totalQardReturned: number;
  totalQardOutstanding: number;
  welfareTotalCollectedKnown: number;
  welfareTotalSpent: number;
  welfareBalance: number;
  totalIncomeAll: number;
  totalExpenseAndOutflowAll: number;
  cashInHand: number;
}

export interface PeriodSummary {
  receiptAdmission: number;
  receiptSavings: number;
  receiptWelfare: number;
  totalReceipts: number;
  welfareExpense: number;
  miscExpense: number;
  lotteryExpense: number;
  totalExpenses: number;
  installmentsCollected: number;
  qardReturned: number;
  newBusinessInvested: number;
  newQardGiven: number;
  netPeriodFlow: number;
}

export interface ProfitDistribution {
  totalProfit: number;
  officersPool: number; // ৩০%
  presidentShare: number; // কর্মকর্তা অংশের ২০%
  secretaryShare: number; // কর্মকর্তা অংশের ৪৫%
  cashierShare: number; // কর্মকর্তা অংশের ৩৫%
  reinvestedMemberShare: number; // ৭০% (৫ বছর ব্যবসায় পুনর্বিনিয়োগ)
}

export function calculateSummary(data: AppData): SummaryStats {
  const { opening, receipts, expenses, sales, loans } = data;

  const openingIncome = opening.admissionTotal + opening.combinedSavingsAndWelfare;
  const openingOutflow =
    opening.businessInvestment +
    opening.qardHasanahOutstanding +
    opening.welfareExpense +
    opening.miscExpense;
  const openingCash = openingIncome - openingOutflow;

  let newAdmission = 0;
  let newSavings = 0;
  let newWelfareIncome = 0;
  for (const r of receipts) {
    newAdmission += r.admissionAmount;
    newSavings += r.savingsAmount;
    newWelfareIncome += r.welfareAmount;
  }
  const totalNewReceipts = newAdmission + newSavings + newWelfareIncome;

  let newWelfareExpense = 0;
  let newMiscExpense = 0;
  let newLotteryExpense = 0;
  for (const e of expenses) {
    if (e.category === 'welfare') newWelfareExpense += e.amount;
    else if (e.category === 'lottery') newLotteryExpense += e.amount;
    else newMiscExpense += e.amount;
  }
  const totalNewExpenses = newWelfareExpense + newMiscExpense + newLotteryExpense;

  // 'sale-opening-1' প্রারম্ভিক বিনিয়োগ (৪,৮৭,৬২৫) এর অংশ; নতুন বিক্রয়ের costPrice হাতে টাকা কমায়
  let totalSalesInvestmentNew = 0;
  let totalInstallmentsCollected = 0;
  let totalBusinessCost = 0;
  let totalBusinessSaleValue = 0;

  for (const s of sales) {
    totalBusinessCost += s.costPrice;
    totalBusinessSaleValue += s.salePrice;
    if (s.id !== 'sale-opening-1') {
      totalSalesInvestmentNew += s.costPrice;
    }
    for (const inst of s.installments) {
      totalInstallmentsCollected += inst.amount;
    }
  }

  const totalBusinessExpectedProfit = totalBusinessSaleValue - totalBusinessCost;
  const totalBusinessReceivable = Math.max(0, totalBusinessSaleValue - totalInstallmentsCollected);

  // 'loan-opening-1' প্রারম্ভিক কর্জে হাসানাহ (২৬,৮৪০) এর অংশ
  let totalQardGivenNew = 0;
  let totalQardReturned = 0;
  let totalQardPrincipal = 0;
  for (const l of loans) {
    totalQardPrincipal += l.principal;
    if (l.id !== 'loan-opening-1') {
      totalQardGivenNew += l.principal;
    }
    for (const rep of l.repayments) {
      totalQardReturned += rep.amount;
    }
  }
  const totalQardOutstanding = Math.max(0, totalQardPrincipal - totalQardReturned);

  const welfareTotalCollectedKnown = opening.openingWelfareSplit + newWelfareIncome;
  const welfareTotalSpent = opening.welfareExpense + newWelfareExpense;
  const welfareBalance = welfareTotalCollectedKnown - welfareTotalSpent;

  const totalIncomeAll = openingIncome + totalNewReceipts + totalInstallmentsCollected + totalQardReturned;
  const totalExpenseAndOutflowAll =
    openingOutflow + totalNewExpenses + totalSalesInvestmentNew + totalQardGivenNew;
  const cashInHand =
    openingCash +
    totalNewReceipts +
    totalInstallmentsCollected +
    totalQardReturned -
    totalNewExpenses -
    totalSalesInvestmentNew -
    totalQardGivenNew;

  return {
    openingIncome,
    openingOutflow,
    openingCash,
    newAdmission,
    newSavings,
    newWelfareIncome,
    totalNewReceipts,
    newWelfareExpense,
    newMiscExpense,
    newLotteryExpense,
    totalNewExpenses,
    totalSalesInvestmentNew,
    totalInstallmentsCollected,
    totalBusinessCost,
    totalBusinessSaleValue,
    totalBusinessExpectedProfit,
    totalBusinessReceivable,
    totalQardGivenNew,
    totalQardReturned,
    totalQardOutstanding,
    welfareTotalCollectedKnown,
    welfareTotalSpent,
    welfareBalance,
    totalIncomeAll,
    totalExpenseAndOutflowAll,
    cashInHand,
  };
}

function matchesPeriod(isoDate: string, yearFilter: number | 'all', monthFilter: number | 'all'): boolean {
  if (yearFilter === 'all' && monthFilter === 'all') return true;
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return false;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  if (yearFilter !== 'all' && y !== yearFilter) return false;
  if (monthFilter !== 'all' && m !== monthFilter) return false;
  return true;
}

export function calculatePeriodSummary(
  data: AppData,
  yearFilter: number | 'all',
  monthFilter: number | 'all'
): PeriodSummary {
  let receiptAdmission = 0;
  let receiptSavings = 0;
  let receiptWelfare = 0;

  for (const r of data.receipts) {
    if (!matchesPeriod(r.date, yearFilter, monthFilter)) continue;
    receiptAdmission += r.admissionAmount;
    receiptSavings += r.savingsAmount;
    receiptWelfare += r.welfareAmount;
  }
  const totalReceipts = receiptAdmission + receiptSavings + receiptWelfare;

  let welfareExpense = 0;
  let miscExpense = 0;
  let lotteryExpense = 0;
  for (const e of data.expenses) {
    if (!matchesPeriod(e.date, yearFilter, monthFilter)) continue;
    if (e.category === 'welfare') welfareExpense += e.amount;
    else if (e.category === 'lottery') lotteryExpense += e.amount;
    else miscExpense += e.amount;
  }
  const totalExpenses = welfareExpense + miscExpense + lotteryExpense;

  let installmentsCollected = 0;
  let newBusinessInvested = 0;
  for (const s of data.sales) {
    if (s.id !== 'sale-opening-1' && matchesPeriod(s.date, yearFilter, monthFilter)) {
      newBusinessInvested += s.costPrice;
    }
    for (const inst of s.installments) {
      if (matchesPeriod(inst.date, yearFilter, monthFilter)) {
        installmentsCollected += inst.amount;
      }
    }
  }

  let qardReturned = 0;
  let newQardGiven = 0;
  for (const l of data.loans) {
    if (l.id !== 'loan-opening-1' && matchesPeriod(l.date, yearFilter, monthFilter)) {
      newQardGiven += l.principal;
    }
    for (const rep of l.repayments) {
      if (matchesPeriod(rep.date, yearFilter, monthFilter)) {
        qardReturned += rep.amount;
      }
    }
  }

  const netPeriodFlow =
    totalReceipts +
    installmentsCollected +
    qardReturned -
    totalExpenses -
    newBusinessInvested -
    newQardGiven;

  return {
    receiptAdmission,
    receiptSavings,
    receiptWelfare,
    totalReceipts,
    welfareExpense,
    miscExpense,
    lotteryExpense,
    totalExpenses,
    installmentsCollected,
    qardReturned,
    newBusinessInvested,
    newQardGiven,
    netPeriodFlow,
  };
}

export function calculateProfitDistribution(totalProfit: number): ProfitDistribution {
  const safeProfit = Math.max(0, Math.round(totalProfit));
  const officersPool = Math.round(safeProfit * 0.3);
  const presidentShare = Math.round(officersPool * 0.2);
  const secretaryShare = Math.round(officersPool * 0.45);
  const cashierShare = officersPool - presidentShare - secretaryShare;
  const reinvestedMemberShare = safeProfit - officersPool;

  return {
    totalProfit: safeProfit,
    officersPool,
    presidentShare,
    secretaryShare,
    cashierShare,
    reinvestedMemberShare,
  };
}

export function getMemberTotals(member: Member, data: AppData) {
  const memberReceipts = data.receipts.filter((r) => r.memberId === member.id);
  const receiptAdmission = memberReceipts.reduce((sum, r) => sum + r.admissionAmount, 0);
  const receiptSavings = memberReceipts.reduce((sum, r) => sum + r.savingsAmount, 0);
  const receiptWelfare = memberReceipts.reduce((sum, r) => sum + r.welfareAmount, 0);

  return {
    totalAdmission: member.admissionPaid + receiptAdmission,
    totalSavings: member.openingSavings + receiptSavings,
    totalWelfare: member.openingWelfare + receiptWelfare,
    totalDeposited:
      member.admissionPaid +
      member.openingSavings +
      member.openingWelfare +
      receiptAdmission +
      receiptSavings +
      receiptWelfare,
    receipts: memberReceipts,
  };
}
