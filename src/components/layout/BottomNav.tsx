'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { LayoutDashboard, QrCode, MapPin, AlertTriangle, CalendarCheck, User } from 'lucide-react';

export function BottomNav() {
  const pathname = usePathname();
  const { role } = useAuth();

  const navItems =
    role === 'guard'
      ? [
          { href: '/patrol', label: 'Trực & Quét QR', icon: QrCode, isCenter: true },
          { href: '/profile', label: 'Hồ sơ', icon: User },
        ]
      : [
          { href: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
          { href: '/map', label: 'Bản đồ', icon: MapPin },
          { href: '/patrol', label: 'Quét QR', icon: QrCode, isCenter: true },
          { href: '/incidents', label: 'Sự cố', icon: AlertTriangle },
          { href: '/shifts', label: 'Ca trực', icon: CalendarCheck },
        ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-2 py-1 shadow-2xl">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          if (item.isCenter) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative -top-4 flex flex-col items-center group"
              >
                <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-xl shadow-emerald-900/60 ring-4 ring-slate-900 group-active:scale-95 transition-all">
                  <Icon className="w-7 h-7" />
                </div>
                <span className="text-[10px] font-bold text-emerald-400 mt-1">
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center py-1.5 px-3 rounded-xl transition-colors ${
                isActive
                  ? 'text-emerald-400 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="text-[10px]">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
