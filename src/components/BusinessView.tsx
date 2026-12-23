'use client';

import React, { useState } from 'react';
import { Briefcase, ChevronDown, ChevronUp, HandCoins, Plus } from 'lucide-react';
import type { ActionResult } from '@/store/useAppData';
import type {
  AppData,
  BusinessSale,
  InstallmentPayment,
  LoanRepayment,
  QardLoan,
  UserSession,
} from '@/types';
import { calculateSummary } from '@/utils/calculations';
import { formatBanglaNumber, formatDateBn, formatTaka } from '@/utils/format';
import { Modal } from './ui/Modal';
import { NumberInput } from './ui/NumberInput';
import { useToast } from './ui/ToastProvider';

interface BusinessViewProps {
  data: AppData;
  session: UserSession;
  onAddSale: (sale: Omit<BusinessSale, 'id' | 'installments'>) => Promise<ActionResult>;
  onAddInstallment: (
    saleId: string,
    inst: Omit<InstallmentPayment, 'id' | 'saleId'>
  ) => Promise<ActionResult>;
  onAddLoan: (loan: Omit<QardLoan, 'id' | 'repayments'>) => Promise<ActionResult>;
  onAddLoanRepayment: (loanId: string, rep: Omit<LoanRepayment, 'id'>) => Promise<ActionResult>;
}

