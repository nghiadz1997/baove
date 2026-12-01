'use client';

import React, { useState, useEffect } from 'react';
import { dataService } from '@/lib/services/dataService';
import { SystemSettings } from '@/types';
import { Settings, Save, RotateCcw, Shield, CheckCircle2, Building, Compass } from 'lucide-react';

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSettings>(dataService.getSettings());
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setSettings(dataService.getSettings());
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    dataService.updateSettings(settings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleResetData = () => {
    if (confirm('Bạn có chắc chắn muốn khôi phục toàn bộ dữ liệu mẫu (nhân sự, ca trực, điểm tuần tra)?')) {
      dataService.resetToDefault();
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-400" />
            Cấu Hình Hệ Thống & Tham Số Tuần Tra
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Thiết lập ngưỡng GPS, khoảng cách chống gian lận và thông số cơ sở
          </p>
        </div>

        {savedSuccess && (
          <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/80 border border-emerald-800 px-3 py-1.5 rounded-xl font-semibold animate-pulse">
            <CheckCircle2 className="w-4 h-4" /> Đã lưu cấu hình!
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        
        {/* Section 1: Campus Info */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-2">
            <Building className="w-4 h-4 text-emerald-400" />
            Thông Tin Khuôn Viên & Tòa Nhà
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Tên Cơ Sở / Khuôn Viên:
              </label>
              <input
                type="text"
                value={settings.campusName}
                onChange={(e) => setSettings({ ...settings, campusName: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Địa Chỉ Thực Tế:
              </label>
              <input
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              />
            </div>
          </div>
        </div>

        {/* Section 2: GPS & Security thresholds */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-2">
            <Compass className="w-4 h-4 text-emerald-400" />
            Ngưỡng Xác Thực GPS & Chống Giả Mạo
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Bán Kính Mặc Định Cho Phép (mét):
              </label>
              <input
                type="number"
                value={settings.defaultAllowedRadiusMeters}
                onChange={(e) => setSettings({ ...settings, defaultAllowedRadiusMeters: parseInt(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                min="10"
                max="200"
                required
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Bảo vệ phải đứng trong khoảng cách này so với tọa độ điểm tuần tra.
              </span>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Ngưỡng Sai Số GPS Tối Đa (mét):
              </label>
              <input
                type="number"
                value={settings.defaultMaxAccuracyMeters}
                onChange={(e) => setSettings({ ...settings, defaultMaxAccuracyMeters: parseInt(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                min="10"
                max="100"
                required
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Từ chối xác minh nếu thiết bị bảo vệ có sai số lớn hơn ngưỡng này.
              </span>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Thời Gian Chống Quét Trùng / Anti-Replay (Phút):
              </label>
              <input
                type="number"
                value={settings.antiReplayCooldownMinutes}
                onChange={(e) => setSettings({ ...settings, antiReplayCooldownMinutes: parseInt(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                min="1"
                max="60"
                required
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Khoảng thời gian giãn cách tối thiểu giữa 2 lần quét cùng 1 điểm.
              </span>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Dung Sai Khung Giờ Tuần Tra (Phút):
              </label>
              <input
                type="number"
                value={settings.defaultScheduleToleranceMinutes}
                onChange={(e) => setSettings({ ...settings, defaultScheduleToleranceMinutes: parseInt(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                min="5"
                max="60"
                required
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Cho phép bảo vệ đến sớm hoặc trễ tối đa số phút này.
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Save button */}
        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/40 transition-all"
          >
            <Save className="w-4 h-4" />
            <span>Lưu Toàn Bộ Cài Đặt</span>
          </button>
        </div>

      </form>

    </div>
  );
}
