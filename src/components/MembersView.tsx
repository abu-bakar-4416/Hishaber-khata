'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, Edit3, Plus, Search, UserPlus, Users } from 'lucide-react';
import type { ActionResult } from '@/store/useAppData';
import type { AppData, Member, UserSession } from '@/types';
import { getMemberTotals } from '@/utils/calculations';
import {
  BN_MONTHS,
  formatBanglaNumber,
  formatMemberNo,
  formatTaka,
  getDividendStatus2026,
  getDividendStatus2027,
  getMemberMonthBand,
  toBanglaDigits,
  toEnglishDigits,
} from '@/utils/format';
import { EmptyState } from './ui/EmptyState';
import { Modal } from './ui/Modal';
import { NumberInput } from './ui/NumberInput';
import { useToast } from './ui/ToastProvider';

interface MembersViewProps {
  data: AppData;
  session: UserSession;
  onUpdateMember: (member: Member) => Promise<ActionResult>;
  onAddMember: (member: Omit<Member, 'id'>) => Promise<ActionResult>;
  onQuickDeposit: (memberId: number) => void;
}

export const MembersView: React.FC<MembersViewProps> = ({
  data,
  session,
  onUpdateMember,
  onAddMember,
  onQuickDeposit,
}) => {
  const { showToast } = useToast();
  const isAdmin = session.role === 'admin';
  const isPrivileged = session.role === 'admin' || session.role === 'auditor';

  const [query, setQuery] = useState('');
  const [bandFilter, setBandFilter] = useState<'all' | '0' | '1-7' | '8-12' | 'flagged'>('all');
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const stats = useMemo(() => {
    if (!isPrivileged && data.memberBandStats) {
      return { ...data.memberBandStats, flagged: 0 };
    }
    let b0 = 0;
    let b17 = 0;
    let b812 = 0;
    let flagged = 0;
    for (const m of data.members) {
      const band = getMemberMonthBand(m.paidMonths2026.length);
      if (band === '0') b0++;
      else if (band === '1-7') b17++;
      else b812++;
      if (m.note && m.note.trim().length > 0) flagged++;
    }
    return { total: data.members.length, b0, b17, b812, flagged };
  }, [data.members, data.memberBandStats, isPrivileged]);

  const filteredMembers = useMemo(() => {
    const q = toEnglishDigits(query.trim()).toLowerCase();
    return data.members.filter((m) => {
      if (bandFilter === 'flagged') {
        if (!m.note || m.note.trim().length === 0) return false;
      } else if (bandFilter !== 'all') {
        if (getMemberMonthBand(m.paidMonths2026.length) !== bandFilter) return false;
      }

      if (!q) return true;
      const numStr = String(m.id);
      const padded = String(m.id).padStart(2, '0');
      const phoneClean = toEnglishDigits(m.phone);
      return (
        m.name.toLowerCase().includes(q) ||
        numStr.includes(q) ||
        padded.includes(q) ||
        phoneClean.includes(q)
      );
    });
  }, [data.members, query, bandFilter]);

  // সাধারণ সদস্য অন্যের ব্যক্তিগত তথ্য দেখবেন না
  if (!isPrivileged) {
    const own = data.members.find((m) => m.id === session.memberId);
    const totals = own ? getMemberTotals(own, data) : null;
    return (
      <div className="space-y-4">
        <div className="surface-card p-5">
          <h2 className="text-[22px] font-bold">সদস্য অবস্থা (সমিতি সারসংক্ষেপ)</h2>
          <p className="text-sm text-[#5A6C63] mt-1">
            গোপনীয়তার স্বার্থে এখানে অন্য সদস্যদের ব্যক্তিগত ফোন, ঠিকানা বা জমা দেখানো হয় না।
          </p>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-xl bg-[#F7F9F8]">
              <div className="text-xs text-[#5A6C63]">মোট সদস্য</div>
              <div className="text-xl font-bold">{formatBanglaNumber(stats.total)} জন</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50">
              <div className="text-xs text-[#15803D]">৮–১২ মাস</div>
              <div className="text-xl font-bold text-[#15803D]">{formatBanglaNumber(stats.b812)} জন</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50">
              <div className="text-xs text-[#B7791F]">১–৭ মাস</div>
              <div className="text-xl font-bold text-[#B7791F]">{formatBanglaNumber(stats.b17)} জন</div>
            </div>
            <div className="p-3 rounded-xl bg-red-50">
              <div className="text-xs text-[#B91C1C]">০ মাস</div>
              <div className="text-xl font-bold text-[#B91C1C]">{formatBanglaNumber(stats.b0)} জন</div>
            </div>
          </div>
        </div>

        {own && totals && (
          <div className="surface-card p-5">
            <h3 className="text-lg font-bold mb-2">আপনার প্রোফাইল</h3>
            <div className="space-y-1.5 text-sm">
              <p>
                <span className="text-[#5A6C63]">সদস্য নম্বর:</span> #{formatMemberNo(own.id)}
              </p>
              <p>
                <span className="text-[#5A6C63]">নাম:</span> {own.name}
              </p>
              <p>
                <span className="text-[#5A6C63]">শেয়ার সংখ্যা:</span>{' '}
                {formatBanglaNumber(own.shares)}টি (মাসিক সঞ্চয়{' '}
                {formatTaka(own.shares * data.settings.shareMonthlyAmount)} + কল্যাণ{' '}
                {formatTaka(data.settings.welfareMonthlyAmount)})
              </p>
              <p>
                <span className="text-[#5A6C63]">মোবাইল:</span> {own.phone || 'দেওয়া নেই'}
              </p>
              <p>
                <span className="text-[#5A6C63]">মোট জমা:</span>{' '}
                <span className="font-bold text-[#15803D]">{formatTaka(totals.totalDeposited)}</span>
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[22px] font-bold">
              সদস্য তালিকা ({formatBanglaNumber(stats.total)} জন)
            </h2>
            {!isAdmin && (
              <p className="text-xs text-[#5A6C63]">
                নিরীক্ষক ভিউ: হিসাব যাচাইয়ের জন্য সব সদস্যের জমা দেখা যাচ্ছে (ফোন/ঠিকানা গোপনীয়)।
              </p>
            )}
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setIsCreating(true);
                setEditingMember({
                  id: 0,
                  name: '',
                  phone: '',
                  address: '',
                  shares: 1,
                  paidMonths2026: [],
                  paidMonths2027: [],
                  admissionPaid: 200,
                  openingSavings: 0,
                  openingWelfare: 0,
                  note: '',
                });
              }}
              className="btn-primary !min-h-[42px] text-sm"
            >
              <UserPlus className="w-4 h-4" />
              নতুন সদস্য
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#5A6C63] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAdmin
                ? 'নাম, সদস্য নম্বর বা মোবাইল দিয়ে খুঁজুন...'
                : 'নাম বা সদস্য নম্বর দিয়ে খুঁজুন...'
            }
            className="input-field pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', `সব (${formatBanglaNumber(stats.total)})`],
              ['8-12', `৮–১২ মাস (${formatBanglaNumber(stats.b812)})`],
              ['1-7', `১–৭ মাস (${formatBanglaNumber(stats.b17)})`],
              ['0', `০ মাস (${formatBanglaNumber(stats.b0)})`],
              ['flagged', `যাচাই বাকি (${formatBanglaNumber(stats.flagged)})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBandFilter(key)}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold border cursor-pointer transition ${
                bandFilter === key
                  ? 'bg-[#0F7A4A] text-white border-[#0F7A4A]'
                  : 'bg-[#F7F9F8] text-[#35453E] border-[#D5E0DA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {filteredMembers.map((m) => {
          const totals = getMemberTotals(m, data);
          const divStatus = getDividendStatus2026(m.paidMonths2026.length);
          const divStatus27 = getDividendStatus2027(m.paidMonths2026, m.paidMonths2027);
          const monthlyDue =
            m.shares * data.settings.shareMonthlyAmount + data.settings.welfareMonthlyAmount;

          return (
            <div
              key={m.id}
              className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#E9F4EE] text-[#0F7A4A] font-bold text-sm">
                    #{formatMemberNo(m.id)}
                  </span>
                  <span className="font-bold text-base">{m.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#EEF3F0] text-[#33443C]">
                    শেয়ার {formatBanglaNumber(m.shares)} (মাসিক {formatTaka(monthlyDue)})
                  </span>
                </div>

                <div className="text-sm text-[#5A6C63] flex flex-wrap gap-x-4 gap-y-1">
                  {isAdmin && <span>মোবাইল: {m.phone || 'নেই'}</span>}
                  <span>
                    ২০২৬:{' '}
                    <strong className="text-[#1C2421]">
                      {formatBanglaNumber(m.paidMonths2026.length)}/১২ মাস
                    </strong>
                  </span>
                  <span>
                    ২০২৭:{' '}
                    <strong className="text-[#1C2421]">
                      {formatBanglaNumber(m.paidMonths2027.length)}/১২ মাস
                    </strong>
                  </span>
                  <span>
                    মোট জমা:{' '}
                    <strong className="text-[#15803D]">{formatTaka(totals.totalDeposited)}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                      divStatus.tone === 'green'
                        ? 'bg-emerald-50 text-[#15803D]'
                        : divStatus.tone === 'amber'
                        ? 'bg-amber-50 text-[#B7791F]'
                        : 'bg-red-50 text-[#B91C1C]'
                    }`}
                  >
                    {divStatus.label}
                  </span>

                  {m.paidMonths2027.length > 0 && (
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-[#EEF3F0] text-[#33443C]">
                      {divStatus27.label}
                    </span>
                  )}

                  {m.note && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#B7791F] bg-[#FFF8EB] px-2.5 py-0.5 rounded-full">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {m.note}
                    </span>
                  )}
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onQuickDeposit(m.id)}
                    className="btn-primary !min-h-[42px] !px-3.5 text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    জমা
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreating(false);
                      setEditingMember(m);
                    }}
                    className="btn-secondary !min-h-[42px] !px-3.5 text-sm"
                  >
                    <Edit3 className="w-4 h-4" />
                    তথ্য
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {filteredMembers.length === 0 && (
          <EmptyState
            icon={Users}
            title="কোনো সদস্য খুঁজে পাওয়া যায়নি"
            description="অন্য নাম, সদস্য নম্বর বা ফিল্টার দিয়ে চেষ্টা করুন।"
          />
        )}
      </div>

      {editingMember && isAdmin && (
        <MemberEditModal
          member={editingMember}
          isCreating={isCreating}
          onClose={() => setEditingMember(null)}
          onSave={async (saved) => {
            const res = isCreating
              ? await onAddMember((({ id: _ignored, ...rest }) => rest)(saved))
              : await onUpdateMember(saved);
            if (!res.ok) {
              showToast(res.error || 'সদস্যের তথ্য সংরক্ষণ করা যায়নি।', 'error');
              return;
            }
            showToast(
              isCreating ? 'নতুন সদস্য যুক্ত হয়েছে।' : 'সদস্যের তথ্য আপডেট হয়েছে।',
              'success'
            );
            setEditingMember(null);
          }}
        />
      )}
    </div>
  );
};

