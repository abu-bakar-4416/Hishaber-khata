'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ClipboardCheck, Cloud, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import type { ActionResult } from '@/store/useAppData';
import type { AppData, UserRole } from '@/types';

interface LoginScreenProps {
  data: AppData;
  isCloudMode: boolean;
  onLogin: (
    role: UserRole,
    memberIdInput: string,
    passwordInput: string
  ) => Promise<ActionResult>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ data, isCloudMode, onLogin }) => {
  const [mode, setMode] = useState<UserRole>('member');
  const [memberInput, setMemberInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await onLogin(mode, memberInput, passwordInput);
      if (!res.ok) {
        setError(res.error || 'প্রবেশ করা যায়নি।');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen islamic-pattern-bg relative overflow-hidden flex flex-col items-center justify-center p-4">
      {/* ব্যাকগ্রাউন্ডে লোগো ওয়াটারমার্ক */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
        <img
          src="/logo.png"
          alt=""
          aria-hidden="true"
          className="w-[460px] max-w-[90vw] opacity-[0.05] invert mix-blend-multiply select-none"
        />
      </div>

      <div className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 rounded-full bg-[#0F7A4A]/10 blur-3xl" />
      <div className="pointer-events-none fixed -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#C89D3C]/12 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-sm rounded-3xl shadow-[0_24px_60px_-15px_rgba(7,61,37,0.22)] border border-[#D4E2DA] overflow-hidden"
      >
        {/* ক্যালিগ্রাফি ও লোগো হেডার */}
        <div className="islamic-hero-gradient text-white px-6 pt-5 pb-6 text-center relative overflow-hidden">
          <img
            src="/logo.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-8 w-52 opacity-15 mix-blend-screen select-none"
          />

          <p className="font-calligraphy text-lg text-[#F3DFA2] tracking-wide">
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
          </p>

          <div className="my-2.5 flex items-center justify-center">
            <img
              src="/logo.png"
              alt="আল-আমানাহ পরিষদ লোগো"
              className="h-24 w-auto object-contain mix-blend-screen drop-shadow-[0_2px_10px_rgba(0,0,0,0.25)]"
            />
          </div>

          <div className="flex items-center justify-center gap-2 my-1.5">
            <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#DFC06C]" />
            <span className="text-[#DFC06C] text-xs">✦</span>
            <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#DFC06C]" />
          </div>

          <h1 className="text-[22px] font-bold tracking-tight">{data.settings.organizationName}</h1>
          <p className="text-xs text-emerald-100/90 mt-0.5 flex items-center justify-center gap-1.5">
            <span>আমানতদারি ও স্বচ্ছ হিসাব ব্যবস্থাপনা</span>
            {isCloudMode && (
              <span className="inline-flex items-center gap-1 bg-white/15 px-2 py-0.5 rounded-full text-[11px]">
                <Cloud className="w-3 h-3" /> অনলাইন
              </span>
            )}
          </p>
        </div>

        <div className="p-6">
          {/* ভূমিকা নির্বাচন: সদস্য, অ্যাডমিন, নিরীক্ষক */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#EEF3EF] p-1.5 rounded-2xl mb-5 border border-[#DCE6E0]">
            {(
              [
                ['member', 'সদস্য', User],
                ['admin', 'অ্যাডমিন', ShieldCheck],
                ['auditor', 'নিরীক্ষক', ClipboardCheck],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMode(key);
                  setError('');
                  setPasswordInput('');
                }}
                className={`min-h-[44px] rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  mode === key
                    ? 'bg-white text-[#0F7A4A] shadow-sm border border-[#D4E2DA]'
                    : 'text-[#4B5B54] hover:text-[#1C2421]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'member' ? (
              <div>
                <label htmlFor="member-no-input" className="block text-sm font-semibold mb-1.5 text-[#1C2421]">
                  সদস্য নম্বর (১–৯০)
                </label>
                <input
                  id="member-no-input"
                  type="text"
                  inputMode="numeric"
                  value={memberInput}
                  onChange={(e) => setMemberInput(e.target.value)}
                  placeholder="যেমন: ১ বা ২২"
                  className="input-field text-base"
                  required
                />
              </div>
            ) : mode === 'admin' ? (
              <div className="rounded-xl bg-[#F2F7F4] border border-[#CFE2D7] px-4 py-3 text-sm text-[#1C2421]">
                অ্যাডমিন (ক্যাশিয়ার) হিসেবে জমা, খরচ, সদস্য ও ব্যবসার হিসাব পরিচালনা করতে পারবেন।
              </div>
            ) : (
              <div className="rounded-xl bg-[#FFF9ED] border border-[#F0DCAD] px-4 py-3 text-sm text-[#6B5423]">
                নিরীক্ষক হিসেবে সব হিসাব যাচাই ও মাস শেষে হাতে ও ব্যাংকের টাকা মিলিয়ে মাস বন্ধ করতে পারবেন।
              </div>
            )}

            <div>
              <label htmlFor="login-password-input" className="block text-sm font-semibold mb-1.5 text-[#1C2421]">
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  id="login-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={
                    mode === 'member'
                      ? 'মোবাইলের শেষ ৪ ডিজিট বা 00 + সদস্য নং'
                      : mode === 'admin'
                      ? 'অ্যাডমিন পাসওয়ার্ড লিখুন'
                      : 'নিরীক্ষক পাসওয়ার্ড লিখুন'
                  }
                  className="input-field pl-10 pr-11 text-base"
                  required
                />
                <Lock className="w-4 h-4 text-[#5D6F67] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#5D6F67] hover:text-[#1C2421] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#B91C1C]">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full text-base disabled:opacity-60">
              {submitting ? 'যাচাই হচ্ছে...' : 'প্রবেশ করুন'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#E6ECE9] text-xs text-[#55665E] space-y-1.5">
            {mode === 'member' ? (
              <>
                <p>• মোবাইল নম্বর থাকলে: নম্বরের শেষ ৪ ডিজিট পাসওয়ার্ড।</p>
                <p>
                  • মোবাইল নম্বর না থাকলে: <span className="font-semibold">00</span> + সদস্য নম্বর (যেমন সদস্য নং ২ হলে{' '}
                  <span className="font-semibold">002</span> বা <span className="font-semibold">0002</span>)।
                </p>
              </>
            ) : mode === 'admin' ? (
              <p>
                • প্রাথমিক অ্যাডমিন পাসওয়ার্ড: <span className="font-semibold">admin</span> (লগইনের পর রিপোর্ট ট্যাব থেকে বদলাতে পারবেন)।
              </p>
            ) : (
              <p>
                • প্রাথমিক নিরীক্ষক পাসওয়ার্ড: <span className="font-semibold">auditor</span> (ডাটাবেজ মাইগ্রেশন ০০২ রান করার পর সক্রিয় হয়)।
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
