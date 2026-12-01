'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  LogIn,
  AlertCircle,
  Eye,
  EyeOff,
  BookmarkCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';

interface SavedCredential {
  email: string;
  encodedPass: string;
  savedAt: string;
}

const SAVED_CRED_KEY = 'nsg_saved_credentials_v1';

export default function LoginPage() {
  const { loginWithFirebase } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [savedAccounts, setSavedAccounts] = useState<SavedCredential[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_CRED_KEY);
      if (raw) {
        const list = JSON.parse(raw) as SavedCredential[];
        setSavedAccounts(list);
        if (list.length > 0) {
          setEmail(list[0].email);
          setPassword(decodeURIComponent(escape(atob(list[0].encodedPass))));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const persistSavedCredential = (userEmail: string, userPass: string) => {
    try {
      const encoded = btoa(unescape(encodeURIComponent(userPass)));
      const next: SavedCredential[] = [
        { email: userEmail, encodedPass: encoded, savedAt: new Date().toISOString() },
        ...savedAccounts.filter((item) => item.email.toLowerCase() !== userEmail.toLowerCase()),
      ].slice(0, 5);
      localStorage.setItem(SAVED_CRED_KEY, JSON.stringify(next));
      setSavedAccounts(next);
    } catch {
      // ignore
    }
  };

  const removeSavedAccount = (targetEmail: string) => {
    const next = savedAccounts.filter((item) => item.email !== targetEmail);
    localStorage.setItem(SAVED_CRED_KEY, JSON.stringify(next));
    setSavedAccounts(next);
    if (email === targetEmail) {
      setEmail('');
      setPassword('');
    }
  };

  const handleSelectSaved = (acc: SavedCredential) => {
    setEmail(acc.email);
    try {
      setPassword(decodeURIComponent(escape(atob(acc.encodedPass))));
    } catch {
      setPassword('');
    }
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await loginWithFirebase(email.trim(), password);
    if (res.success) {
      if (rememberMe) {
        persistSavedCredential(email.trim(), password);
      }
      router.replace('/');
    } else {
      setError(res.error || 'Đăng nhập không thành công. Hãy chắc chắn tài khoản đã được cấp.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center mx-auto shadow-2xl shadow-emerald-950 border border-emerald-400/40">
            <ShieldCheck className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase">
            Trường Cao Đẳng Bách Khoa Nam Sài Gòn
          </h1>
          <p className="text-xs text-emerald-400 font-medium">
            Hệ Thống Quản Lý & Giám Sát Tuần Tra Bảo Vệ QR Code & GPS
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <LogIn className="w-4 h-4 text-emerald-400" />
              <span>Đăng Nhập Tài Khoản Được Cấp</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Vui lòng đăng nhập bằng tài khoản nhân viên hoặc quản lý đã được cấp
            </p>
          </div>

          {/* Saved Accounts Quick Select */}
          {savedAccounts.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
                <BookmarkCheck className="w-3.5 h-3.5" />
                Tài khoản đã lưu mật khẩu trên máy:
              </span>
              <div className="space-y-1.5">
                {savedAccounts.map((acc) => (
                  <div
                    key={acc.email}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs transition-colors ${
                      email === acc.email
                        ? 'bg-emerald-950/40 border-emerald-600/60 text-white'
                        : 'bg-slate-800/60 border-slate-700 text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSaved(acc)}
                      className="flex items-center gap-2 text-left flex-1 min-w-0"
                    >
                      <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="font-mono truncate">{acc.email}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedAccount(acc.email)}
                      className="p-1 text-slate-400 hover:text-rose-400"
                      title="Xóa tài khoản đã lưu"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Email đăng nhập:</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nhapemail@nsg.edu.vn"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-3 text-white focus:outline-hidden focus:border-emerald-500 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Mật khẩu:</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-10 py-3 text-white focus:outline-hidden focus:border-emerald-500 text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded-sm bg-slate-800 border-slate-600 text-emerald-500"
              />
              <span className="text-slate-300 font-medium">
                Lưu tài khoản & mật khẩu để sử dụng lần sau
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-950 transition-all disabled:opacity-50"
            >
              <span>{loading ? 'Đang xác thực...' : 'Đăng Nhập Hệ Thống'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-[11px] text-slate-500">
          Cơ sở: 47 Cao Lỗ, Phường 4, Quận 8, TP. Hồ Chí Minh
        </p>
      </div>
    </div>
  );
}
