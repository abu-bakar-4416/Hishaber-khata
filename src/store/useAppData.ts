'use client';

import { useCallback, useEffect, useState } from 'react';
import { INITIAL_APP_DATA } from '@/data/initialData';
import type {
  AppData,
  BusinessSale,
  ClosedMonth,
  ExpenseEntry,
  InstallmentPayment,
  LoanRepayment,
  Member,
  MemberBandStats,
  QardLoan,
  ReceiptEntry,
  UserRole,
  UserSession,
} from '@/types';
import { getMemberExpectedPasswords, toBanglaDigits, toEnglishDigits } from '@/utils/format';

const STORAGE_KEY = 'al_amanah_hishab_data_v1';
const LOCAL_SESSION_KEY = 'al_amanah_hishab_session_v1';

export interface ActionResult {
  ok: boolean;
  error?: string;
}

function loadStoredData(): AppData {
  if (typeof window === 'undefined') return INITIAL_APP_DATA;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_APP_DATA;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed.members || !parsed.opening || !parsed.settings) {
      return INITIAL_APP_DATA;
    }
    return {
      ...INITIAL_APP_DATA,
      ...parsed,
      settings: { ...INITIAL_APP_DATA.settings, ...parsed.settings },
      opening: { ...INITIAL_APP_DATA.opening, ...parsed.opening },
      receipts: parsed.receipts ?? [],
      expenses: parsed.expenses ?? [],
      sales: parsed.sales ?? INITIAL_APP_DATA.sales,
      loans: parsed.loans ?? INITIAL_APP_DATA.loans,
      auditLog: parsed.auditLog ?? INITIAL_APP_DATA.auditLog,
      closedMonths: parsed.closedMonths ?? [],
    };
  } catch {
    return INITIAL_APP_DATA;
  }
}

function loadLocalSession(): UserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserSession) : null;
  } catch {
    return null;
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T & { ok?: boolean; error?: string; unauthorized?: boolean }> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
  const payload = (await res.json().catch(() => ({}))) as T & {
    ok?: boolean;
    error?: string;
    unauthorized?: boolean;
  };
  return payload;
}

