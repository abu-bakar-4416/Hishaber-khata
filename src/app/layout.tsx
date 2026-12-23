import type { Metadata, Viewport } from 'next';
import { Amiri, Hind_Siliguri } from 'next/font/google';
import { ToastProvider } from '@/components/ui/ToastProvider';
import './globals.css';

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind-siliguri',
  display: 'swap',
});

const amiri = Amiri({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'আল-আমানাহ পরিষদের হিসাব | আমানতদারি ও স্বচ্ছ হিসাব ব্যবস্থাপনা',
  description:
    'আল-আমানাহ পরিষদের পূর্ণাঙ্গ সঞ্চয়, কল্যাণ ফান্ড, বই মুরাবাহা ব্যবসা, কর্জে হাসানাহ, লভ্যাংশ ও সদস্য হিসাব অ্যাপ।',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icon-192.png',
    apple: '/icon-512.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0F7A4A',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className={`${hindSiliguri.variable} ${amiri.variable}`}>
      <body className="min-h-screen bg-[#F4F7F4] text-[#1C2421] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
