export type UserRole = 'admin' | 'auditor' | 'member';

export interface UserSession {
  role: UserRole;
  memberId?: number;
  label: string;
}

export interface Member {
  id: number;
  name: string;
  phone: string;
  address: string;
  shares: number;
  paidMonths2026: number[];
  paidMonths2027: number[];
  admissionPaid: number;
  openingSavings: number;
  openingWelfare: number;
  note?: string;
}

export interface ReceiptEntry {
  id: string;
  date: string;
  memberId: number;
  bookNo: string;
  receiptNo: string;
  year: number;
  month: number; // 0 = ভর্তি/অন্যান্য, 1..12 = মাস
  admissionAmount: number;
  savingsAmount: number;
  welfareAmount: number;
  note?: string;
  isAdjustment?: boolean;
  adjustsId?: string;
  createdAt: string;
}

export type ExpenseCategory = 'welfare' | 'misc' | 'lottery';
export type WelfareSubcategory = 'শিক্ষা' | 'চিকিৎসা' | 'স্বাবলম্বী';

export interface ExpenseEntry {
  id: string;
  date: string;
  category: ExpenseCategory;
  welfareSubcategory?: WelfareSubcategory;
  beneficiaryName?: string;
  amount: number;
  reason: string;
  voucherRef?: string;
  voucherImageDataUrl?: string;
  isAdjustment?: boolean;
  adjustsId?: string;
  createdAt: string;
}

export interface InstallmentPayment {
  id: string;
  saleId: string;
  date: string;
  amount: number;
  note?: string;
}

export interface BusinessSale {
  id: string;
  date: string;
  title: string;
  buyerName: string;
  buyerPhone?: string;
  costPrice: number;
  salePrice: number;
  totalInstallments: number;
  dueDate: string;
  note?: string;
  installments: InstallmentPayment[];
}

export interface LoanRepayment {
  id: string;
  date: string;
  amount: number;
  note?: string;
}

export interface QardLoan {
  id: string;
  date: string;
  borrowerName: string;
  memberId?: number;
  principal: number;
  expectedReturnDate?: string;
  reason: string;
  repayments: LoanRepayment[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
}

export interface ClosedMonth {
  id: string;
  year: number;
  month: number;
  cashCounted: number;
  bankBalance: number;
  systemCash: number;
  note?: string;
  closedBy: string;
  closedAt: string;
}

export interface OpeningBalance {
  asOfDate: string;
  admissionTotal: number;
  combinedSavingsAndWelfare: number;
  openingSavingsSplit: number;
  openingWelfareSplit: number;
  businessInvestment: number;
  qardHasanahOutstanding: number;
  welfareExpense: number;
  miscExpense: number;
}

export interface AppSettings {
  organizationName: string;
  shareMonthlyAmount: number; // ৫০০ টাকা প্রতি শেয়ার
  welfareMonthlyAmount: number; // ২০ টাকা প্রতি মাসে ফিক্সড
  adminPassword: string;
  auditorPassword?: string;
}

export interface MemberBandStats {
  total: number;
  b0: number;
  b17: number;
  b812: number;
}

export interface AppData {
  settings: AppSettings;
  opening: OpeningBalance;
  members: Member[];
  memberBandStats?: MemberBandStats;
  receipts: ReceiptEntry[];
  expenses: ExpenseEntry[];
  sales: BusinessSale[];
  loans: QardLoan[];
  auditLog: AuditLogEntry[];
  closedMonths?: ClosedMonth[];
}