export function useAppData() {
  const [data, setData] = useState<AppData>(INITIAL_APP_DATA);
  const [session, setSession] = useState<UserSession | null>(null);
  const [isCloudMode, setIsCloudMode] = useState<boolean>(true);
  const [initializing, setInitializing] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string>('');

  const fetchCloudData = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    setSyncError('');
    try {
      const res = await apiJson<{
        data?: AppData;
        session?: UserSession;
        memberBandStats?: MemberBandStats;
      }>('/api/data');

      if (!res.ok || !res.data) {
        if (res.unauthorized) {
          setSession(null);
          return false;
        }
        setSyncError(res.error || 'ডেটাবেজ থেকে তথ্য আনা যায়নি।');
        return false;
      }

      setData({
        ...INITIAL_APP_DATA,
        ...res.data,
        closedMonths: res.data.closedMonths ?? [],
        memberBandStats: res.memberBandStats,
      });
      if (res.session) {
        setSession(res.session);
      }
      return true;
    } catch {
      setSyncError('সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট যাচাই করুন।');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  // প্রাথমিক সেশন ও ক্লাউড মোড যাচাই
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiJson<{
          isCloudMode?: boolean;
          session?: UserSession | null;
        }>('/api/auth/session');

        if (!active) return;

        const cloud = Boolean(res.isCloudMode);
        setIsCloudMode(cloud);

        if (cloud) {
          if (res.session) {
            setSession(res.session);
            await fetchCloudData();
          }
        } else {
          setData(loadStoredData());
          setSession(loadLocalSession());
        }
      } catch {
        if (!active) return;
        setIsCloudMode(false);
        setData(loadStoredData());
        setSession(loadLocalSession());
      } finally {
        if (active) setInitializing(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [fetchCloudData]);

  // লোকাল মোডে localStorage-এ সংরক্ষণ
  useEffect(() => {
    if (!initializing && !isCloudMode && typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  }, [data, isCloudMode, initializing]);

  useEffect(() => {
    if (!initializing && !isCloudMode && typeof window !== 'undefined') {
      if (session) {
        localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(LOCAL_SESSION_KEY);
      }
    }
  }, [session, isCloudMode, initializing]);

  const login = async (
    role: UserRole,
    memberIdInput: string,
    passwordInput: string
  ): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson<{ session?: UserSession }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ role, memberIdInput, passwordInput }),
      });

      if (!res.ok || !res.session) {
        return {
          ok: false,
          error: res.error || 'লগইন করা যায়নি। ইন্টারনেট ও Supabase সেটআপ যাচাই করুন।',
        };
      }

      setSession(res.session);
      await fetchCloudData();
      return { ok: true };
    }

    // লোকাল মোড
    if (role === 'admin') {
      if (passwordInput.trim() === data.settings.adminPassword) {
        setSession({ role: 'admin', label: 'অ্যাডমিন (ক্যাশিয়ার)' });
        return { ok: true };
      }
      return { ok: false, error: 'অ্যাডমিন পাসওয়ার্ড সঠিক নয়।' };
    }

    if (role === 'auditor') {
      const expectedAuditor = data.settings.auditorPassword || 'auditor';
      if (passwordInput.trim() === expectedAuditor) {
        setSession({ role: 'auditor', label: 'নিরীক্ষক' });
        return { ok: true };
      }
      return { ok: false, error: 'নিরীক্ষক পাসওয়ার্ড সঠিক নয়।' };
    }

    const memberNo = Number(toEnglishDigits(memberIdInput).trim());
    if (!Number.isInteger(memberNo) || memberNo < 1) {
      return { ok: false, error: 'সঠিক সদস্য নম্বর লিখুন (যেমন: ১ বা ১২)।' };
    }
    const member = data.members.find((m) => m.id === memberNo);
    if (!member) {
      return { ok: false, error: `সদস্য নম্বর ${toBanglaDigits(memberNo)} খুঁজে পাওয়া যায়নি।` };
    }
    const enteredPwd = toEnglishDigits(passwordInput).trim();
    const validPwds = getMemberExpectedPasswords(member.id, member.phone);
    if (!validPwds.includes(enteredPwd)) {
      return {
        ok: false,
        error: 'পাসওয়ার্ড মেলেনি। নম্বর থাকলে শেষ ৪ ডিজিট, নম্বর না থাকলে 00 + সদস্য নম্বর দিন।',
      };
    }

    setSession({
      role: 'member',
      memberId: member.id,
      label: `${member.name} (সদস্য #${toBanglaDigits(member.id)})`,
    });
    return { ok: true };
  };

  const logout = async () => {
    if (isCloudMode) {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    setSession(null);
    setSyncError('');
  };

  const addAudit = (prev: AppData, action: string, details: string): AppData['auditLog'] => [
    {
      id: uid('audit'),
      timestamp: new Date().toISOString(),
      actor: session?.label ?? 'অ্যাডমিন',
      action,
      details,
    },
    ...prev.auditLog,
  ];

  const addReceipt = async (
    entry: Omit<ReceiptEntry, 'id' | 'createdAt'>,
    markMonthPaid: boolean
  ): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/receipts', {
        method: 'POST',
        body: JSON.stringify({ entry, markMonthPaid }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'সংরক্ষণ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    const normalizedReceipt = entry.receiptNo.trim();
    const member = data.members.find((m) => m.id === entry.memberId);
    if (!member) return { ok: false, error: 'সদস্য খুঁজে পাওয়া যায়নি।' };

    if (!entry.isAdjustment) {
      if (!normalizedReceipt) {
        return { ok: false, error: 'রশিদ নম্বর লেখা আবশ্যক।' };
      }
      if (entry.year === 2027 && member.paidMonths2026.length < 12) {
        return { ok: false, error: '২০২৬ সালের ১২ মাস পরিশোধ না হলে ২০২৭ সালের সঞ্চয় নেওয়া যাবে না।' };
      }
      const isClosed = (data.closedMonths ?? []).some(
        (cm) => cm.year === entry.year && cm.month === entry.month
      );
      if (isClosed) {
        return { ok: false, error: 'এই মাস নিরীক্ষক কর্তৃক বন্ধ করা হয়েছে; শুধু সংশোধনী দেওয়া যাবে।' };
      }
      const duplicate = data.receipts.some(
        (r) => !r.isAdjustment && r.receiptNo.trim().toLowerCase() === normalizedReceipt.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: `রশিদ নম্বর "${normalizedReceipt}" আগে থেকেই ব্যবহৃত হয়েছে।` };
      }
    }

    setData((prev) => {
      const newReceipt: ReceiptEntry = {
        ...entry,
        receiptNo: normalizedReceipt,
        id: uid('rcpt'),
        createdAt: new Date().toISOString(),
      };

      const updatedMembers = prev.members.map((m) => {
        if (m.id !== entry.memberId || !markMonthPaid || entry.month < 1 || entry.month > 12) {
          return m;
        }
        if (entry.year === 2026) {
          const next = Array.from(new Set([...m.paidMonths2026, entry.month])).sort((a, b) => a - b);
          return { ...m, paidMonths2026: next };
        }
        if (entry.year === 2027) {
          const next = Array.from(new Set([...m.paidMonths2027, entry.month])).sort((a, b) => a - b);
          return { ...m, paidMonths2027: next };
        }
        return m;
      });

      const total = entry.admissionAmount + entry.savingsAmount + entry.welfareAmount;
      return {
        ...prev,
        members: updatedMembers,
        receipts: [newReceipt, ...prev.receipts],
        auditLog: addAudit(
          prev,
          entry.isAdjustment ? 'জমা সংশোধনী' : 'নতুন জমা',
          `সদস্য #${entry.memberId}, রশিদ #${normalizedReceipt || 'নেই'}, মোট ৳${total}`
        ),
      };
    });

    return { ok: true };
  };

  const addExpense = async (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/expenses', {
        method: 'POST',
        body: JSON.stringify(entry),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'খরচ সংরক্ষণ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    if (!entry.isAdjustment && entry.category === 'lottery' && entry.amount > 500) {
      return { ok: false, error: 'নিয়ম অনুযায়ী লটারি পুরস্কার সর্বোচ্চ ৳৫০০ হতে পারে।' };
    }

    setData((prev) => {
      const newExp: ExpenseEntry = {
        ...entry,
        id: uid('exp'),
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        expenses: [newExp, ...prev.expenses],
        auditLog: addAudit(
          prev,
          entry.isAdjustment ? 'খরচ সংশোধনী' : 'নতুন খরচ',
          `${entry.category === 'welfare' ? 'কল্যাণ' : entry.category === 'lottery' ? 'লটারি' : 'আনুষঙ্গিক'}: ৳${entry.amount} — ${entry.reason}`
        ),
      };
    });
    return { ok: true };
  };

  const updateMember = async (updated: Member): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/members', {
        method: 'POST',
        body: JSON.stringify({ member: updated, isCreate: false }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'সদস্যের তথ্য আপডেট করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === updated.id ? updated : m)),
      auditLog: addAudit(prev, 'সদস্য তথ্য হালনাগাদ', `সদস্য #${updated.id} (${updated.name})`),
    }));
    return { ok: true };
  };

  const addMember = async (member: Omit<Member, 'id'>): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/members', {
        method: 'POST',
        body: JSON.stringify({ member, isCreate: true }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'নতুন সদস্য যোগ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => {
      const maxId = prev.members.reduce((max, m) => Math.max(max, m.id), 0);
      const nextMember: Member = { ...member, id: maxId + 1 };
      return {
        ...prev,
        members: [...prev.members, nextMember],
        auditLog: addAudit(prev, 'নতুন সদস্য যুক্ত', `সদস্য #${nextMember.id} (${nextMember.name})`),
      };
    });
    return { ok: true };
  };

  const addSale = async (sale: Omit<BusinessSale, 'id' | 'installments'>): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/sales', {
        method: 'POST',
        body: JSON.stringify(sale),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'বিক্রি যোগ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => {
      const newSale: BusinessSale = {
        ...sale,
        id: uid('sale'),
        installments: [],
      };
      return {
        ...prev,
        sales: [newSale, ...prev.sales],
        auditLog: addAudit(prev, 'নতুন বই মুরাবাহা বিক্রি', `${sale.title} (${sale.buyerName}) — ৳${sale.salePrice}`),
      };
    });
    return { ok: true };
  };

  const addInstallment = async (
    saleId: string,
    inst: Omit<InstallmentPayment, 'id' | 'saleId'>
  ): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson(`/api/sales/${encodeURIComponent(saleId)}/installments`, {
        method: 'POST',
        body: JSON.stringify(inst),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'কিস্তি সংরক্ষণ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => ({
      ...prev,
      sales: prev.sales.map((s) =>
        s.id === saleId
          ? {
              ...s,
              installments: [{ ...inst, id: uid('inst'), saleId }, ...s.installments],
            }
          : s
      ),
      auditLog: addAudit(prev, 'ব্যবসার কিস্তি আদায়', `চালান ${saleId} — ৳${inst.amount}`),
    }));
    return { ok: true };
  };

  const addLoan = async (loan: Omit<QardLoan, 'id' | 'repayments'>): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/loans', {
        method: 'POST',
        body: JSON.stringify(loan),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'কর্জে হাসানাহ সংরক্ষণ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => ({
      ...prev,
      loans: [{ ...loan, id: uid('loan'), repayments: [] }, ...prev.loans],
      auditLog: addAudit(prev, 'নতুন কর্জে হাসানাহ', `${loan.borrowerName} — ৳${loan.principal}`),
    }));
    return { ok: true };
  };

  const addLoanRepayment = async (
    loanId: string,
    rep: Omit<LoanRepayment, 'id'>
  ): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson(`/api/loans/${encodeURIComponent(loanId)}/repayments`, {
        method: 'POST',
        body: JSON.stringify(rep),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'ফেরত সংরক্ষণ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId ? { ...l, repayments: [{ ...rep, id: uid('rep') }, ...l.repayments] } : l
      ),
      auditLog: addAudit(prev, 'কর্জে হাসানাহ ফেরত', `ঋণ ${loanId} — ৳${rep.amount}`),
    }));
    return { ok: true };
  };

  const updateOpeningSplit = async (savingsSplit: number, welfareSplit: number): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/settings/opening-split', {
        method: 'PATCH',
        body: JSON.stringify({ savingsSplit, welfareSplit }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'বিভাজন সংরক্ষণ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => ({
      ...prev,
      opening: {
        ...prev.opening,
        openingSavingsSplit: savingsSplit,
        openingWelfareSplit: welfareSplit,
      },
      auditLog: addAudit(
        prev,
        'প্রারম্ভিক সঞ্চয় ও কল্যাণ বিভাজন',
        `সঞ্চয় ৳${savingsSplit}, কল্যাণ ৳${welfareSplit}`
      ),
    }));
    return { ok: true };
  };

  const updateAdminPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/settings/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    if (currentPassword.trim() !== data.settings.adminPassword) {
      return { ok: false, error: 'বর্তমান অ্যাডমিন পাসওয়ার্ড সঠিক নয়।' };
    }

    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, adminPassword: newPassword },
      auditLog: addAudit(prev, 'অ্যাডমিন পাসওয়ার্ড পরিবর্তন', 'অ্যাডমিন পাসওয়ার্ড আপডেট করা হয়েছে।'),
    }));
    return { ok: true };
  };

  const closeMonth = async (payload: {
    year: number;
    month: number;
    cashCounted: number;
    bankBalance: number;
    systemCash: number;
    note: string;
  }): Promise<ActionResult> => {
    if (isCloudMode) {
      const res = await apiJson('/api/audit/close-month', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'মাস বন্ধ করা যায়নি।' };
      }
      await fetchCloudData();
      return { ok: true };
    }

    setData((prev) => {
      const closed: ClosedMonth = {
        id: `close-${payload.year}-${String(payload.month).padStart(2, '0')}`,
        year: payload.year,
        month: payload.month,
        cashCounted: payload.cashCounted,
        bankBalance: payload.bankBalance,
        systemCash: payload.systemCash,
        note: payload.note,
        closedBy: session?.label ?? 'নিরীক্ষক',
        closedAt: new Date().toISOString(),
      };
      const others = (prev.closedMonths ?? []).filter(
        (cm) => !(cm.year === payload.year && cm.month === payload.month)
      );
      return {
        ...prev,
        closedMonths: [closed, ...others],
        auditLog: addAudit(
          prev,
          'মাস বন্ধ ও নিরীক্ষা',
          `${payload.year}-${String(payload.month).padStart(2, '0')} • হাতে: ৳${payload.cashCounted}, ব্যাংক: ৳${payload.bankBalance}`
        ),
      };
    });
    return { ok: true };
  };

  const importBackupJson = (jsonText: string): ActionResult => {
    if (isCloudMode) {
      return { ok: false, error: 'অনলাইন মোডে ডেটা সরাসরি Supabase-এ সংরক্ষিত হয়।' };
    }
    try {
      const parsed = JSON.parse(jsonText) as AppData;
      if (!parsed.members || !parsed.opening || !parsed.settings) {
        return { ok: false, error: 'ফাইলটি সঠিক ব্যাকআপ ফরম্যাটে নেই।' };
      }
      setData(parsed);
      return { ok: true };
    } catch {
      return { ok: false, error: 'JSON ফাইল পড়া যায়নি।' };
    }
  };

  const resetToInitial = () => {
    if (!isCloudMode) {
      setData(INITIAL_APP_DATA);
    }
  };

  const refresh = () => {
    if (isCloudMode) {
      void fetchCloudData();
    }
  };

  return {
    data,
    session,
    initializing,
    loading,
    syncError,
    isCloudMode,
    login,
    logout,
    refresh,
    addReceipt,
    addExpense,
    updateMember,
    addMember,
    addSale,
    addInstallment,
    addLoan,
    addLoanRepayment,
    updateOpeningSplit,
    updateAdminPassword,
    closeMonth,
    importBackupJson,
    resetToInitial,
  };
}
