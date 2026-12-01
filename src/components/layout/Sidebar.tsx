'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  LayoutDashboard,
  QrCode,
  MapPin,
  CalendarCheck,
  Navigation,
  AlertTriangle,
  BellRing,
  FileSpreadsheet,
  Settings,
  Users,
  Compass,
  X,
} from 'lucide-react';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { role } = useAuth();

  interface SidebarItem {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    highlight?: boolean;
    guardHidden?: boolean;
  }

  interface SidebarSection {
    title: string;
    guardHidden?: boolean;
    items: SidebarItem[];
  }

  const allMenuItems: SidebarSection[] = [
    {
      title: 'TỔNG QUAN',
      items: [
        { href: '/dashboard', label: 'Dashboard Realtime', icon: LayoutDashboard, guardHidden: true },
        { href: '/patrol', label: 'Tuần tra & Quét QR', icon: QrCode, highlight: true },
        { href: '/map', label: 'Bản đồ tuần tra', icon: MapPin, guardHidden: true },
      ],
    },
    {
      title: 'ĐIỀU HÀNH & LẬP LỊCH',
      guardHidden: true,
      items: [
        { href: '/shifts', label: 'Quản lý Ca trực', icon: CalendarCheck },
        { href: '/routes', label: 'Lộ trình tuần tra', icon: Compass },
        { href: '/points', label: 'Điểm tuần tra & QR', icon: Navigation },
      ],
    },
    {
      title: 'AN NINH & GIÁM SÁT',
      guardHidden: true,
      items: [
        { href: '/incidents', label: 'Quản lý Sự cố', icon: AlertTriangle },
        { href: '/alerts', label: 'Cảnh báo Realtime', icon: BellRing },
        { href: '/reports', label: 'Nhật ký & Báo cáo', icon: FileSpreadsheet },
      ],
    },
    {
      title: 'HỆ THỐNG & NHÂN SỰ',
      items: [
        { href: '/users', label: 'Cấp tài khoản & Nhân sự', icon: Users, guardHidden: true },
        { href: '/profile', label: 'Hồ sơ cá nhân', icon: Users },
        { href: '/settings', label: 'Cài đặt hệ thống', icon: Settings, guardHidden: true },
      ],
    },
  ];

  const menuItems = allMenuItems
    .filter((section) => !(role === 'guard' && section.guardHidden))
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !(role === 'guard' && item.guardHidden)),
    }));

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      <aside
        className={`fixed top-16 bottom-0 left-0 z-50 w-64 bg-slate-900 border-r border-slate-800 text-slate-200 flex flex-col transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Mobile close button */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 lg:hidden">
          <span className="font-semibold text-white">Menu Điều hướng</span>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {menuItems.map((section, idx) => (
            <div key={idx} className="space-y-1">
              <h3 className="px-3 text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                {section.title}
              </h3>
              <div className="mt-2 space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40 font-semibold'
                          : item.highlight
                          ? 'bg-slate-800/80 text-emerald-400 hover:bg-slate-800 hover:text-emerald-300 border border-emerald-900/30'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.highlight ? 'text-emerald-400' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                      {item.highlight && !isActive && (
                        <span className="ml-auto text-[9px] bg-emerald-950 text-emerald-400 border border-emerald-800/60 px-1.5 py-0.5 rounded-md">
                          Quét
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-slate-800 text-[11px] text-slate-400 bg-slate-950/40">
          <p className="font-semibold text-slate-300">Smart Security Patrol</p>
          <p className="text-[10px] mt-0.5">Xác thực GPS & QR Code Server-side</p>
          <div className="mt-2 flex items-center gap-1.5 text-emerald-400 font-mono text-[10px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>WGS-84 Haversine Engine</span>
          </div>
        </div>
      </aside>
    </>
  );
}
