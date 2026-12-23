'use client';

import React, { useMemo, useState } from 'react';
import { FileCheck2, Image as ImageIcon, PlusCircle, Receipt, Search, Wrench } from 'lucide-react';
import type { AppData, ExpenseEntry, ReceiptEntry, UserSession } from '@/types';
import { formatDateBn, formatMemberNo, formatTaka, getMonthLabel, toEnglishDigits } from '@/utils/format';
import { EmptyState } from './ui/EmptyState';
import { Modal } from './ui/Modal';

interface LedgerViewProps {
  data: AppData;
  session: UserSession;
  onOpenDeposit: () => void;
  onOpenExpense: () => void;
  onAdjustReceipt: (receipt: ReceiptEntry) => void;
  onAdjustExpense: (expense: ExpenseEntry) => void;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  data,
  session,
  onOpenDeposit,
  onOpenExpense,
  onAdjustReceipt,
  onAdjustExpense,
}) => {
  const isAdmin = session.role === 'admin';
  const isPrivileged = session.role === 'admin' || session.role === 'auditor';

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'receipt' | 'expense' | 'adjustment'>('all');
  const [previewVoucher, setPreviewVoucher] = useState<string | null>(null);

  const memberNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of data.members) {
      map.set(m.id, m.name);
    }
    return map;
  }, [data.members]);

  const rows = useMemo(() => {
    const receiptRows = data.receipts
      .filter((r) => isPrivileged || r.memberId === session.memberId)
      .map((r) => ({
        kind: 'receipt' as const,
        id: r.id,
        date: r.date,
        sortKey: `${r.date}-${r.createdAt}`,
        isAdjustment: Boolean(r.isAdjustment),
        title: `জমা — সদস্য #${formatMemberNo(r.memberId)} ${memberNameMap.get(r.memberId) ?? ''}`,
        subtitle: `${getMonthLabel(r.year, r.month)} • বই #${r.bookNo || '—'} • রশিদ #${r.receiptNo || '—'}`,
        note: r.note,
        amount: r.admissionAmount + r.savingsAmount + r.welfareAmount,
        rawReceipt: r,
      }));

    const expenseRows = data.expenses.map((e) => ({
      kind: 'expense' as const,
      id: e.id,
      date: e.date,
      sortKey: `${e.date}-${e.createdAt}`,
      isAdjustment: Boolean(e.isAdjustment),
      title: `খরচ — ${
        e.category === 'welfare'
          ? `কল্যাণ (${e.welfareSubcategory || 'সাধারণ'})`
          : e.category === 'lottery'
          ? 'লটারি পুরস্কার'
          : 'আনুষঙ্গিক'
      }`,
      subtitle: `${e.reason}${e.voucherRef ? ` • ভাউচার #${e.voucherRef}` : ''}`,
      note: isAdmin && e.beneficiaryName ? `গ্রহীতা: ${e.beneficiaryName}` : undefined,
      amount: e.amount,
      voucherImageDataUrl: e.voucherImageDataUrl,
      rawExpense: e,
    }));

    const all = [...receiptRows, ...expenseRows].sort((a, b) =>
      b.sortKey.localeCompare(a.sortKey)
    );

    const q = toEnglishDigits(query.trim()).toLowerCase();
    return all.filter((item) => {
      if (filter === 'receipt' && item.kind !== 'receipt') return false;
      if (filter === 'expense' && item.kind !== 'expense') return false;
      if (filter === 'adjustment' && !item.isAdjustment) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.note && item.note.toLowerCase().includes(q))
      );
    });
  }, [data.receipts, data.expenses, isPrivileged, isAdmin, session.memberId, memberNameMap, query, filter]);

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-bold">লেনদেনের খাতা (লেজার)</h2>
            <p className="text-xs text-[#5A6C63]">
              অপরিবর্তনীয় হিসাব: পুরনো এন্ট্রি মুছে ফেলা যায় না, ভুল হলে সংশোধনী দিতে হয়।
            </p>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onOpenDeposit} className="btn-primary !min-h-[42px] text-sm">
                <PlusCircle className="w-4 h-4" />
                জমা নিন
              </button>
              <button
                type="button"
                onClick={onOpenExpense}
                className="btn-secondary !min-h-[42px] text-sm text-[#B91C1C]"
              >
                খরচ লিখুন
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#5A6C63] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="রশিদ নম্বর, সদস্য নম্বর, ভাউচার বা কারণ লিখুন..."
            className="input-field pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'সব লেনদেন'],
              ['receipt', 'শুধু জমা'],
              ['expense', 'শুধু খরচ'],
              ['adjustment', 'সংশোধনী'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-semibold border cursor-pointer transition ${
                filter === key
                  ? 'bg-[#0F7A4A] text-white border-[#0F7A4A]'
                  : 'bg-[#F7F9F8] text-[#35453E] border-[#D5E0DA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="কোনো লেনদেন পাওয়া যায়নি"
          description="নতুন জমা বা খরচ যুক্ত করলে এখানে তারিখ অনুযায়ী তালিকা দেখাবে।"
        />
      ) : (
        <div className="space-y-2.5">
          {rows.map((item) => (
            <div
              key={item.id}
              className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      item.kind === 'receipt'
                        ? 'bg-emerald-50 text-[#15803D]'
                        : 'bg-red-50 text-[#B91C1C]'
                    }`}
                  >
                    {item.kind === 'receipt' ? 'জমা' : 'খরচ'}
                  </span>
                  {item.isAdjustment && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-[#B7791F]">
                      সংশোধনী
                    </span>
                  )}
                  <span className="font-bold text-sm sm:text-base truncate">{item.title}</span>
                </div>

                <p className="text-xs text-[#5A6C63]">
                  {formatDateBn(item.date)} • {item.subtitle}
                </p>
                {item.note && <p className="text-xs text-[#35453E]">{item.note}</p>}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                <div
                  className={`font-bold text-lg ${
                    item.kind === 'receipt' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {item.kind === 'receipt' ? '+' : '-'}
                  {formatTaka(item.amount)}
                </div>

                {item.kind === 'expense' && item.voucherImageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewVoucher(item.voucherImageDataUrl ?? null)}
                    className="btn-secondary !min-h-[36px] !px-2.5 text-xs"
                    title="ভাউচারের ছবি দেখুন"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    ভাউচার
                  </button>
                )}

                {isAdmin && !item.isAdjustment && (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.kind === 'receipt') {
                        onAdjustReceipt(item.rawReceipt);
                      } else {
                        onAdjustExpense(item.rawExpense);
                      }
                    }}
                    className="btn-secondary !min-h-[36px] !px-2.5 text-xs"
                    title="এই এন্ট্রির বিপরীতে সংশোধনী দিন"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    সংশোধনী
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {previewVoucher && (
        <Modal
          title="ভাউচারের ছবি"
          onClose={() => setPreviewVoucher(null)}
          maxWidthClass="max-w-xl"
        >
          <div className="flex flex-col items-center gap-3">
            <img
              src={previewVoucher}
              alt="ভাউচারের সংযুক্ত ছবি"
              className="max-h-[70vh] w-auto rounded-xl border border-[#DCE5E0] object-contain"
            />
            <div className="flex items-center gap-1.5 text-xs text-[#5A6C63]">
              <FileCheck2 className="w-4 h-4 text-[#0F7A4A]" />
              <span>সংযুক্ত খরচের প্রমাণপত্র</span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
