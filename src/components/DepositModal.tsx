'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Share2 } from 'lucide-react';
import type { ActionResult } from '@/store/useAppData';
import type { AppData, ReceiptEntry } from '@/types';
import {
  BN_MONTHS,
  formatBanglaNumber,
  formatDateBn,
  formatMemberNo,
  formatTaka,
  getMonthLabel,
  toBanglaDigits,
} from '@/utils/format';
import { Modal } from './ui/Modal';
import { NumberInput } from './ui/NumberInput';
import { useToast } from './ui/ToastProvider';

interface DepositModalProps {
  data: AppData;
  initialMemberId?: number;
  initialAdjustmentFor?: ReceiptEntry | null;
  onClose: () => void;
  onSubmit: (
    entry: Omit<ReceiptEntry, 'id' | 'createdAt'>,
    markMonthPaid: boolean
  ) => Promise<ActionResult>;
}

export const DepositModal: React.FC<DepositModalProps> = ({
  data,
  initialMemberId,
  initialAdjustmentFor,
  onClose,
  onSubmit,
}) => {
  const { showToast } = useToast();
  const defaultMemberId =
    initialAdjustmentFor?.memberId ?? initialMemberId ?? data.members[0]?.id ?? 1;

  const [memberId, setMemberId] = useState<number>(defaultMemberId);
  const [year, setYear] = useState<number>(initialAdjustmentFor?.year ?? 2026);
  const [month, setMonth] = useState<number>(initialAdjustmentFor?.month ?? 12);
  const [bookNo, setBookNo] = useState(initialAdjustmentFor?.bookNo ?? '');
  const [receiptNo, setReceiptNo] = useState(
    initialAdjustmentFor?.receiptNo ? `${initialAdjustmentFor.receiptNo}-ADJ` : ''
  );
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const selectedMember = useMemo(
    () => data.members.find((m) => m.id === memberId) ?? data.members[0],
    [data.members, memberId]
  );

  const defaultSavings = initialAdjustmentFor
    ? -initialAdjustmentFor.savingsAmount
    : (selectedMember?.shares ?? 1) * data.settings.shareMonthlyAmount;
  const defaultWelfare = initialAdjustmentFor
    ? -initialAdjustmentFor.welfareAmount
    : data.settings.welfareMonthlyAmount;
  const defaultAdmission = initialAdjustmentFor ? -initialAdjustmentFor.admissionAmount : 0;

  const [admissionAmount, setAdmissionAmount] = useState<number>(defaultAdmission);
  const [savingsAmount, setSavingsAmount] = useState<number>(defaultSavings);
  const [welfareAmount, setWelfareAmount] = useState<number>(defaultWelfare);
  const [isAdjustment, setIsAdjustment] = useState(Boolean(initialAdjustmentFor));
  const [note, setNote] = useState(
    initialAdjustmentFor
      ? `রশিদ #${initialAdjustmentFor.receiptNo || initialAdjustmentFor.id}-এর সংশোধনী`
      : ''
  );
  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleMemberChange = (newId: number) => {
    setMemberId(newId);
    const m = data.members.find((item) => item.id === newId);
    if (m && month > 0 && !isAdjustment) {
      setSavingsAmount(m.shares * data.settings.shareMonthlyAmount);
      setWelfareAmount(data.settings.welfareMonthlyAmount);
    }
  };

  const handleMonthChange = (newMonth: number) => {
    setMonth(newMonth);
    if (isAdjustment) return;
    if (newMonth === 0) {
      setSavingsAmount(0);
      setWelfareAmount(0);
      setAdmissionAmount(200);
    } else if (selectedMember) {
      setAdmissionAmount(0);
      setSavingsAmount(selectedMember.shares * data.settings.shareMonthlyAmount);
      setWelfareAmount(data.settings.welfareMonthlyAmount);
    }
  };

  const total =
    (Number(admissionAmount) || 0) + (Number(savingsAmount) || 0) + (Number(welfareAmount) || 0);

  const is2027Blocked =
    year === 2027 && Boolean(selectedMember) && selectedMember.paidMonths2026.length < 12 && !isAdjustment;

  const isMonthClosed =
    !isAdjustment &&
    month >= 1 &&
    month <= 12 &&
    (data.closedMonths ?? []).some((cm) => cm.year === year && cm.month === month);

  const handleProceedConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isAdjustment && !receiptNo.trim()) {
      setError('রশিদ নম্বর লেখা আবশ্যক (একই রশিদ নম্বর দুইবার বসবে না)।');
      return;
    }
    if (total === 0) {
      setError('অন্তত একটি খাতে টাকার পরিমাণ লিখুন।');
      return;
    }
    if (!isAdjustment && total < 0) {
      setError('সাধারণ জমার অঙ্ক ধনাত্মক হতে হবে।');
      return;
    }
    if (isAdjustment && !note.trim()) {
      setError('সংশোধনীর জন্য কারণ লেখা আবশ্যক।');
      return;
    }
    setStep('confirm');
  };

  const handleFinalSubmit = async () => {
    setSaving(true);
    try {
      const res = await onSubmit(
        {
          date,
          memberId,
          bookNo: bookNo.trim(),
          receiptNo: receiptNo.trim(),
          year,
          month,
          admissionAmount: Number(admissionAmount) || 0,
          savingsAmount: Number(savingsAmount) || 0,
          welfareAmount: Number(welfareAmount) || 0,
          note: note.trim(),
          isAdjustment,
          adjustsId: initialAdjustmentFor?.id,
        },
        !isAdjustment && month >= 1 && month <= 12
      );

      if (!res.ok) {
        setError(res.error || 'সংরক্ষণ করা যায়নি।');
        setStep('form');
        return;
      }
      showToast('জমার তথ্য সফলভাবে সংরক্ষিত হয়েছে।', 'success');
      setStep('done');
    } finally {
      setSaving(false);
    }
  };

  const handleShareReceipt = async () => {
    const text = `${data.settings.organizationName}\nরশিদ নং: ${receiptNo || '—'}\nতারিখ: ${formatDateBn(date)}\nসদস্য: #${formatMemberNo(memberId)} ${selectedMember?.name ?? ''}\nমাস/খাত: ${getMonthLabel(year, month)}\nভর্তি: ${formatTaka(admissionAmount)}\nসঞ্চয়: ${formatTaka(savingsAmount)}\nকল্যাণ: ${formatTaka(welfareAmount)}\nমোট জমা: ${formatTaka(total)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'জমার রশিদ', text });
        return;
      } catch {
        // fallback clipboard
      }
    }
    try {
      await navigator.clipboard?.writeText(text);
      showToast('রশিদের তথ্য কপি করা হয়েছে। হোয়াটসঅ্যাপে পেস্ট করে পাঠাতে পারেন।', 'success');
    } catch {
      showToast('ক্লিপবোর্ডে কপি করা যায়নি।', 'error');
    }
  };

  return (
    <Modal
      title={
        step === 'form'
          ? initialAdjustmentFor
            ? 'জমার সংশোধনী দিন'
            : 'টাকা জমা নিন'
          : step === 'confirm'
          ? 'তথ্য যাচাই করুন'
          : 'জমা সম্পন্ন'
      }
      subtitle="বাংলা বা ইংরেজি যেকোনো সংখ্যায় লিখতে পারবেন"
      onClose={onClose}
    >
      {step === 'form' && (
        <form onSubmit={handleProceedConfirm} className="space-y-3.5">
          <div>
            <label className="block text-sm font-semibold mb-1">সদস্য</label>
            <select
              value={memberId}
              onChange={(e) => handleMemberChange(Number(e.target.value))}
              className="input-field"
            >
              {data.members.map((m) => (
                <option key={m.id} value={m.id}>
                  #{formatMemberNo(m.id)} — {m.name} (শেয়ার {formatBanglaNumber(m.shares)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold mb-1">বছর</label>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="input-field"
              >
                <option value={2026}>২০২৬</option>
                <option value={2027}>২০২৭</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">মাস / খাত</label>
              <select
                value={month}
                onChange={(e) => handleMonthChange(Number(e.target.value))}
                className="input-field"
              >
                <option value={0}>ভর্তি / অন্যান্য</option>
                {BN_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {is2027Blocked && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-[#B91C1C]">
              সতর্কতা: এই সদস্যের ২০২৬ সালের ১২ মাস এখনো পূর্ণ হয়নি (পরিশোধ:{' '}
              {formatBanglaNumber(selectedMember.paidMonths2026.length)}/১২)। নিয়ম অনুযায়ী আগে ২০২৬ পরিশোধ করতে হবে।
            </div>
          )}

          {isMonthClosed && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-[#7C5212]">
              এই মাসটি নিরীক্ষক কর্তৃক বন্ধ করা হয়েছে। নতুন সাধারণ জমা দেওয়া যাবে না; ভুল থাকলে সংশোধনী নির্বাচন করুন।
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">ভর্তি (৳)</label>
              <NumberInput
                value={admissionAmount}
                onChange={setAdmissionAmount}
                allowNegative={isAdjustment}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">সঞ্চয় (৳)</label>
              <NumberInput
                value={savingsAmount}
                onChange={setSavingsAmount}
                allowNegative={isAdjustment}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">কল্যাণ (৳)</label>
              <NumberInput
                value={welfareAmount}
                onChange={setWelfareAmount}
                allowNegative={isAdjustment}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">তারিখ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field !px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">বই নম্বর</label>
              <input
                type="text"
                value={bookNo}
                onChange={(e) => setBookNo(e.target.value)}
                placeholder="যেমন: ০৩"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">রশিদ নম্বর *</label>
              <input
                type="text"
                value={receiptNo}
                onChange={(e) => setReceiptNo(e.target.value)}
                placeholder="যেমন: ১০৪৫"
                className="input-field"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={isAdjustment}
              onChange={(e) => setIsAdjustment(e.target.checked)}
              className="w-4 h-4 accent-[#0F7A4A]"
            />
            <span>এটি ভুল সংশোধনী এন্ট্রি (ঋণাত্মক অঙ্ক দিলে সমন্বয় হবে)</span>
          </label>

          <div>
            <label className="block text-xs font-semibold mb-1">মন্তব্য / সংশোধনীর কারণ</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ঐচ্ছিক (সংশোধনী হলে আবশ্যক)"
              className="input-field"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="bg-[#F0F7F3] rounded-xl px-4 py-3 flex items-center justify-between border border-[#D4E7DC]">
            <span className="font-semibold">মোট জমা হবে:</span>
            <span className="text-xl font-bold text-[#0F7A4A]">{formatTaka(total)}</span>
          </div>

          <button
            type="submit"
            disabled={is2027Blocked || isMonthClosed}
            className="btn-primary w-full disabled:opacity-50"
          >
            যাচাই করুন
          </button>
        </form>
      )}

      {step === 'confirm' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#F7F9F8] border border-[#DCE5E0] p-4 space-y-2 text-sm">
            <p>
              <span className="text-[#5A6C63]">সদস্য:</span>{' '}
              <strong>
                #{formatMemberNo(memberId)} {selectedMember?.name}
              </strong>
            </p>
            <p>
              <span className="text-[#5A6C63]">মাস / খাত:</span>{' '}
              <strong>{getMonthLabel(year, month)}</strong>
            </p>
            <p>
              <span className="text-[#5A6C63]">তারিখ:</span> {formatDateBn(date)}
            </p>
            <p>
              <span className="text-[#5A6C63]">বই ও রশিদ:</span> বই #{toBanglaDigits(bookNo || '—')} •
              রশিদ #{toBanglaDigits(receiptNo || '—')}
            </p>
            <hr className="border-[#DCE5E0]" />
            <div className="flex justify-between">
              <span>ভর্তি</span>
              <span>{formatTaka(admissionAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>সঞ্চয়</span>
              <span>{formatTaka(savingsAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>কল্যাণ ফান্ড</span>
              <span>{formatTaka(welfareAmount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#0F7A4A] pt-1 border-t border-[#DCE5E0]">
              <span>সর্বমোট</span>
              <span>{formatTaka(total)}</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={() => setStep('form')} className="btn-secondary flex-1">
              পিছনে যান
            </button>
            <button
              type="button"
              onClick={handleFinalSubmit}
              disabled={saving}
              className="btn-primary flex-1 disabled:opacity-60"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'নিশ্চিত করুন'}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="text-center space-y-4 py-2">
          <CheckCircle2 className="w-14 h-14 text-[#15803D] mx-auto" />
          <div>
            <h4 className="text-xl font-bold text-[#15803D]">জমা সংরক্ষিত হয়েছে</h4>
            <p className="text-sm text-[#5A6C63] mt-1">
              #{formatMemberNo(memberId)} {selectedMember?.name} — {formatTaka(total)}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={handleShareReceipt} className="btn-secondary flex-1">
              <Share2 className="w-4 h-4" />
              রশিদ শেয়ার
            </button>
            <button type="button" onClick={onClose} className="btn-primary flex-1">
              সম্পন্ন
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
