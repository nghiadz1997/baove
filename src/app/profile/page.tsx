'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/AuthContext';
import { User, Shield, CheckCircle2, Save, User as UserIcon, Phone, Mail, Award, Clock } from 'lucide-react';

export default function ProfilePage() {
  const { currentUser, guardProfile, activeAssignment, role, updateCurrentUserProfile } = useAuth();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.fullName);
      setPhone(currentUser.phone);
    }
  }, [currentUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await updateCurrentUserProfile({ fullName, phone });
    if (res.success) {
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } else {
      setError(res.error || 'Cập nhật thất bại.');
    }
    setLoading(false);
  };

  if (!currentUser) {
    return (
      <div className="p-8 text-center text-slate-400">
        Vui lòng đăng nhập để xem và chỉnh sửa thông tin cá nhân.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-emerald-400" />
            Hồ Sơ & Chỉnh Sửa Thông Tin Cá Nhân
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Trường Cao Đẳng Bách Khoa Nam Sài Gòn • Quản lý danh tính số bảo vệ
          </p>
        </div>

        {savedSuccess && (
          <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950 px-3 py-1 rounded-xl border border-emerald-800 font-semibold animate-pulse">
            <CheckCircle2 className="w-4 h-4" /> Đã cập nhật!
          </span>
        )}
      </div>

      {/* User Badge Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-emerald-950">
          {currentUser.fullName.split(' ').pop()?.[0] || 'U'}
        </div>

        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white">{currentUser.fullName}</h2>
            {guardProfile && (
              <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                {guardProfile.id}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">{currentUser.email}</p>
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="text-[11px] font-semibold text-emerald-400 bg-slate-800 px-2.5 py-0.5 rounded-md border border-slate-700 uppercase">
              Vai trò: {role}
            </span>
            {guardProfile && (
              <span className="text-[11px] text-slate-400">
                {guardProfile.unit} • {guardProfile.position}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Edit Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
          Cập Nhật Thông Tin Liên Hệ
        </h3>

        {error && (
          <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Địa chỉ Email (Định danh Firebase):</label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="email"
                value={currentUser.email}
                disabled
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-slate-400 cursor-not-allowed"
              />
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block">Email liên kết với tài khoản Firebase Authentication không thể tự ý sửa.</span>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Họ và tên hiển thị:</label>
            <div className="relative">
              <UserIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-white focus:outline-hidden focus:border-emerald-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Số điện thoại liên lạc:</label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-white focus:outline-hidden focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Readonly Operational info */}
          {activeAssignment && (
            <div className="p-3.5 bg-slate-800/60 rounded-2xl border border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-400 font-semibold text-[11px]">
                <Clock className="w-4 h-4" />
                <span>Ca trực được phân công hiện tại:</span>
              </div>
              <p className="text-white font-bold">{activeAssignment.shiftName}</p>
              <p className="text-slate-400 text-[10px]">
                Ngày trực: {activeAssignment.date} • Giám sát: {activeAssignment.supervisorName}
              </p>
            </div>
          )}

          <div className="pt-3 border-t border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-950 transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{loading ? 'Đang lưu...' : 'Lưu Thay Đổi'}</span>
            </button>
          </div>
        </form>
      </div>

    </div>
  );
}
