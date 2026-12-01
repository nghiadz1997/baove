'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/AuthContext';
import { dataService } from '@/lib/services/dataService';
import { Alert, UserRole } from '@/types';
import { 
  ShieldCheck, 
  Bell, 
  User, 
  LogOut, 
  ChevronDown, 
  Radio, 
  Menu, 
  X,
  AlertTriangle,
  QrCode
} from 'lucide-react';

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  security_manager: 'Quản lý An ninh',
  shift_supervisor: 'Giám sát Ca trực',
  guard: 'Nhân viên Bảo vệ',
  executive: 'Ban Lãnh đạo',
};

const ROLE_BADGE_COLORS: Record<UserRole, string> = {
  super_admin: 'bg-purple-100 text-purple-800 border-purple-300',
  security_manager: 'bg-blue-100 text-blue-800 border-blue-300',
  shift_supervisor: 'bg-amber-100 text-amber-800 border-amber-300',
  guard: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  executive: 'bg-indigo-100 text-indigo-800 border-indigo-300',
};

export function Navbar({ onToggleSidebar }: { onToggleSidebar?: () => void }) {
  const { currentUser, role, guardProfile, logout } = useAuth();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [showAlertMenu, setShowAlertMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  useEffect(() => {
    return dataService.subscribe<Alert[]>('patrol_alerts_v1', (data) => {
      setAlerts(data || []);
    });
  }, []);

  const unreadAlerts = alerts.filter((a) => !a.acknowledged);

  return (
    <header className="sticky top-0 z-40 bg-slate-900 border-b border-slate-800 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Left: Brand & Mobile Toggle */}
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 lg:hidden"
              aria-label="Toggle menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <Link href="/dashboard" className="flex items-center gap-2 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-900/30 group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-bold text-sm sm:text-base tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent block">
                CĐ BÁCH KHOA NAM SÀI GÒN
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold block leading-none">
                Hệ Thống Tuần Tra An Ninh
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Live Guard Status / Quick Scan Button */}
        <div className="hidden md:flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800/80 border border-slate-700 text-xs">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-slate-300 font-medium">Hệ thống Realtime:</span>
            <span className="text-emerald-400 font-semibold">Đang hoạt động</span>
          </div>

          <Link
            href="/patrol"
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-emerald-900/40 transition-all hover:shadow-emerald-900/60"
          >
            <QrCode className="w-4 h-4" />
            <span>Mở Camera Quét QR</span>
          </Link>
        </div>

        {/* Right: Notifications & User */}
        <div className="flex items-center gap-3">
          {/* Notifications / Alerts */}
          <div className="relative">
            <button
              onClick={() => setShowAlertMenu(!showAlertMenu)}
              className="relative p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700/60 transition-colors"
              title="Cảnh báo hệ thống"
            >
              <Bell className="w-5 h-5" />
              {unreadAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg shadow-rose-900/50 animate-pulse">
                  {unreadAlerts.length}
                </span>
              )}
            </button>

            {showAlertMenu && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden z-50 text-slate-200">
                <div className="p-3 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span className="font-semibold text-sm">Cảnh báo hệ thống</span>
                  </div>
                  <span className="text-xs bg-rose-950 text-rose-300 border border-rose-800 px-2 py-0.5 rounded-full">
                    {unreadAlerts.length} chưa xử lý
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800 text-xs">
                  {alerts.length === 0 ? (
                    <div className="p-6 text-center text-slate-500">
                      Không có cảnh báo nào
                    </div>
                  ) : (
                    alerts.slice(0, 5).map((alt) => (
                      <div
                        key={alt.id}
                        className={`p-3.5 hover:bg-slate-800/50 transition-colors ${
                          !alt.acknowledged ? 'bg-slate-800/30 font-medium' : 'opacity-70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <span className="text-rose-400 font-semibold">{alt.title}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(alt.createdAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-slate-300 text-[11px] leading-relaxed mb-2">
                          {alt.message}
                        </p>
                        {!alt.acknowledged && (
                          <button
                            onClick={() => {
                              dataService.acknowledgeAlert(alt.id, currentUser?.fullName || 'Người dùng');
                            }}
                            className="text-[10px] bg-slate-800 hover:bg-emerald-600 hover:text-white text-emerald-400 border border-slate-700 px-2 py-1 rounded-md transition-colors"
                          >
                            Đã tiếp nhận
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
                <div className="p-2.5 bg-slate-800/60 border-t border-slate-800 text-center">
                  <Link
                    href="/alerts"
                    onClick={() => setShowAlertMenu(false)}
                    className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    Xem tất cả cảnh báo &rarr;
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* User Profile & Role Info */}
          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 flex items-center justify-center font-bold text-xs">
                {currentUser?.fullName ? currentUser.fullName.split(' ').pop()?.[0] : 'U'}
              </div>
              <div className="hidden sm:block text-left text-xs">
                <p className="font-semibold text-white leading-tight">
                  {currentUser?.fullName || 'Người dùng'}
                </p>
                <p className="text-[10px] text-emerald-400 leading-tight">
                  {guardProfile?.id ? `${guardProfile.id} • ` : ''}
                  {ROLE_LABELS[role]}
                </p>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-2 z-50 text-xs">
                <div className="p-3 border-b border-slate-800 mb-1">
                  <p className="font-semibold text-white text-sm">{currentUser?.fullName}</p>
                  <p className="text-slate-400">{currentUser?.email}</p>
                  <span
                    className={`inline-block mt-2 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${ROLE_BADGE_COLORS[role]}`}
                  >
                    {ROLE_LABELS[role]}
                  </span>
                  <Link
                    href="/profile"
                    onClick={() => setShowUserMenu(false)}
                    className="mt-2 block text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    → Xem & Sửa thông tin cá nhân
                  </Link>
                </div>

                <div className="pt-2 border-t border-slate-800 mt-1 space-y-1">
                  <button
                    onClick={async () => {
                      await logout();
                      window.location.href = '/login';
                    }}
                    className="w-full text-left px-3 py-2 text-rose-400 hover:text-rose-300 rounded-lg hover:bg-slate-800/60 transition-colors flex items-center gap-2 font-medium"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>
    </header>
  );
}
