'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { ShieldCheck } from 'lucide-react';

export default function HomePage() {
  const { role, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (role === 'guard') {
      router.replace('/patrol');
    } else {
      router.replace('/dashboard');
    }
  }, [role, isAuthenticated, isLoading, router]);

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center text-center px-4">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-xl shadow-emerald-900/40 mb-4 animate-pulse">
        <ShieldCheck className="w-9 h-9 text-white" />
      </div>
      <p className="text-sm text-slate-400">Đang chuyển hướng hệ thống...</p>
    </div>
  );
}
