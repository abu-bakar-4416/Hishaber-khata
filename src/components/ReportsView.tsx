'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Lock,
  Printer,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { ActionResult } from '@/store/useAppData';
import type { AppData, UserSession } from '@/types';
import { calculatePeriodSummary, calculateSummary } from '@/utils/calculations';
import { exportBackupJson, exportToExcel } from '@/utils/exportReports';
import {
  BN_MONTHS,
  formatBanglaNumber,
  formatDateBn,
  formatTaka,
  getMonthLabel,
  toBanglaDigits,
} from '@/utils/format';
import { NumberInput } from './ui/NumberInput';
import { useToast } from './ui/ToastProvider';

interface ReportsViewProps {
  data: AppData;
  session: UserSession;
  isCloudMode: boolean;
  onImportBackup: (jsonText: string) => ActionResult;
  onUpdateAdminPassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  onCloseMonth: (payload: {
    year: number;
    month: number;
    cashCounted: number;
    bankBalance: number;
    systemCash: number;
    note: string;
  }) => Promise<ActionResult>;
  onResetToInitial: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  data,
  session,
  isCloudMode,
  onImportBackup,
  onUpdateAdminPassword,
  onCloseMonth,
  onResetToInitial,
}) => {
  const { showToast, confirmAction } = useToast();
  const isAdmin = session.role === 'admin';
  const isPrivileged = session.role === 'admin' || session.role === 'auditor';
  const summary = calculateSummary(data);

  // মাস/বছর ফিল্টার
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all');
  const [monthFilter, setMonthFilter] = useState<number | 'all'>('all');
  const periodSummary = useMemo(
    () => calculatePeriodSummary(data, yearFilter, monthFilter),
    [data, yearFilter, monthFilter]
  );

  // পাসওয়ার্ড পরিবর্তন
  const [currentPwd, setCurrentPwd] = useState('');
  const [newAdminPwd, setNewAdminPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  // মাস বন্ধ (নিরীক্ষক)
  const [closeYear, setCloseYear] = useState(2026);
  const [closeMonthNo, setCloseMonthNo] = useState(12);
  const [cashCounted, setCashCounted] = useState<number>(summary.cashInHand);
  const [bankBalance, setBankBalance] = useState<number>(0);
  const [closeNote, setCloseNote] = useState('');
  const [closingMonth, setClosingMonth] = useState(false);

  const [exporting, setExporting] = useState(false);

  const handleExcelDownload = async () => {
    setExporting(true);
    try {
      await exportToExcel(data, session.role);
      showToast('Excel রিপোর্ট ডাউনলোড হয়েছে।', 'success');
    } catch {
      showToast('Excel তৈরি করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleBackupUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = onImportBackup(reader.result);
        showToast(
          res.ok ? 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে।' : res.error || 'ব্যাকআপ রিস্টোর হয়নি।',
          res.ok ? 'success' : 'error'
        );
      }
    };
    reader.readAsText(file);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPwd.trim()) {
      showToast('বর্তমান অ্যাডমিন পাসওয়ার্ড লিখুন।', 'error');
      return;
    }
    if (newAdminPwd.trim().length < 4) {
      showToast('নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের দিন।', 'error');
      return;
    }
    setChangingPwd(true);
    try {
      const res = await onUpdateAdminPassword(currentPwd.trim(), newAdminPwd.trim());
      if (!res.ok) {
        showToast(res.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।', 'error');
        return;
      }
      setCurrentPwd('');
      setNewAdminPwd('');
      showToast('অ্যাডমিন পাসওয়ার্ড নিরাপদভাবে পরিবর্তন হয়েছে।', 'success');
    } finally {
      setChangingPwd(false);
    }
  };

  const handleCloseMonthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirmAction({
      title: `${getMonthLabel(closeYear, closeMonthNo)} মাস বন্ধ করবেন?`,
      message:
        'মাস বন্ধ করলে এই মাসের সাধারণ জমা এন্ট্রি লক হয়ে যাবে (ভুল হলে শুধু সংশোধনী দেওয়া যাবে)।',
      confirmLabel: 'মাস বন্ধ করুন',
    });
    if (!ok) return;

    setClosingMonth(true);
    try {
      const res = await onCloseMonth({
        year: closeYear,
        month: closeMonthNo,
        cashCounted,
        bankBalance,
        systemCash: summary.cashInHand,
        note: closeNote.trim(),
      });
      if (!res.ok) {
        showToast(res.error || 'মাস বন্ধ করা যায়নি।', 'error');
        return;
      }
      setCloseNote('');
      showToast(`${getMonthLabel(closeYear, closeMonthNo)} সফলভাবে বন্ধ করা হয়েছে।`, 'success');
    } finally {
      setClosingMonth(false);
    }
  };

  const handleReset = async () => {
    const ok = await confirmAction({
      title: 'প্রাথমিক ডেটায় রিসেট করবেন?',
      message: 'সব লোকাল নতুন এন্ট্রি মুছে ২০ নভেম্বরের প্রাথমিক হিসাবে ফিরে যাবে।',
      confirmLabel: 'হ্যাঁ, রিসেট করুন',
      danger: true,
    });
    if (!ok) return;
    onResetToInitial();
    showToast('প্রাথমিক হিসাবে রিসেট করা হয়েছে।', 'success');
  };

  const reconciledTotal = (Number(cashCounted) || 0) + (Number(bankBalance) || 0);
  const diff = reconciledTotal - summary.cashInHand;

  return (
    <div className="space-y-4">
      {/* মাস/বছর ফিল্টার ও রিপোর্ট */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[22px] font-bold">রিপোর্ট ও হিসাব বিবরণী</h2>
            <p className="text-xs text-[#5A6C63]">
              শুরুর তারিখ: {formatDateBn(data.opening.asOfDate)} • মোট সদস্য:{' '}
              {formatBanglaNumber(data.memberBandStats?.total ?? data.members.length)} জন
            </p>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={handleExcelDownload}
              disabled={exporting}
              className="btn-primary !min-h-[42px] text-sm disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {exporting ? 'তৈরি হচ্ছে...' : 'Excel ডাউনলোড'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary !min-h-[42px] text-sm"
            >
              <Printer className="w-4 h-4" />
              PDF / প্রিন্ট
            </button>
          </div>
        </div>

        {/* সময়কাল বাছাই */}
        <div className="grid grid-cols-2 gap-3 bg-[#F7F9F8] p-3 rounded-xl border border-[#E6ECE9] no-print">
          <div>
            <label className="block text-xs font-semibold text-[#5A6C63] mb-1">বছর বাছাই</label>
            <select
              value={String(yearFilter)}
              onChange={(e) =>
                setYearFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="input-field !min-h-[40px] text-sm"
            >
              <option value="all">সকল বছর</option>
              <option value="2026">২০২৬</option>
              <option value="2027">২০২৭</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5A6C63] mb-1">মাস বাছাই</label>
            <select
              value={String(monthFilter)}
              onChange={(e) =>
                setMonthFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="input-field !min-h-[40px] text-sm"
            >
              <option value="all">সকল মাস</option>
              {BN_MONTHS.map((mName, idx) => (
                <option key={mName} value={String(idx + 1)}>
                  {mName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(yearFilter !== 'all' || monthFilter !== 'all') && (
          <div className="rounded-xl bg-[#F0F7F3] border border-[#CFE5D9] p-4 space-y-2 text-sm">
            <div className="font-bold text-[#0F7A4A]">
              নির্বাচিত সময়ের লেনদেন (
              {yearFilter === 'all' ? 'সব বছর' : toBanglaDigits(yearFilter)} •{' '}
              {monthFilter === 'all' ? 'সব মাস' : BN_MONTHS[monthFilter - 1]})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <div className="text-xs text-[#5A6C63]">নতুন জমা</div>
                <div className="font-bold text-[#15803D]">+{formatTaka(periodSummary.totalReceipts)}</div>
              </div>
              <div>
                <div className="text-xs text-[#5A6C63]">কিস্তি + কর্জ ফেরত</div>
                <div className="font-bold text-[#15803D]">
                  +{formatTaka(periodSummary.installmentsCollected + periodSummary.qardReturned)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#5A6C63]">মোট খরচ</div>
                <div className="font-bold text-[#B91C1C]">-{formatTaka(periodSummary.totalExpenses)}</div>
              </div>
              <div>
                <div className="text-xs text-[#5A6C63]">সময়কালের নিট প্রবাহ</div>
                <div className="font-bold">{formatTaka(periodSummary.netPeriodFlow)}</div>
              </div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#DCE5E0] text-left text-[#5A6C63]">
                <th className="py-2 pr-4">খাত (সর্বমোট ব্যালেন্স শিট)</th>
                <th className="py-2 text-right">টাকা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0]">
              <tr>
                <td className="py-2.5">প্রারম্ভিক ভর্তি</td>
                <td className="py-2.5 text-right font-semibold">{formatTaka(data.opening.admissionTotal)}</td>
              </tr>
              <tr>
                <td className="py-2.5">প্রারম্ভিক সঞ্চয় ও কল্যাণ</td>
                <td className="py-2.5 text-right font-semibold">
                  {formatTaka(data.opening.combinedSavingsAndWelfare)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5">নতুন আদায় (ভর্তি + সঞ্চয় + কল্যাণ)</td>
                <td className="py-2.5 text-right font-semibold text-[#15803D]">
                  +{formatTaka(summary.totalNewReceipts)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5">ব্যবসার কিস্তি আদায়</td>
                <td className="py-2.5 text-right font-semibold text-[#15803D]">
                  +{formatTaka(summary.totalInstallmentsCollected)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5">কর্জে হাসানাহ ফেরত</td>
                <td className="py-2.5 text-right font-semibold text-[#15803D]">
                  +{formatTaka(summary.totalQardReturned)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5">মোট ব্যবসায় বিনিয়োগ</td>
                <td className="py-2.5 text-right font-semibold text-[#B7791F]">
                  {formatTaka(summary.totalBusinessCost)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5">কর্জে হাসানাহ বকেয়া</td>
                <td className="py-2.5 text-right font-semibold">{formatTaka(summary.totalQardOutstanding)}</td>
              </tr>
              <tr>
                <td className="py-2.5">মোট কল্যাণ খরচ</td>
                <td className="py-2.5 text-right font-semibold text-[#B91C1C]">
                  {formatTaka(summary.welfareTotalSpent)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5">মোট আনুষঙ্গিক ও লটারি খরচ</td>
                <td className="py-2.5 text-right font-semibold text-[#B91C1C]">
                  {formatTaka(data.opening.miscExpense + summary.newMiscExpense + summary.newLotteryExpense)}
                </td>
              </tr>
              <tr className="bg-[#F0F7F3] font-bold text-base">
                <td className="py-3 px-2 rounded-l-lg">বর্তমান হাতে থাকা টাকা</td>
                <td className="py-3 px-2 text-right text-[#0F7A4A] rounded-r-lg">
                  {formatTaka(summary.cashInHand)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* মাস বন্ধ ও নিরীক্ষা (অ্যাডমিন ও নিরীক্ষক) */}
      {isPrivileged && (
        <div className="surface-card p-5 space-y-4 no-print">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#0F7A4A]" />
            <h3 className="text-lg font-bold">মাস শেষে হিসাব মেলানো ও মাস বন্ধ</h3>
          </div>
          <p className="text-xs text-[#5A6C63]">
            মাস শেষে নিরীক্ষক হাতে থাকা নগদ ও ব্যাংকের টাকা মিলিয়ে মাস বন্ধ করলে ঐ মাসে আর সাধারণ জমা বসবে না।
          </p>

          <form onSubmit={handleCloseMonthSubmit} className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-xs font-semibold mb-1">বছর</label>
                <select
                  value={closeYear}
                  onChange={(e) => setCloseYear(Number(e.target.value))}
                  className="input-field !min-h-[42px] text-sm"
                >
                  <option value={2026}>২০২৬</option>
                  <option value={2027}>২০২৭</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">মাস</label>
                <select
                  value={closeMonthNo}
                  onChange={(e) => setCloseMonthNo(Number(e.target.value))}
                  className="input-field !min-h-[42px] text-sm"
                >
                  {BN_MONTHS.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">হাতে নগদ (৳)</label>
                <NumberInput
                  value={cashCounted}
                  onChange={setCashCounted}
                  min={0}
                  className="input-field !min-h-[42px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ব্যাংকে জমা (৳)</label>
                <NumberInput
                  value={bankBalance}
                  onChange={setBankBalance}
                  min={0}
                  className="input-field !min-h-[42px] text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F7F9F8] border border-[#E6ECE9] px-3.5 py-2.5 text-sm">
              <span>
                মিলানো মোট: <strong>{formatTaka(reconciledTotal)}</strong> • সিস্টেম হিসাব:{' '}
                <strong>{formatTaka(summary.cashInHand)}</strong>
              </span>
              <span
                className={`font-bold ${
                  diff === 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {diff === 0 ? 'হিসাব শতভাগ মিলেছে ✓' : `পার্থক্য: ${formatTaka(diff)}`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={closeNote}
                onChange={(e) => setCloseNote(e.target.value)}
                placeholder="নিরীক্ষকের মন্তব্য (ঐচ্ছিক)"
                className="input-field !min-h-[42px] flex-1 min-w-[200px]"
              />
              <button
                type="submit"
                disabled={closingMonth}
                className="btn-primary !min-h-[42px] text-sm disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                {closingMonth ? 'বন্ধ হচ্ছে...' : 'মাস বন্ধ করুন'}
              </button>
            </div>
          </form>

          {(data.closedMonths ?? []).length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[#EEF3F0]">
              <div className="text-xs font-bold text-[#5A6C63]">বন্ধ করা মাসসমূহ:</div>
              {(data.closedMonths ?? []).map((cm) => (
                <div
                  key={cm.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-50/70 border border-emerald-200 px-3 py-2 rounded-xl"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-[#15803D]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{getMonthLabel(cm.year, cm.month)}</span>
                    <span className="text-[#5A6C63] font-normal">• {cm.closedBy}</span>
                  </div>
                  <span>
                    নগদ {formatTaka(cm.cashCounted)} + ব্যাংক {formatTaka(cm.bankBalance)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {isAdmin && (
        <div className="surface-card p-5 space-y-4 no-print">
          <h3 className="text-lg font-bold">সাপ্তাহিক ব্যাকআপ ও নিরাপত্তা</h3>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                exportBackupJson(data);
                showToast('JSON ব্যাকআপ ডাউনলোড হয়েছে।', 'success');
              }}
              className="btn-secondary !min-h-[42px] text-sm"
            >
              <Download className="w-4 h-4" />
              JSON ব্যাকআপ ডাউনলোড
            </button>

            {!isCloudMode && (
              <>
                <label className="btn-secondary !min-h-[42px] text-sm cursor-pointer">
                  <Upload className="w-4 h-4" />
                  ব্যাকআপ রিস্টোর
                  <input type="file" accept="application/json" onChange={handleBackupUpload} className="hidden" />
                </label>

                <button
                  type="button"
                  onClick={handleReset}
                  className="btn-secondary !min-h-[42px] text-sm text-[#B91C1C]"
                >
                  <RotateCcw className="w-4 h-4" />
                  প্রাথমিক ডেটায় রিসেট
                </button>
              </>
            )}
          </div>

          <form
            onSubmit={handlePasswordChange}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end pt-3 border-t border-[#EEF3F0]"
          >
            <div>
              <label className="block text-xs font-semibold mb-1">বর্তমান অ্যাডমিন পাসওয়ার্ড</label>
              <input
                type="password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder="বর্তমান পাসওয়ার্ড"
                className="input-field !min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">নতুন অ্যাডমিন পাসওয়ার্ড</label>
              <input
                type="password"
                value={newAdminPwd}
                onChange={(e) => setNewAdminPwd(e.target.value)}
                placeholder="কমপক্ষে ৪ অক্ষর"
                className="input-field !min-h-[42px]"
              />
            </div>
            <button
              type="submit"
              disabled={changingPwd}
              className="btn-primary !min-h-[42px] text-sm disabled:opacity-60"
            >
              {changingPwd ? 'পরিবর্তন হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন'}
            </button>
          </form>
        </div>
      )}

      {isPrivileged && (
        <div className="surface-card p-5 no-print">
          <h3 className="text-lg font-bold mb-3">পরিবর্তনের লগ (অডিট)</h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {data.auditLog.slice(0, 30).map((log) => (
              <div key={log.id} className="text-xs p-2.5 rounded-xl bg-[#F7F9F8] border border-[#E6ECE9]">
                <div className="flex justify-between font-semibold">
                  <span>{log.action}</span>
                  <span className="text-[#5A6C63]">{toBanglaDigits(log.timestamp.slice(0, 10))}</span>
                </div>
                <div className="text-[#4B5B54] mt-0.5">
                  {log.actor}: {log.details}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
