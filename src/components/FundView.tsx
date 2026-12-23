'use client';

import React, { useMemo, useState } from 'react';
import { Award, HeartHandshake, Image as ImageIcon, Percent } from 'lucide-react';
import type { AppData, UserSession } from '@/types';
import { calculateProfitDistribution, calculateSummary } from '@/utils/calculations';
import { formatBanglaNumber, formatDateBn, formatMemberNo, formatTaka } from '@/utils/format';
import { Modal } from './ui/Modal';
import { NumberInput } from './ui/NumberInput';

interface FundViewProps {
  data: AppData;
  session: UserSession;
}

export const FundView: React.FC<FundViewProps> = ({ data, session }) => {
  const isAdmin = session.role === 'admin';
  const summary = calculateSummary(data);
  const [simulatedProfit, setSimulatedProfit] = useState<number>(
    Math.max(0, summary.totalBusinessExpectedProfit)
  );
  const [previewVoucher, setPreviewVoucher] = useState<string | null>(null);

  const welfareExpenses = data.expenses.filter((e) => e.category === 'welfare');
  const lotteryExpenses = data.expenses.filter((e) => e.category === 'lottery');

  const bySubcategory = {
    শিক্ষা: welfareExpenses
      .filter((e) => e.welfareSubcategory === 'শিক্ষা')
      .reduce((s, e) => s + e.amount, 0),
    চিকিৎসা: welfareExpenses
      .filter((e) => e.welfareSubcategory === 'চিকিৎসা')
      .reduce((s, e) => s + e.amount, 0),
    স্বাবলম্বী: welfareExpenses
      .filter((e) => e.welfareSubcategory === 'স্বাবলম্বী')
      .reduce((s, e) => s + e.amount, 0),
  };

  const profitSplit = useMemo(() => calculateProfitDistribution(simulatedProfit), [simulatedProfit]);

  const regularSaversCount = useMemo(() => {
    if (session.role === 'member' && data.memberBandStats) {
      return data.memberBandStats.b812;
    }
    return data.members.filter((m) => m.paidMonths2026.length >= 8).length;
  }, [data.members, data.memberBandStats, session.role]);

  const regularSaversList = useMemo(() => {
    if (session.role === 'member') return [];
    return data.members.filter((m) => m.paidMonths2026.length >= 11);
  }, [data.members, session.role]);

  return (
    <div className="space-y-4">
      <div className="bg-[#B7791F] text-white rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 text-amber-100 text-sm font-medium">
          <HeartHandshake className="w-4 h-4" />
          <span>কল্যাণ ফান্ড (ব্যবসায় খাটবে না)</span>
        </div>
        <div className="text-[32px] font-bold mt-2 leading-tight">
          {data.opening.openingWelfareSplit === 0 && summary.newWelfareIncome === 0
            ? 'বিভাজন বাকি'
            : formatTaka(summary.welfareBalance)}
        </div>
        <p className="text-xs text-amber-100 mt-1">
          খরচ শুধু শিক্ষা, চিকিৎসা ও স্বাবলম্বী করার কাজে।
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="bg-white/15 rounded-xl p-3">
            <div className="text-xs text-amber-100">জমা (জানা অংশ)</div>
            <div className="text-lg font-bold">{formatTaka(summary.welfareTotalCollectedKnown)}</div>
          </div>
          <div className="bg-white/15 rounded-xl p-3">
            <div className="text-xs text-amber-100">মোট কল্যাণ খরচ</div>
            <div className="text-lg font-bold">{formatTaka(summary.welfareTotalSpent)}</div>
          </div>
        </div>
      </div>

      {/* খাতভিত্তিক তালিকা */}
      <div className="surface-card p-5">
        <h3 className="text-lg font-bold mb-3">খাতভিত্তিক কল্যাণ খরচ (নতুন এন্ট্রি)</h3>
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-xl bg-[#FFF8EB] border border-[#ECCF8E]">
            <div className="text-xs text-[#6B5423]">শিক্ষা</div>
            <div className="font-bold text-[#B7791F] mt-0.5">{formatTaka(bySubcategory.শিক্ষা)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FFF8EB] border border-[#ECCF8E]">
            <div className="text-xs text-[#6B5423]">চিকিৎসা</div>
            <div className="font-bold text-[#B7791F] mt-0.5">{formatTaka(bySubcategory.চিকিৎসা)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FFF8EB] border border-[#ECCF8E]">
            <div className="text-xs text-[#6B5423]">স্বাবলম্বী</div>
            <div className="font-bold text-[#B7791F] mt-0.5">{formatTaka(bySubcategory.স্বাবলম্বী)}</div>
          </div>
        </div>
        <p className="text-xs text-[#5A6C63] mt-3">
          প্রারম্ভিক কল্যাণ খরচ ({formatDateBn(data.opening.asOfDate)}):{' '}
          {formatTaka(data.opening.welfareExpense)}
        </p>
      </div>

      {/* কল্যাণ সহায়তার তালিকা */}
      <div className="surface-card p-5">
        <h3 className="text-lg font-bold mb-3">কল্যাণ সহায়তার তালিকা</h3>
        {welfareExpenses.length === 0 ? (
          <p className="text-sm text-[#5A6C63]">নতুন কোনো কল্যাণ খরচ এখনো এন্ট্রি করা হয়নি।</p>
        ) : (
          <div className="space-y-2.5">
            {welfareExpenses.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F9F8] border border-[#E6ECE9]"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm">
                    {e.welfareSubcategory || 'কল্যাণ'} —{' '}
                    {isAdmin ? e.beneficiaryName || 'নাম উল্লেখ নেই' : 'গ্রহীতা (গোপনীয়)'}
                  </div>
                  <div className="text-xs text-[#5A6C63]">
                    {formatDateBn(e.date)} • {e.reason}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isAdmin && e.voucherImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewVoucher(e.voucherImageDataUrl ?? null)}
                      className="btn-secondary !min-h-[34px] !px-2 text-xs"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="font-bold text-[#B91C1C]">-{formatTaka(e.amount)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* লভ্যাংশ ও কর্মকর্তা বণ্টন হিসাব */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[#0F7A4A] font-bold text-lg">
              <Percent className="w-5 h-5" />
              <h3>লভ্যাংশ ও ৫ বছর পুনর্বিনিয়োগ হিসাব</h3>
            </div>
            <p className="text-xs text-[#5A6C63] mt-0.5">
              মিটিং সিদ্ধান্ত: ৫ বছর লভ্যাংশ বণ্টন নেই (৭০% ব্যবসায় পুনর্বিনিয়োগ), মোট লাভের ৩০% কর্মকর্তাদের।
            </p>
          </div>
          <div className="w-44">
            <label className="block text-[11px] font-semibold text-[#5A6C63] mb-1">
              মোট লাভের অঙ্ক (হিসাব পরীক্ষা)
            </label>
            <NumberInput
              value={simulatedProfit}
              onChange={setSimulatedProfit}
              min={0}
              className="input-field !min-h-[40px] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-[#F0F7F3] border border-[#CFE5D9] p-3.5">
            <div className="text-xs text-[#4C5F56]">ব্যবসায় পুনর্বিনিয়োগ (৭০%)</div>
            <div className="text-xl font-bold text-[#0F7A4A] mt-0.5">
              {formatTaka(profitSplit.reinvestedMemberShare)}
            </div>
            <p className="text-[11px] text-[#5A6C63] mt-1">৫ বছর পর্যন্ত সদস্যদের মূলধনে যুক্ত থাকবে।</p>
          </div>

          <div className="rounded-xl bg-[#FFF9ED] border border-[#F0DCAD] p-3.5">
            <div className="text-xs text-[#6B5423]">কর্মকর্তাদের অংশ (মোট লাভের ৩০%)</div>
            <div className="text-xl font-bold text-[#B7791F] mt-0.5">
              {formatTaka(profitSplit.officersPool)}
            </div>
            <div className="mt-1.5 text-xs text-[#5A471D] space-y-0.5">
              <div className="flex justify-between">
                <span>• সভাপতি পদ (২০%)</span>
                <strong>{formatTaka(profitSplit.presidentShare)}</strong>
              </div>
              <div className="flex justify-between">
                <span>• সেক্রেটারি পদ (৪৫%)</span>
                <strong>{formatTaka(profitSplit.secretaryShare)}</strong>
              </div>
              <div className="flex justify-between">
                <span>• ক্যাশিয়ার (৩৫%)</span>
                <strong>{formatTaka(profitSplit.cashierShare)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* নিয়মিত সঞ্চয়কারী লটারি */}
      <div className="surface-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#0F7A4A]" />
            <h3 className="text-lg font-bold">নিয়মিত সঞ্চয়কারী লটারি</h3>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D]">
            যোগ্য: {formatBanglaNumber(regularSaversCount)} জন
          </span>
        </div>
        <p className="text-xs text-[#5A6C63]">
          নিয়ম: ৩ মাস পরপর নিয়মিত সঞ্চয়কারীদের মধ্যে লটারি (সর্বোচ্চ ৫ জন, মোট ৳৫০০)। মোট লটারি খরচ:{' '}
          <strong>{formatTaka(summary.newLotteryExpense)}</strong>
        </p>

        {regularSaversList.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {regularSaversList.slice(0, 15).map((m) => (
              <span
                key={m.id}
                className="text-xs px-2.5 py-1 rounded-lg bg-[#F7F9F8] border border-[#DCE5E0]"
              >
                #{formatMemberNo(m.id)} {m.name}
              </span>
            ))}
            {regularSaversList.length > 15 && (
              <span className="text-xs px-2.5 py-1 text-[#5A6C63]">
                +{formatBanglaNumber(regularSaversList.length - 15)} জন আরও
              </span>
            )}
          </div>
        )}

        {lotteryExpenses.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[#EEF3F0]">
            {lotteryExpenses.map((e) => (
              <div key={e.id} className="flex justify-between text-xs bg-[#F7F9F8] p-2.5 rounded-xl">
                <span>
                  {formatDateBn(e.date)} • {e.reason}
                </span>
                <span className="font-bold text-[#B91C1C]">-{formatTaka(e.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewVoucher && (
        <Modal title="ভাউচারের ছবি" onClose={() => setPreviewVoucher(null)} maxWidthClass="max-w-xl">
          <img
            src={previewVoucher}
            alt="ভাউচারের ছবি"
            className="max-h-[70vh] w-auto mx-auto rounded-xl border border-[#DCE5E0] object-contain"
          />
        </Modal>
      )}
    </div>
  );
};
