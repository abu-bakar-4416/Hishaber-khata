'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import type { ActionResult } from '@/store/useAppData';
import type { AppData, UserSession } from '@/types';
import { calculateSummary, getMemberTotals } from '@/utils/calculations';
import {
  BN_MONTHS,
  formatBanglaNumber,
  formatDateBn,
  formatMemberNo,
  formatTaka,
  getDividendStatus2026,
  getDividendStatus2027,
  getMonthLabel,
} from '@/utils/format';
import { NumberInput } from './ui/NumberInput';
import { useToast } from './ui/ToastProvider';

export type NavTabKey = 'home' | 'ledger' | 'members' | 'business' | 'fund' | 'reports';

interface HomeViewProps {
  data: AppData;
  session: UserSession;
  onOpenDeposit: () => void;
  onOpenExpense: () => void;
  onUpdateOpeningSplit: (savings: number, welfare: number) => Promise<ActionResult>;
  onNavigateTab: (tab: NavTabKey) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  data,
  session,
  onOpenDeposit,
  onOpenExpense,
  onUpdateOpeningSplit,
  onNavigateTab,
}) => {
  const { showToast } = useToast();
  const summary = calculateSummary(data);
  const [showSplitForm, setShowSplitForm] = useState(false);
  const [savingsInput, setSavingsInput] = useState<number>(
    data.opening.openingSavingsSplit || data.opening.combinedSavingsAndWelfare
  );
  const [savingSplit, setSavingSplit] = useState(false);
  const [memberYearView, setMemberYearView] = useState<2026 | 2027>(2026);

  const isAdmin = session.role === 'admin';
  const isAuditor = session.role === 'auditor';
  const currentMember =
    session.role === 'member' && session.memberId
      ? data.members.find((m) => m.id === session.memberId) ?? null
      : null;

  // শেষ ৫টি লেনদেন (জমা, খরচ, কিস্তি ও কর্জে হাসানাহ ফেরতসহ)
  const recentItems = [
    ...data.receipts.map((r) => ({
      id: r.id,
      date: r.date,
      sortKey: `${r.date}-${r.createdAt}`,
      type: 'income' as const,
      title: `জমা — সদস্য #${formatMemberNo(r.memberId)} (${getMonthLabel(r.year, r.month)})`,
      sub: `রশিদ #${r.receiptNo || '—'}${r.isAdjustment ? ' (সংশোধনী)' : ''}`,
      amount: r.admissionAmount + r.savingsAmount + r.welfareAmount,
    })),
    ...data.expenses.map((e) => ({
      id: e.id,
      date: e.date,
      sortKey: `${e.date}-${e.createdAt}`,
      type: 'expense' as const,
      title: `খরচ — ${
        e.category === 'welfare'
          ? `কল্যাণ (${e.welfareSubcategory || 'সাধারণ'})`
          : e.category === 'lottery'
          ? 'লটারি পুরস্কার'
          : 'আনুষঙ্গিক'
      }`,
      sub: e.reason,
      amount: e.amount,
    })),
    ...data.sales.flatMap((s) =>
      s.installments.map((inst) => ({
        id: inst.id,
        date: inst.date,
        sortKey: `${inst.date}-${inst.id}`,
        type: 'income' as const,
        title: `কিস্তি আদায় — ${s.title}`,
        sub: inst.note || s.buyerName,
        amount: inst.amount,
      }))
    ),
    ...data.loans.flatMap((l) =>
      l.repayments.map((rep) => ({
        id: rep.id,
        date: rep.date,
        sortKey: `${rep.date}-${rep.id}`,
        type: 'income' as const,
        title: `কর্জে হাসানাহ ফেরত — ${l.borrowerName}`,
        sub: rep.note || l.reason,
        amount: rep.amount,
      }))
    ),
  ]
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .slice(0, 5);

  const handleSaveSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sav = Math.max(0, Math.min(data.opening.combinedSavingsAndWelfare, savingsInput));
    const wel = data.opening.combinedSavingsAndWelfare - sav;
    setSavingSplit(true);
    try {
      const res = await onUpdateOpeningSplit(sav, wel);
      if (!res.ok) {
        showToast(res.error || 'বিভাজন সংরক্ষণ করা যায়নি।', 'error');
        return;
      }
      showToast('প্রারম্ভিক সঞ্চয় ও কল্যাণ বিভাজন সংরক্ষিত হয়েছে।', 'success');
      setShowSplitForm(false);
    } finally {
      setSavingSplit(false);
    }
  };

  if (currentMember) {
    const memberTotals = getMemberTotals(currentMember, data);
    const paid2026Set = new Set(currentMember.paidMonths2026);
    const paid2027Set = new Set(currentMember.paidMonths2027);
    const activePaidSet = memberYearView === 2026 ? paid2026Set : paid2027Set;
    const divStatus2026 = getDividendStatus2026(currentMember.paidMonths2026.length);
    const divStatus2027 = getDividendStatus2027(
      currentMember.paidMonths2026,
      currentMember.paidMonths2027
    );

    return (
      <div className="space-y-4">
        <div className="islamic-hero-gradient text-white rounded-2xl p-5 sm:p-6 shadow-sm relative overflow-hidden">
          <img
            src="/logo.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -bottom-4 w-36 opacity-15 mix-blend-screen select-none"
          />
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-emerald-100">
                সদস্য #{formatMemberNo(currentMember.id)} • শেয়ার {formatBanglaNumber(currentMember.shares)}টি
              </p>
              <h2 className="text-[22px] font-bold mt-0.5">{currentMember.name}</h2>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  divStatus2026.tone === 'green'
                    ? 'bg-white text-[#0F7A4A]'
                    : divStatus2026.tone === 'amber'
                    ? 'bg-amber-200 text-amber-950'
                    : 'bg-red-200 text-red-950'
                }`}
              >
                ২০২৬: {divStatus2026.label}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-emerald-50">
                ২০২৭: {divStatus2027.label}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-white/20 flex items-baseline justify-between">
            <span className="text-sm text-emerald-100">আপনার মোট জমা</span>
            <span className="text-[32px] font-bold leading-none">
              {formatTaka(memberTotals.totalDeposited)}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-white/10 rounded-xl p-2.5 text-sm">
            <div>
              <div className="text-xs text-emerald-100">ভর্তি</div>
              <div className="font-bold">{formatTaka(memberTotals.totalAdmission)}</div>
            </div>
            <div>
              <div className="text-xs text-emerald-100">সঞ্চয়</div>
              <div className="font-bold">{formatTaka(memberTotals.totalSavings)}</div>
            </div>
            <div>
              <div className="text-xs text-emerald-100">কল্যাণ</div>
              <div className="font-bold">{formatTaka(memberTotals.totalWelfare)}</div>
            </div>
          </div>
        </div>

        {/* ১২ মাসের ঘর (২০২৬ ও ২০২৭) */}
        <div className="surface-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-lg font-bold">
                {memberYearView === 2026 ? '২০২৬' : '২০২৭'} সালের ১২ মাসের হিসাব
              </h3>
              <span className="text-xs font-semibold text-[#0F7A4A]">
                {formatBanglaNumber(activePaidSet.size)} / ১২ মাস পরিশোধ
              </span>
            </div>

            <div className="inline-flex bg-[#EEF3F0] p-1 rounded-xl">
              {([2026, 2027] as const).map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setMemberYearView(yr)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                    memberYearView === yr
                      ? 'bg-white text-[#0F7A4A] shadow-sm'
                      : 'text-[#4B5B54]'
                  }`}
                >
                  {yr === 2026 ? '২০২৬' : '২০২৭'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {BN_MONTHS.map((mName, idx) => {
              const monthNo = idx + 1;
              const isPaid = activePaidSet.has(monthNo);
              return (
                <div
                  key={mName}
                  className={`rounded-xl px-3 py-2.5 border text-sm flex items-center justify-between ${
                    isPaid
                      ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
                      : 'bg-red-50/70 border-red-200 text-[#B91C1C]'
                  }`}
                >
                  <span className="font-medium truncate">{mName}</span>
                  <span className="text-xs font-bold shrink-0 ml-1">
                    {isPaid ? 'জমা' : 'বকেয়া'}
                  </span>
                </div>
              );
            })}
          </div>

          {currentMember.paidMonths2026.length < 12 && (
            <p className="mt-3 text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              নিয়ম অনুযায়ী ২০২৬ সালের ১২ মাস পরিশোধ না হলে ২০২৭ সালের সঞ্চয় নেওয়া হবে না।
            </p>
          )}
          {memberYearView === 2027 && (
            <p className="mt-2 text-xs text-[#5A6C63]">
              জানুয়ারি ২০২৭ থেকে টানা ৫ মাস বিলম্ব হলে ঐ বছরের লভ্যাংশ প্রযোজ্য হবে না।
            </p>
          )}
        </div>

        {/* সমিতির সারসংক্ষেপ */}
        <div className="surface-card p-5 space-y-3">
          <h3 className="text-lg font-bold">সমিতির সারসংক্ষেপ</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F0F7F3] p-3.5 border border-[#D4E7DC]">
              <div className="text-xs text-[#4C5F56]">হাতে থাকা টাকা</div>
              <div className="text-xl font-bold text-[#0F7A4A] mt-0.5">{formatTaka(summary.cashInHand)}</div>
            </div>
            <div className="rounded-xl bg-[#FFF8EB] p-3.5 border border-[#F2DFB6]">
              <div className="text-xs text-[#6B5423]">ব্যবসায় বিনিয়োগ</div>
              <div className="text-xl font-bold text-[#B7791F] mt-0.5">
                {formatTaka(summary.totalBusinessCost)}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/60 p-3.5 border border-emerald-200">
              <div className="text-xs text-[#4C5F56]">মোট আয় (শুরু + নতুন)</div>
              <div className="text-lg font-bold text-[#15803D] mt-0.5">
                {formatTaka(summary.totalIncomeAll)}
              </div>
            </div>
            <div className="rounded-xl bg-red-50/60 p-3.5 border border-red-200">
              <div className="text-xs text-[#4C5F56]">মোট ব্যয় ও বিনিয়োগ</div>
              <div className="text-lg font-bold text-[#B91C1C] mt-0.5">
                {formatTaka(summary.totalExpenseAndOutflowAll)}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={() => onNavigateTab('business')} className="btn-secondary flex-1 text-sm">
              ব্যবসার হিসাব দেখুন
            </button>
            <button type="button" onClick={() => onNavigateTab('fund')} className="btn-secondary flex-1 text-sm">
              ফান্ড ও লভ্যাংশ দেখুন
            </button>
          </div>
        </div>

        {/* নিজের রশিদ */}
        <div className="surface-card p-5">
          <h3 className="text-lg font-bold mb-3">আপনার জমার রশিদসমূহ</h3>
          {memberTotals.receipts.length === 0 ? (
            <p className="text-sm text-[#5A6C63]">
              অ্যাপ চালুর পর আপনার কোনো নতুন রশিদ এখনো যুক্ত হয়নি। প্রারম্ভিক জমা উপরে মোট হিসেবে যুক্ত আছে।
            </p>
          ) : (
            <div className="space-y-2">
              {memberTotals.receipts.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9F8] border border-[#E2EAE6]">
                  <div>
                    <div className="font-semibold text-sm">{getMonthLabel(r.year, r.month)}</div>
                    <div className="text-xs text-[#5A6C63]">
                      {formatDateBn(r.date)} • বই #{r.bookNo || '—'} • রশিদ #{r.receiptNo || '—'}
                    </div>
                  </div>
                  <div className="font-bold text-[#15803D]">
                    +{formatTaka(r.admissionAmount + r.savingsAmount + r.welfareAmount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // অ্যাডমিন (ক্যাশিয়ার) ও নিরীক্ষক হোম
  return (
    <div className="space-y-4">
      <div className="islamic-hero-gradient text-white rounded-2xl p-5 sm:p-6 shadow-sm relative overflow-hidden">
        <img
          src="/logo.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-2 w-36 opacity-15 mix-blend-screen select-none"
        />
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-100 text-sm font-medium">
            <Wallet className="w-4 h-4" />
            <span>হাতে আছে (সর্বমোট)</span>
          </div>
          <span className="text-xs bg-white/15 px-2.5 py-1 rounded-full">
            শুরু: {formatTaka(summary.openingCash)}
          </span>
        </div>

        <div className="text-[32px] sm:text-[36px] font-bold mt-2 leading-tight">
          {formatTaka(summary.cashInHand)}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="bg-white/10 rounded-xl p-3">
            <div className="flex items-center gap-1 text-xs text-emerald-100">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>মোট আয় / জমা</span>
            </div>
            <div className="text-lg font-bold mt-0.5">{formatTaka(summary.totalIncomeAll)}</div>
          </div>
          <div className="bg-white/10 rounded-xl p-3">
            <div className="flex items-center gap-1 text-xs text-emerald-100">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>মোট ব্যয় ও বিনিয়োগ</span>
            </div>
            <div className="text-lg font-bold mt-0.5">
              {formatTaka(summary.totalExpenseAndOutflowAll)}
            </div>
          </div>
        </div>
      </div>

      {isAdmin ? (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onOpenDeposit} className="btn-primary text-base">
            <PlusCircle className="w-5 h-5" />
            জমা নিন
          </button>
          <button
            type="button"
            onClick={onOpenExpense}
            className="min-h-[48px] rounded-xl bg-[#B91C1C] hover:bg-[#991b1b] text-white font-semibold px-4 flex items-center justify-center gap-2 cursor-pointer transition shadow-sm"
          >
            <ArrowUpRight className="w-5 h-5" />
            খরচ লিখুন
          </button>
        </div>
      ) : isAuditor ? (
        <div className="bg-[#FFF9ED] border border-[#F0DCAD] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-[#6B5423]">
            <ClipboardCheck className="w-5 h-5 text-[#B7791F] shrink-0" />
            <span>নিরীক্ষক মোড: আপনি সব হিসাব যাচাই ও মাস-বন্ধ করতে পারবেন।</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="btn-secondary !min-h-[40px] text-sm"
          >
            মাস বন্ধ ও নিরীক্ষা
          </button>
        </div>
      ) : null}

      {/* শুরুর সঞ্চয় ও কল্যাণ আলাদা করার সতর্কতা */}
      {data.opening.openingSavingsSplit === 0 && data.opening.openingWelfareSplit === 0 ? (
        <div className="bg-[#FFF8EB] border border-[#ECCF8E] rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B7791F] shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-bold text-[#7C5212]">
                শুরুর সঞ্চয় ও কল্যাণ ({formatTaka(data.opening.combinedSavingsAndWelfare)}) এখনো আলাদা করা হয়নি
              </h3>
              <p className="text-sm text-[#6B5423] mt-1">
                কল্যাণ ফান্ডের প্রকৃত অবশিষ্ট দেখতে রশিদ মিলিয়ে প্রারম্ভিক সঞ্চয় ও কল্যাণ আলাদা করুন।
              </p>
              {isAdmin &&
                (!showSplitForm ? (
                  <button
                    type="button"
                    onClick={() => setShowSplitForm(true)}
                    className="mt-2.5 text-sm font-semibold text-[#B7791F] underline cursor-pointer"
                  >
                    এখন আলাদা অঙ্ক লিখুন
                  </button>
                ) : (
                  <form onSubmit={handleSaveSplit} className="mt-3 flex flex-wrap items-end gap-2">
                    <div>
                      <label className="block text-xs font-semibold mb-1">প্রারম্ভিক সঞ্চয় (টাকা)</label>
                      <NumberInput
                        value={savingsInput}
                        onChange={setSavingsInput}
                        min={0}
                        max={data.opening.combinedSavingsAndWelfare}
                        className="input-field !min-h-[42px] w-44"
                      />
                    </div>
                    <div className="text-sm text-[#5A471D] pb-2">
                      কল্যাণ হবে:{' '}
                      <span className="font-bold">
                        {formatTaka(
                          Math.max(0, data.opening.combinedSavingsAndWelfare - (Number(savingsInput) || 0))
                        )}
                      </span>
                    </div>
                    <button
                      type="submit"
                      disabled={savingSplit}
                      className="btn-primary !min-h-[42px] !py-1.5 text-sm disabled:opacity-60"
                    >
                      {savingSplit ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ'}
                    </button>
                  </form>
                ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2 text-[#15803D] font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              প্রারম্ভিক বিভাজন: সঞ্চয় {formatTaka(data.opening.openingSavingsSplit)} + কল্যাণ{' '}
              {formatTaka(data.opening.openingWelfareSplit)}
            </span>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowSplitForm((v) => !v)}
              className="text-xs font-semibold text-[#0F7A4A] underline cursor-pointer"
            >
              বদলান
            </button>
          )}
        </div>
      )}

      {showSplitForm && isAdmin && data.opening.openingSavingsSplit > 0 && (
        <form onSubmit={handleSaveSplit} className="surface-card p-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">প্রারম্ভিক সঞ্চয় (টাকা)</label>
            <NumberInput
              value={savingsInput}
              onChange={setSavingsInput}
              min={0}
              max={data.opening.combinedSavingsAndWelfare}
              className="input-field !min-h-[42px] w-44"
            />
          </div>
          <div className="text-sm text-[#5A471D] pb-2">
            কল্যাণ:{' '}
            <span className="font-bold">
              {formatTaka(
                Math.max(0, data.opening.combinedSavingsAndWelfare - (Number(savingsInput) || 0))
              )}
            </span>
          </div>
          <button type="submit" disabled={savingSplit} className="btn-primary !min-h-[42px] text-sm">
            আপডেট করুন
          </button>
        </form>
      )}

      {/* প্রারম্ভিক হিসাব (২০ নভেম্বর ২০২৬) */}
      <div className="surface-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold">শুরুর হিসাব ({formatDateBn(data.opening.asOfDate)})</h3>
          <span className="text-xs text-[#5A6C63]">মিটিং অনুযায়ী</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm">
          <div className="p-3 rounded-xl bg-[#F7F9F8]">
            <div className="text-xs text-[#5A6C63]">ভর্তি</div>
            <div className="font-bold text-[#15803D]">{formatTaka(data.opening.admissionTotal)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F9F8]">
            <div className="text-xs text-[#5A6C63]">সঞ্চয় ও কল্যাণ</div>
            <div className="font-bold text-[#15803D]">
              {formatTaka(data.opening.combinedSavingsAndWelfare)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F9F8]">
            <div className="text-xs text-[#5A6C63]">ব্যবসায় বিনিয়োগ</div>
            <div className="font-bold text-[#B7791F]">{formatTaka(data.opening.businessInvestment)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F9F8]">
            <div className="text-xs text-[#5A6C63]">কর্জে হাসানাহ</div>
            <div className="font-bold">{formatTaka(data.opening.qardHasanahOutstanding)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F9F8]">
            <div className="text-xs text-[#5A6C63]">কল্যাণ খরচ</div>
            <div className="font-bold text-[#B91C1C]">{formatTaka(data.opening.welfareExpense)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F9F8]">
            <div className="text-xs text-[#5A6C63]">আনুষঙ্গিক খরচ</div>
            <div className="font-bold text-[#B91C1C]">{formatTaka(data.opening.miscExpense)}</div>
          </div>
        </div>
      </div>

      {/* শেষ ৫টি লেনদেন */}
      <div className="surface-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold">শেষ ৫টি লেনদেন</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="text-sm font-semibold text-[#0F7A4A] hover:underline cursor-pointer"
          >
            সব লেনদেন দেখুন
          </button>
        </div>

        {recentItems.length === 0 ? (
          <p className="text-sm text-[#5A6C63]">
            এখনো কোনো নতুন লেনদেন যুক্ত হয়নি। “জমা নিন” বা “খরচ লিখুন” বোতাম চাপুন।
          </p>
        ) : (
          <div className="space-y-2.5">
            {recentItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F9F8] border border-[#E6ECE9]"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{item.title}</div>
                  <div className="text-xs text-[#5A6C63] truncate">
                    {formatDateBn(item.date)} • {item.sub}
                  </div>
                </div>
                <div
                  className={`font-bold text-base shrink-0 ${
                    item.type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {item.type === 'income' ? '+' : '-'}
                  {formatTaka(item.amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