export const BusinessView: React.FC<BusinessViewProps> = ({
  data,
  session,
  onAddSale,
  onAddInstallment,
  onAddLoan,
  onAddLoanRepayment,
}) => {
  const { showToast } = useToast();
  const isAdmin = session.role === 'admin';
  const isPrivileged = session.role === 'admin' || session.role === 'auditor';
  const summary = calculateSummary(data);
  const [subTab, setSubTab] = useState<'murabaha' | 'qard'>('murabaha');

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [showNewSale, setShowNewSale] = useState(false);
  const [instSaleId, setInstSaleId] = useState<string | null>(null);
  const [showNewLoan, setShowNewLoan] = useState(false);
  const [repayLoanId, setRepayLoanId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[22px] font-bold">ব্যবসা ও কর্জে হাসানাহ</h2>
            <p className="text-xs text-[#5A6C63]">
              কিস্তি বিক্রির সর্বোচ্চ মেয়াদ: ডিসেম্বর ২০২৭ • জমির ব্যবসা আপাতত স্থগিত
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5 bg-[#EEF3F0] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setSubTab('murabaha')}
              className={`px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                subTab === 'murabaha' ? 'bg-white text-[#0F7A4A] shadow-sm' : 'text-[#4B5B54]'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              বই মুরাবাহা
            </button>
            <button
              type="button"
              onClick={() => setSubTab('qard')}
              className={`px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                subTab === 'qard' ? 'bg-white text-[#0F7A4A] shadow-sm' : 'text-[#4B5B54]'
              }`}
            >
              <HandCoins className="w-4 h-4" />
              কর্জে হাসানাহ
            </button>
          </div>
        </div>
      </div>

      {subTab === 'murabaha' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="surface-card p-3.5">
              <div className="text-xs text-[#5A6C63]">মোট বিনিয়োগ</div>
              <div className="text-lg font-bold mt-0.5">{formatTaka(summary.totalBusinessCost)}</div>
            </div>
            <div className="surface-card p-3.5">
              <div className="text-xs text-[#5A6C63]">বিক্রয়মূল্য</div>
              <div className="text-lg font-bold mt-0.5">{formatTaka(summary.totalBusinessSaleValue)}</div>
            </div>
            <div className="surface-card p-3.5">
              <div className="text-xs text-[#5A6C63]">কিস্তি আদায়</div>
              <div className="text-lg font-bold text-[#15803D] mt-0.5">
                {formatTaka(summary.totalInstallmentsCollected)}
              </div>
            </div>
            <div className="surface-card p-3.5">
              <div className="text-xs text-[#5A6C63]">বকেয়া ও লাভ</div>
              <div className="text-lg font-bold text-[#B7791F] mt-0.5">
                {formatTaka(summary.totalBusinessReceivable)}
              </div>
              <div className="text-xs text-[#15803D]">
                লাভ: {formatTaka(summary.totalBusinessExpectedProfit)}
              </div>
            </div>
          </div>

          {isAdmin && (
            <button type="button" onClick={() => setShowNewSale(true)} className="btn-primary w-full sm:w-auto">
              <Plus className="w-4 h-4" />
              নতুন বই মুরাবাহা বিক্রি যোগ করুন
            </button>
          )}

          <div className="space-y-3">
            {data.sales.map((s) => {
              const collected = s.installments.reduce((sum, i) => sum + i.amount, 0);
              const due = Math.max(0, s.salePrice - collected);
              const profit = s.salePrice - s.costPrice;
              const isExpanded = expandedIds.has(s.id);

              return (
                <div key={s.id} className="surface-card p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-base">{s.title}</h3>
                      <p className="text-sm text-[#5A6C63]">
                        ক্রেতা: {s.buyerName} • তারিখ: {formatDateBn(s.date)} • মেয়াদ:{' '}
                        {formatDateBn(s.dueDate)}
                      </p>
                    </div>
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                        due === 0 ? 'bg-emerald-50 text-[#15803D]' : 'bg-amber-50 text-[#B7791F]'
                      }`}
                    >
                      {due === 0 ? 'পরিশোধিত' : `বকেয়া ${formatTaka(due)}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-[#F7F9F8] p-2.5 rounded-xl">
                    <div>
                      <span className="text-[#5A6C63]">ক্রয়/বিনিয়োগ</span>
                      <div className="font-bold text-sm">{formatTaka(s.costPrice)}</div>
                    </div>
                    <div>
                      <span className="text-[#5A6C63]">বিক্রয়</span>
                      <div className="font-bold text-sm">{formatTaka(s.salePrice)}</div>
                    </div>
                    <div>
                      <span className="text-[#5A6C63]">লাভ</span>
                      <div className="font-bold text-sm text-[#15803D]">{formatTaka(profit)}</div>
                    </div>
                    <div>
                      <span className="text-[#5A6C63]">
                        আদায় ({formatBanglaNumber(s.installments.length)} কিস্তি)
                      </span>
                      <div className="font-bold text-sm text-[#0F7A4A]">{formatTaka(collected)}</div>
                    </div>
                  </div>

                  {s.note && <p className="text-xs text-[#5A6C63]">{s.note}</p>}

                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin && due > 0 && (
                      <button
                        type="button"
                        onClick={() => setInstSaleId(s.id)}
                        className="btn-secondary !min-h-[40px] text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        কিস্তি আদায় লিখুন
                      </button>
                    )}

                    {s.installments.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(s.id)}
                        className="btn-secondary !min-h-[40px] text-xs"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        কিস্তির বিবরণ ({formatBanglaNumber(s.installments.length)})
                      </button>
                    )}
                  </div>

                  {isExpanded && s.installments.length > 0 && (
                    <div className="pt-2 border-t border-[#EEF3F0] space-y-1.5">
                      {s.installments.map((inst) => (
                        <div
                          key={inst.id}
                          className="flex items-center justify-between text-xs bg-[#F7F9F8] px-3 py-2 rounded-lg"
                        >
                          <span>
                            {formatDateBn(inst.date)} {inst.note ? `• ${inst.note}` : ''}
                          </span>
                          <span className="font-bold text-[#15803D]">+{formatTaka(inst.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="surface-card p-3.5">
              <div className="text-xs text-[#5A6C63]">মোট প্রদত্ত</div>
              <div className="text-lg font-bold mt-0.5">
                {formatTaka(data.loans.reduce((sum, l) => sum + l.principal, 0))}
              </div>
            </div>
            <div className="surface-card p-3.5">
              <div className="text-xs text-[#5A6C63]">ফেরত হয়েছে</div>
              <div className="text-lg font-bold text-[#15803D] mt-0.5">
                {formatTaka(summary.totalQardReturned)}
              </div>
            </div>
            <div className="surface-card p-3.5">
              <div className="text-xs text-[#5A6C63]">বকেয়া</div>
              <div className="text-lg font-bold text-[#B91C1C] mt-0.5">
                {formatTaka(summary.totalQardOutstanding)}
              </div>
            </div>
          </div>

          {isAdmin && (
            <button type="button" onClick={() => setShowNewLoan(true)} className="btn-primary w-full sm:w-auto">
              <Plus className="w-4 h-4" />
              নতুন কর্জে হাসানাহ প্রদান
            </button>
          )}

          <div className="space-y-3">
            {data.loans.map((l) => {
              const returned = l.repayments.reduce((sum, r) => sum + r.amount, 0);
              const due = Math.max(0, l.principal - returned);
              const isExpanded = expandedIds.has(l.id);

              return (
                <div key={l.id} className="surface-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-base">
                        {isPrivileged ? l.borrowerName : 'কর্জে হাসানাহ প্রাপক (গোপনীয়)'}
                      </h3>
                      <p className="text-xs text-[#5A6C63]">
                        তারিখ: {formatDateBn(l.date)} • কারণ: {l.reason}
                      </p>
                    </div>
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                        due === 0 ? 'bg-emerald-50 text-[#15803D]' : 'bg-red-50 text-[#B91C1C]'
                      }`}
                    >
                      {due === 0 ? 'পরিশোধিত' : `বকেয়া ${formatTaka(due)}`}
                    </span>
                  </div>

                  <div className="text-sm flex flex-wrap gap-4 text-[#35453E]">
                    <span>
                      মূল ঋণ: <strong>{formatTaka(l.principal)}</strong>
                    </span>
                    <span>
                      ফেরত: <strong className="text-[#15803D]">{formatTaka(returned)}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin && due > 0 && (
                      <button
                        type="button"
                        onClick={() => setRepayLoanId(l.id)}
                        className="btn-secondary !min-h-[40px] text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        ফেরত জমা নিন
                      </button>
                    )}

                    {l.repayments.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(l.id)}
                        className="btn-secondary !min-h-[40px] text-xs"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        ফেরতের বিবরণ ({formatBanglaNumber(l.repayments.length)})
                      </button>
                    )}
                  </div>

                  {isExpanded && l.repayments.length > 0 && (
                    <div className="pt-2 border-t border-[#EEF3F0] space-y-1.5">
                      {l.repayments.map((rep) => (
                        <div
                          key={rep.id}
                          className="flex items-center justify-between text-xs bg-[#F7F9F8] px-3 py-2 rounded-lg"
                        >
                          <span>
                            {formatDateBn(rep.date)} {rep.note ? `• ${rep.note}` : ''}
                          </span>
                          <span className="font-bold text-[#15803D]">+{formatTaka(rep.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showNewSale && (
        <NewSaleModal
          onClose={() => setShowNewSale(false)}
          onSave={async (sale) => {
            const res = await onAddSale(sale);
            if (!res.ok) {
              showToast(res.error || 'বিক্রি যোগ করা যায়নি।', 'error');
              return;
            }
            showToast('নতুন বই মুরাবাহা বিক্রি যোগ হয়েছে।', 'success');
            setShowNewSale(false);
          }}
        />
      )}

      {instSaleId && (
        <AmountNoteModal
          title="কিস্তি আদায়"
          buttonLabel="কিস্তি জমা করুন"
          onClose={() => setInstSaleId(null)}
          onSave={async (amount, date, note) => {
            const res = await onAddInstallment(instSaleId, { amount, date, note });
            if (!res.ok) {
              showToast(res.error || 'কিস্তি সংরক্ষণ করা যায়নি।', 'error');
              return;
            }
            showToast('কিস্তি আদায় সংরক্ষিত হয়েছে।', 'success');
            setInstSaleId(null);
          }}
        />
      )}

      {showNewLoan && (
        <NewLoanModal
          onClose={() => setShowNewLoan(false)}
          onSave={async (loan) => {
            const res = await onAddLoan(loan);
            if (!res.ok) {
              showToast(res.error || 'কর্জে হাসানাহ সংরক্ষণ করা যায়নি।', 'error');
              return;
            }
            showToast('নতুন কর্জে হাসানাহ যোগ হয়েছে।', 'success');
            setShowNewLoan(false);
          }}
        />
      )}

      {repayLoanId && (
        <AmountNoteModal
          title="কর্জে হাসানাহ ফেরত"
          buttonLabel="ফেরত জমা করুন"
          onClose={() => setRepayLoanId(null)}
          onSave={async (amount, date, note) => {
            const res = await onAddLoanRepayment(repayLoanId, { amount, date, note });
            if (!res.ok) {
              showToast(res.error || 'ফেরত সংরক্ষণ করা যায়নি।', 'error');
              return;
            }
            showToast('কর্জে হাসানাহ ফেরত সংরক্ষিত হয়েছে।', 'success');
            setRepayLoanId(null);
          }}
        />
      )}
    </div>
  );
};

const NewSaleModal: React.FC<{
  onClose: () => void;
  onSave: (sale: Omit<BusinessSale, 'id' | 'installments'>) => Promise<void>;
}> = ({ onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [costPrice, setCostPrice] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [totalInstallments, setTotalInstallments] = useState(6);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('2027-12-31');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !buyerName.trim() || salePrice <= 0) return;
    setSaving(true);
    try {
      await onSave({
        date,
        title: title.trim(),
        buyerName: buyerName.trim(),
        costPrice: Number(costPrice) || 0,
        salePrice: Number(salePrice) || 0,
        totalInstallments: Number(totalInstallments) || 1,
        dueDate: dueDate > '2027-12-31' ? '2027-12-31' : dueDate,
        note: note.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="নতুন বই মুরাবাহা বিক্রি" onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          placeholder="পণ্য / বইয়ের বিবরণ *"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input-field"
          required
        />
        <input
          type="text"
          placeholder="ক্রেতার নাম *"
          value={buyerName}
          onChange={(e) => setBuyerName(e.target.value)}
          className="input-field"
          required
        />
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-semibold mb-1">ক্রয়মূল্য (বিনিয়োগ)</label>
            <NumberInput value={costPrice} onChange={setCostPrice} min={0} placeholder="০" required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">বিক্রয়মূল্য</label>
            <NumberInput value={salePrice} onChange={setSalePrice} min={1} placeholder="০" required />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-xs font-semibold mb-1">তারিখ</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field !px-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">কিস্তি সংখ্যা</label>
            <NumberInput value={totalInstallments} onChange={setTotalInstallments} min={1} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">শেষ মেয়াদ</label>
            <input
              type="date"
              max="2027-12-31"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="input-field !px-2 text-xs"
            />
          </div>
        </div>
        <input
          type="text"
          placeholder="মন্তব্য (ঐচ্ছিক)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="input-field"
        />
        <button type="submit" disabled={saving} className="btn-primary w-full disabled:opacity-60">
          {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
        </button>
      </form>
    </Modal>
  );
};

const NewLoanModal: React.FC<{
  onClose: () => void;
  onSave: (loan: Omit<QardLoan, 'id' | 'repayments'>) => Promise<void>;
}> = ({ onClose, onSave }) => {
  const [borrowerName, setBorrowerName] = useState('');
  const [principal, setPrincipal] = useState(0);
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowerName.trim() || principal <= 0 || !reason.trim()) return;
    setSaving(true);
    try {
      await onSave({
        date,
        borrowerName: borrowerName.trim(),
        principal: Number(principal),
        reason: reason.trim(),
        expectedReturnDate: expectedReturnDate || undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="নতুন কর্জে হাসানাহ" onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          placeholder="গ্রহীতার নাম *"
          value={borrowerName}
          onChange={(e) => setBorrowerName(e.target.value)}
          className="input-field"
          required
        />
        <NumberInput
          value={principal}
          onChange={setPrincipal}
          min={1}
          placeholder="টাকার পরিমাণ *"
          required
        />
        <input
          type="text"
          placeholder="কারণ *"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="input-field"
          required
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-semibold mb-1">প্রদানের তারিখ</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field !px-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">সম্ভাব্য ফেরত তারিখ</label>
            <input
              type="date"
              value={expectedReturnDate}
              onChange={(e) => setExpectedReturnDate(e.target.value)}
              className="input-field !px-2.5 text-sm"
            />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary w-full disabled:opacity-60">
          {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
        </button>
      </form>
    </Modal>
  );
};

const AmountNoteModal: React.FC<{
  title: string;
  buttonLabel: string;
  onClose: () => void;
  onSave: (amount: number, date: string, note: string) => Promise<void>;
}> = ({ title, buttonLabel, onClose, onSave }) => {
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) return;
    setSaving(true);
    try {
      await onSave(Number(amount), date, note.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose} maxWidthClass="max-w-sm">
      <form onSubmit={handleSubmit} className="space-y-3">
        <NumberInput
          value={amount}
          onChange={setAmount}
          min={1}
          placeholder="টাকার পরিমাণ *"
          required
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="input-field"
        />
        <input
          type="text"
          placeholder="মন্তব্য (ঐচ্ছিক)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="input-field"
        />
        <button type="submit" disabled={saving} className="btn-primary w-full disabled:opacity-60">
          {saving ? 'সংরক্ষণ হচ্ছে...' : buttonLabel}
        </button>
      </form>
    </Modal>
  );
};
