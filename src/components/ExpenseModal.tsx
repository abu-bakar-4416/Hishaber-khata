'use client';

import React, { useState } from 'react';
import type { ActionResult } from '@/store/useAppData';
import type { ExpenseCategory, ExpenseEntry, WelfareSubcategory } from '@/types';
import { formatTaka } from '@/utils/format';
import { Modal } from './ui/Modal';
import { NumberInput } from './ui/NumberInput';
import { useToast } from './ui/ToastProvider';

interface ExpenseModalProps {
  initialAdjustmentFor?: ExpenseEntry | null;
  onClose: () => void;
  onSubmit: (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => Promise<ActionResult>;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  initialAdjustmentFor,
  onClose,
  onSubmit,
}) => {
  const { showToast } = useToast();
  const [category, setCategory] = useState<ExpenseCategory>(
    initialAdjustmentFor?.category ?? 'misc'
  );
  const [welfareSubcategory, setWelfareSubcategory] = useState<WelfareSubcategory>(
    initialAdjustmentFor?.welfareSubcategory ?? 'চিকিৎসা'
  );
  const [beneficiaryName, setBeneficiaryName] = useState(
    initialAdjustmentFor?.beneficiaryName ?? ''
  );
  const [amount, setAmount] = useState<number>(
    initialAdjustmentFor ? -initialAdjustmentFor.amount : 0
  );
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState(
    initialAdjustmentFor ? `সংশোধনী: ${initialAdjustmentFor.reason}` : ''
  );
  const [voucherRef, setVoucherRef] = useState(initialAdjustmentFor?.voucherRef ?? '');
  const [voucherImageDataUrl, setVoucherImageDataUrl] = useState('');
  const [isAdjustment, setIsAdjustment] = useState(Boolean(initialAdjustmentFor));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError('ভাউচারের ছবি ১ মেগাবাইটের কম হলে ভালো হয়।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setVoucherImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!amount || amount === 0) {
      setError('টাকার পরিমাণ লিখুন।');
      return;
    }
    if (!isAdjustment && amount < 0) {
      setError('সাধারণ খরচের অঙ্ক ধনাত্মক হতে হবে।');
      return;
    }
    if (!isAdjustment && category === 'lottery' && amount > 500) {
      setError('নিয়ম অনুযায়ী লটারি পুরস্কার সর্বোচ্চ ৳৫০০ হতে পারে।');
      return;
    }
    if (!reason.trim()) {
      setError('খরচের কারণ লিখুন।');
      return;
    }

    setSaving(true);
    try {
      const res = await onSubmit({
        date,
        category,
        welfareSubcategory: category === 'welfare' ? welfareSubcategory : undefined,
        beneficiaryName: category === 'welfare' ? beneficiaryName.trim() : undefined,
        amount: Number(amount),
        reason: reason.trim(),
        voucherRef: voucherRef.trim(),
        voucherImageDataUrl: voucherImageDataUrl || undefined,
        isAdjustment,
        adjustsId: initialAdjustmentFor?.id,
      });

      if (!res.ok) {
        setError(res.error || 'খরচ সংরক্ষণ করা যায়নি।');
        return;
      }

      showToast('খরচ সফলভাবে সংরক্ষিত হয়েছে।', 'success');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initialAdjustmentFor ? 'খরচের সংশোধনী দিন' : 'খরচ লিখুন'}
      subtitle="ভাউচার নম্বর ও প্রয়োজনে ছবি যুক্ত করুন"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-sm font-semibold mb-1">খরচের খাত</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            className="input-field"
          >
            <option value="misc">আনুষঙ্গিক খরচ</option>
            <option value="welfare">কল্যাণ ফান্ড খরচ</option>
            <option value="lottery">নিয়মিত সঞ্চয়কারী লটারি পুরস্কার (সর্বোচ্চ ৫০০ টাকা)</option>
          </select>
        </div>

        {category === 'welfare' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FFF8EB] p-3.5 rounded-xl border border-[#ECCF8E]">
            <div>
              <label className="block text-xs font-semibold mb-1">কল্যাণের ধরন</label>
              <select
                value={welfareSubcategory}
                onChange={(e) => setWelfareSubcategory(e.target.value as WelfareSubcategory)}
                className="input-field !min-h-[42px] !border-[#D4C39A]"
              >
                <option value="শিক্ষা">শিক্ষা</option>
                <option value="চিকিৎসা">চিকিৎসা</option>
                <option value="স্বাবলম্বী">স্বাবলম্বী করা</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">গ্রহীতার নাম (গোপনীয়)</label>
              <input
                type="text"
                value={beneficiaryName}
                onChange={(e) => setBeneficiaryName(e.target.value)}
                placeholder="শুধু এডমিন দেখবেন"
                className="input-field !min-h-[42px] !border-[#D4C39A]"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold mb-1">টাকার পরিমাণ (৳) *</label>
            <NumberInput
              value={amount}
              onChange={setAmount}
              allowNegative={isAdjustment}
              placeholder="যেমন: ৫০০"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">তারিখ</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1">খরচের কারণ / বিবরণ *</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="খরচের বিস্তারিত কারণ লিখুন"
            className="input-field"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">ভাউচার নম্বর</label>
            <input
              type="text"
              value={voucherRef}
              onChange={(e) => setVoucherRef(e.target.value)}
              placeholder="ঐচ্ছিক"
              className="input-field !min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">ভাউচারের ছবি</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="w-full text-xs pt-2"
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
          <span>এটি সংশোধনী এন্ট্রি (ঋণাত্মক অঙ্ক দিলে খরচ কমবে)</span>
        </label>

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn-primary w-full !bg-none !bg-[#B91C1C] hover:!bg-[#991b1b] disabled:opacity-60"
        >
          {saving ? 'সংরক্ষণ হচ্ছে...' : `খরচ সংরক্ষণ করুন (${formatTaka(Number(amount) || 0)})`}
        </button>
      </form>
    </Modal>
  );
};
