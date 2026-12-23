'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Briefcase,
  Cloud,
  FileText,
  HeartHandshake,
  Home,
  LogOut,
  PlusCircle,
  Receipt,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useAppData } from '@/store/useAppData';
import type { ExpenseEntry, ReceiptEntry } from '@/types';
import { BusinessView } from './BusinessView';
import { DepositModal } from './DepositModal';
import { ExpenseModal } from './ExpenseModal';
import { FundView } from './FundView';
import { HomeView, type NavTabKey } from './HomeView';
import { LedgerView } from './LedgerView';
import { LoginScreen } from './LoginScreen';
import { MembersView } from './MembersView';
import { ReportsView } from './ReportsView';

export const AppShell: React.FC = () => {
  const {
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
  } = useAppData();

  const [activeTab, setActiveTab] = useState<NavTabKey>('home');
  const [depositMemberId, setDepositMemberId] = useState<number | undefined>(undefined);
  const [adjustReceipt, setAdjustReceipt] = useState<ReceiptEntry | null>(null);
  const [adjustExpense, setAdjustExpense] = useState<ExpenseEntry | null>(null);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  if (initializing) {
    return (
      <div className="min-h-screen islamic-pattern-bg flex items-center justify-center p-6">
        <div className="surface-card p-6 w-full max-w-sm space-y-3 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl islamic-hero-gradient flex items-center justify-center">
            <img src="/logo.png" alt="লোগো" className="w-10 h-10 object-contain mix-blend-screen" />
          </div>
          <div className="text-base font-bold text-[#0F7A4A]">হিসাব লোড হচ্ছে...</div>
          <div className="h-2 rounded-full bg-[#E5EDE8] overflow-hidden">
            <div className="h-full w-1/2 bg-[#0F7A4A] rounded-full animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen data={data} isCloudMode={isCloudMode} onLogin={login} />;
  }

  const navItems: { key: NavTabKey; label: string; icon: typeof Home }[] = [
    { key: 'home', label: 'হোম', icon: Home },
    { key: 'ledger', label: 'লেনদেন', icon: Receipt },
    { key: 'members', label: 'সদস্য', icon: Users },
    { key: 'business', label: 'ব্যবসা', icon: Briefcase },
    { key: 'fund', label: 'ফান্ড', icon: HeartHandshake },
    { key: 'reports', label: 'রিপোর্ট', icon: FileText },
  ];

  const isAdmin = session.role === 'admin';

  return (
    <div className="min-h-screen islamic-pattern-bg relative flex flex-col lg:flex-row pb-20 lg:pb-0">
      {/* ব্যাকগ্রাউন্ডে লোগো ওয়াটারমার্ক */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden no-print">
        <img
          src="/logo.png"
          alt=""
          aria-hidden="true"
          className="w-[420px] max-w-[85vw] opacity-[0.04] invert mix-blend-multiply select-none"
        />
      </div>

      {/* ডেস্কটপ সাইডবার */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:sticky lg:top-0 lg:h-screen bg-white/95 backdrop-blur-sm border-r border-[#D5E2DB] z-30 no-print shrink-0">
        <div className="p-5 border-b border-[#E6ECE9]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl islamic-hero-gradient flex items-center justify-center shrink-0 overflow-hidden border border-[#C89D3C]/40 shadow-sm">
              <img src="/logo.png" alt="লোগো" className="w-9 h-9 object-contain mix-blend-screen" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-[#0F7A4A] truncate leading-tight">
                {data.settings.organizationName}
              </h1>
              <p className="text-xs text-[#5A6C63] truncate mt-0.5">{session.label}</p>
            </div>
          </div>

          {isCloudMode && (
            <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-[#0F7A4A] border border-emerald-200">
              <Cloud className="w-3 h-3" /> ক্লাউড সিঙ্ক সক্রিয়
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold cursor-pointer transition ${
                  active
                    ? 'bg-[#EAF4EE] text-[#0F7A4A] shadow-[inset_3px_0_0_0_#0F7A4A]'
                    : 'text-[#4B5B54] hover:bg-[#F3F7F4] hover:text-[#1C2421]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E6ECE9] space-y-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setDepositMemberId(undefined);
                setAdjustReceipt(null);
                setShowDepositModal(true);
              }}
              className="btn-primary w-full !min-h-[42px] text-sm"
            >
              <PlusCircle className="w-4 h-4" />
              দ্রুত জমা নিন
            </button>
          )}
          <div className="flex gap-2">
            {isCloudMode && (
              <button
                type="button"
                onClick={refresh}
                disabled={loading}
                title="সর্বশেষ হিসাব রিফ্রেশ করুন"
                className="btn-secondary !min-h-[40px] !px-3 flex-1 text-xs"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#0F7A4A]' : ''}`} />
                রিফ্রেশ
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void logout();
                setActiveTab('home');
              }}
              className="btn-secondary !min-h-[40px] !px-3 flex-1 text-xs"
            >
              <LogOut className="w-4 h-4" />
              লগআউট
            </button>
          </div>
        </div>
      </aside>

      {/* মোবাইল উপরের বার */}
      <header className="lg:hidden bg-white/95 backdrop-blur-sm border-b border-[#D5E2DB] sticky top-0 z-30 no-print">
        <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl islamic-hero-gradient flex items-center justify-center shrink-0 overflow-hidden border border-[#C89D3C]/40 shadow-sm">
              <img src="/logo.png" alt="লোগো" className="w-9 h-9 object-contain mix-blend-screen" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-bold text-[#0F7A4A] truncate leading-tight">
                  {data.settings.organizationName}
                </h1>
                {isCloudMode && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-[#0F7A4A] border border-emerald-200 shrink-0">
                    <Cloud className="w-3 h-3" /> অনলাইন
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5A6C63] truncate">{session.label}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isCloudMode && (
              <button
                type="button"
                onClick={refresh}
                disabled={loading}
                aria-label="রিফ্রেশ"
                className="min-h-[40px] px-2.5 rounded-xl border border-[#D1DBD6] hover:bg-[#EEF3F0] cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#0F7A4A]' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void logout();
                setActiveTab('home');
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#D1DBD6] text-sm font-semibold flex items-center gap-1.5 hover:bg-[#EEF3F0] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              লগআউট
            </button>
          </div>
        </div>
      </header>

      {/* মূল কন্টেন্ট */}
      <main className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-4 py-4 sm:py-6">
        {syncError && (
          <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-[#B91C1C]">
            {syncError}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            {activeTab === 'home' && (
              <HomeView
                data={data}
                session={session}
                onOpenDeposit={() => {
                  setDepositMemberId(undefined);
                  setAdjustReceipt(null);
                  setShowDepositModal(true);
                }}
                onOpenExpense={() => {
                  setAdjustExpense(null);
                  setShowExpenseModal(true);
                }}
                onUpdateOpeningSplit={updateOpeningSplit}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'ledger' && (
              <LedgerView
                data={data}
                session={session}
                onOpenDeposit={() => {
                  setDepositMemberId(undefined);
                  setAdjustReceipt(null);
                  setShowDepositModal(true);
                }}
                onOpenExpense={() => {
                  setAdjustExpense(null);
                  setShowExpenseModal(true);
                }}
                onAdjustReceipt={(r) => {
                  setAdjustReceipt(r);
                  setShowDepositModal(true);
                }}
                onAdjustExpense={(e) => {
                  setAdjustExpense(e);
                  setShowExpenseModal(true);
                }}
              />
            )}

            {activeTab === 'members' && (
              <MembersView
                data={data}
                session={session}
                onUpdateMember={updateMember}
                onAddMember={addMember}
                onQuickDeposit={(mId) => {
                  setDepositMemberId(mId);
                  setAdjustReceipt(null);
                  setShowDepositModal(true);
                }}
              />
            )}

            {activeTab === 'business' && (
              <BusinessView
                data={data}
                session={session}
                onAddSale={addSale}
                onAddInstallment={addInstallment}
                onAddLoan={addLoan}
                onAddLoanRepayment={addLoanRepayment}
              />
            )}

            {activeTab === 'fund' && <FundView data={data} session={session} />}

            {activeTab === 'reports' && (
              <ReportsView
                data={data}
                session={session}
                isCloudMode={isCloudMode}
                onImportBackup={importBackupJson}
                onUpdateAdminPassword={updateAdminPassword}
                onCloseMonth={closeMonth}
                onResetToInitial={resetToInitial}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* মোবাইল নিচের নেভিগেশন */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-sm border-t border-[#DCE5E0] z-30 no-print">
        <div className="max-w-3xl mx-auto grid grid-cols-6">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`min-h-[60px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer transition ${
                  active ? 'text-[#0F7A4A] bg-[#F0F7F3]' : 'text-[#5A6C63] hover:text-[#1C2421]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <AnimatePresence>
        {showDepositModal && isAdmin && (
          <DepositModal
            data={data}
            initialMemberId={depositMemberId}
            initialAdjustmentFor={adjustReceipt}
            onClose={() => {
              setShowDepositModal(false);
              setAdjustReceipt(null);
            }}
            onSubmit={addReceipt}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showExpenseModal && isAdmin && (
          <ExpenseModal
            initialAdjustmentFor={adjustExpense}
            onClose={() => {
              setShowExpenseModal(false);
              setAdjustExpense(null);
            }}
            onSubmit={addExpense}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