interface MemberEditModalProps {
  member: Member;
  isCreating: boolean;
  onClose: () => void;
  onSave: (member: Member) => Promise<void>;
}

const MemberEditModal: React.FC<MemberEditModalProps> = ({
  member,
  isCreating,
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<Member>(member);
  const [saving, setSaving] = useState(false);

  const toggleMonth = (year: 2026 | 2027, monthNo: number) => {
    const key = year === 2026 ? 'paidMonths2026' : 'paidMonths2027';
    const current = form[key];
    const exists = current.includes(monthNo);
    const next = exists
      ? current.filter((m) => m !== monthNo)
      : [...current, monthNo].sort((a, b) => a - b);
    setForm({ ...form, [key]: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        ...form,
        name: form.name.trim(),
        phone: toEnglishDigits(form.phone.trim()),
        shares: Math.max(1, Number(form.shares) || 1),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isCreating ? 'নতুন সদস্য যোগ করুন' : `সদস্য #${toBanglaDigits(form.id)} তথ্য সম্পাদনা`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-sm font-semibold mb-1">নাম *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input-field"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold mb-1">মোবাইল নম্বর</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="017XXXXXXXX (না থাকলে ফাঁকা)"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">শেয়ার সংখ্যা</label>
            <NumberInput
              value={form.shares}
              onChange={(val) => setForm({ ...form, shares: Math.max(1, val) })}
              min={1}
              max={100}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1">ঠিকানা</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-xs font-semibold mb-1">ভর্তি (৳)</label>
            <NumberInput
              value={form.admissionPaid}
              onChange={(val) => setForm({ ...form, admissionPaid: val })}
              min={0}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">প্রা. সঞ্চয় (৳)</label>
            <NumberInput
              value={form.openingSavings}
              onChange={(val) => setForm({ ...form, openingSavings: val })}
              min={0}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">প্রা. কল্যাণ (৳)</label>
            <NumberInput
              value={form.openingWelfare}
              onChange={(val) => setForm({ ...form, openingWelfare: val })}
              min={0}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5">
            ২০২৬ সালের পরিশোধিত মাস ({formatBanglaNumber(form.paidMonths2026.length)}/১২)
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            {BN_MONTHS.map((mName, idx) => {
              const monthNo = idx + 1;
              const active = form.paidMonths2026.includes(monthNo);
              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => toggleMonth(2026, monthNo)}
                  className={`px-2 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    active
                      ? 'bg-[#0F7A4A] text-white border-[#0F7A4A]'
                      : 'bg-[#F7F9F8] text-[#35453E] border-[#D5E0DA]'
                  }`}
                >
                  {mName}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5">
            ২০২৭ সালের পরিশোধিত মাস ({formatBanglaNumber(form.paidMonths2027.length)}/১২)
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            {BN_MONTHS.map((mName, idx) => {
              const monthNo = idx + 1;
              const active = form.paidMonths2027.includes(monthNo);
              return (
                <button
                  key={`2027-${mName}`}
                  type="button"
                  onClick={() => toggleMonth(2027, monthNo)}
                  className={`px-2 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    active
                      ? 'bg-[#0F7A4A] text-white border-[#0F7A4A]'
                      : 'bg-[#F7F9F8] text-[#35453E] border-[#D5E0DA]'
                  }`}
                >
                  {mName}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1">নোট / যাচাই তথ্য</label>
          <input
            type="text"
            value={form.note || ''}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="কোনো অমিল বা মন্তব্য থাকলে লিখুন"
            className="input-field"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            বাতিল
          </button>
          <button type="submit" disabled={saving} className="btn-primary flex-1 disabled:opacity-60">
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
