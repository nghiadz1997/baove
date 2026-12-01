import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Trường Cao Đẳng Bách Khoa Nam Sài Gòn | Quản Lý Tuần Tra QR & GPS',
  description: 'Hệ thống quản lý, giám sát tuần tra bảo vệ chuyên nghiệp bằng mã QR và định vị GPS thời gian thực tại Trường Cao Đẳng Bách Khoa Nam Sài Gòn.',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    apple: '/icon-192x192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body suppressHydrationWarning className="min-h-full flex flex-col bg-slate-950 font-sans text-slate-100">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
