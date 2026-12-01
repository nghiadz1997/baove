'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AuthProvider, useAuth } from '@/lib/auth/AuthContext';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import { ShieldCheck } from 'lucide-react';

function AuthGate({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading, role } = useAuth();

  const isAuthPage = pathname === '/login';

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated && !isAuthPage) {
      router.replace('/login');
      return;
    }

    if (isAuthenticated && isAuthPage) {
      router.replace(role === 'guard' ? '/patrol' : '/dashboard');
      return;
    }

    // Bảo vệ chỉ truy cập giao diện tuần tra & hồ sơ cá nhân
    if (isAuthenticated && role === 'guard' && !isAuthPage) {
      const guardAllowed = pathname === '/patrol' || pathname === '/profile';
      if (!guardAllowed) {
        router.replace('/patrol');
      }
    }
  }, [isLoading, isAuthenticated, isAuthPage, role, pathname, router]);

  if (isAuthPage) {
    return <main className="min-h-screen bg-slate-950">{children}</main>;
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-slate-300">
        <div className="w-12 h-12 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center mb-3 animate-pulse">
          <ShieldCheck className="w-7 h-7 text-emerald-400" />
        </div>
        <p className="text-xs font-medium text-slate-400">
          {isLoading ? 'Đang kiểm tra phiên đăng nhập...' : 'Đang chuyển đến trang đăng nhập...'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-white">
      <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <div className="flex-1 flex">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 lg:pl-64 flex flex-col pb-20 lg:pb-8">
          <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex-1">
            {children}
          </div>
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AuthGate>{children}</AuthGate>
    </AuthProvider>
  );
}
