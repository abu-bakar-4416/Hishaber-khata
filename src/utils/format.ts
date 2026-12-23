const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => {
    const idx = BN_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export function parseLocalizedNumber(input: string): number {
  const cleaned = toEnglishDigits(input).replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

export function formatTaka(amount: number): string {
  const isNegative = amount < 0;
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toLocaleString('en-IN');
  const bn = toBanglaDigits(formatted);
  return `${isNegative ? '-৳' : '৳'}${bn}`;
}

export function formatBanglaNumber(num: number): string {
  return toBanglaDigits(Math.round(num).toLocaleString('en-IN'));
}

export function formatMemberNo(id: number): string {
  return toBanglaDigits(String(id).padStart(2, '0'));
}

export function formatDateBn(isoDate: string): string {
  if (!isoDate) return '—';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return toBanglaDigits(isoDate);
  const [y, m, d] = parts;
  const mIdx = Number(m) - 1;
  const monthName = BN_MONTHS[mIdx] ?? m;
  return `${toBanglaDigits(Number(d))} ${monthName} ${toBanglaDigits(y)}`;
}

export function getMonthLabel(year: number, month: number): string {
  if (month === 0) return `ভর্তি / অন্যান্য (${toBanglaDigits(year)})`;
  return `${BN_MONTHS[month - 1] ?? month} ${toBanglaDigits(year)}`;
}

export function getCleanMobileDigits(phone: string): string {
  return toEnglishDigits(phone).replace(/\D/g, '');
}

export function hasValidMobileForPassword(phone: string): boolean {
  const digits = getCleanMobileDigits(phone);
  return digits.length >= 11;
}

/**
 * পাসওয়ার্ড নিয়ম:
 * - বৈধ মোবাইল নম্বর থাকলে: শেষ ৪ ডিজিট
 * - নম্বর না থাকলে (বা অসম্পূর্ণ হলে): "00" + সদস্য নম্বর
 */
export function getMemberExpectedPasswords(memberId: number, phone: string): string[] {
  const digits = getCleanMobileDigits(phone);
  if (digits.length >= 11) {
    return [digits.slice(-4)];
  }
  const raw = `00${memberId}`;
  const padded = `00${String(memberId).padStart(2, '0')}`;
  return raw === padded ? [raw] : [raw, padded];
}

export function getDividendStatus2026(paidMonthsCount: number): {
  label: string;
  tone: 'green' | 'amber' | 'red';
} {
  if (paidMonthsCount === 0) {
    return { label: 'লভ্যাংশ নেই (০ মাস)', tone: 'red' };
  }
  if (paidMonthsCount <= 7) {
    return { label: 'শর্তসাপেক্ষ (১৫ ডিসেম্বরের মধ্যে ৮ মাস)', tone: 'amber' };
  }
  return { label: 'লভ্যাংশের যোগ্য (৮–১২ মাস)', tone: 'green' };
}

/**
 * জানুয়ারি ২০২৭ থেকে: টানা ৫ মাস বিলম্বে লভ্যাংশ নেই।
 */
export function getDividendStatus2027(
  paidMonths2026: number[],
  paidMonths2027: number[],
  uptoMonth = 12
): {
  eligible: boolean;
  maxConsecutiveMissed: number;
  label: string;
  tone: 'green' | 'amber' | 'red';
} {
  if (paidMonths2026.length < 12) {
    return {
      eligible: false,
      maxConsecutiveMissed: 0,
      label: '২০২৬ বকেয়া বাকি',
      tone: 'amber',
    };
  }
  const paidSet = new Set(paidMonths2027);
  let streak = 0;
  let maxStreak = 0;
  for (let m = 1; m <= uptoMonth; m++) {
    if (paidSet.has(m)) {
      streak = 0;
    } else {
      streak += 1;
      if (streak > maxStreak) maxStreak = streak;
    }
  }
  if (maxStreak >= 5) {
    return {
      eligible: false,
      maxConsecutiveMissed: maxStreak,
      label: `লভ্যাংশ বাতিল (টানা ${toBanglaDigits(maxStreak)} মাস বকেয়া)`,
      tone: 'red',
    };
  }
  return {
    eligible: true,
    maxConsecutiveMissed: maxStreak,
    label: paidMonths2027.length > 0 ? '২০২৭ লভ্যাংশযোগ্য' : '২০২৭ চালু হয়নি',
    tone: 'green',
  };
}

export function getMemberMonthBand(paidMonthsCount: number): '0' | '1-7' | '8-12' {
  if (paidMonthsCount === 0) return '0';
  if (paidMonthsCount <= 7) return '1-7';
  return '8-12';
}
