'use client';

import React, { useState, useEffect } from 'react';
import { dataService } from '@/lib/services/dataService';
import { useAuth } from '@/lib/auth/AuthContext';
import { Alert, AlertSeverity, AlertType } from '@/types';
import {
  BellRing,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Flame,
  Radio,
  Filter,
  Check,
} from 'lucide-react';

export default function AlertsPage() {
  const { currentUser } = useAuth();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    return dataService.subscribe<Alert[]>('patrol_alerts_v1', setAlerts);
  }, []);

  const handleAcknowledge = (alertId: string) => {
    dataService.acknowledgeAlert(alertId, currentUser?.fullName || 'Giám sát viên');
  };

  const filteredAlerts = alerts.filter((a) => {
    if (filterSeverity !== 'all' && a.severity !== filterSeverity) return false;
    if (filterType !== 'all' && a.type !== filterType) return false;
    return true;
  });

  const unreadCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <BellRing className="w-5 h-5 text-amber-400" />
              Trung Tâm Cảnh Báo An Ninh Realtime
            </h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-950 text-rose-300 border border-rose-800 animate-pulse">
                {unreadCount} chưa xử lý
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Tự động giám sát điểm tuần tra quá hạn, vi phạm bán kính GPS và sự cố khẩn cấp
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl focus:outline-hidden"
          >
            <option value="all">Tất cả mức độ</option>
            <option value="critical">Khẩn cấp (Critical)</option>
            <option value="warning">Cảnh báo (Warning)</option>
            <option value="info">Thông tin (Info)</option>
          </select>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl focus:outline-hidden"
          >
            <option value="all">Tất cả loại cảnh báo</option>
            <option value="point_overdue">Điểm tuần tra quá hạn</option>
            <option value="emergency_incident">Sự cố an ninh khẩn cấp</option>
            <option value="invalid_location">Vị trí GPS ngoài vùng</option>
            <option value="unclaimed_shift">Ca trực chưa nhận</option>
          </select>
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <div className="p-12 text-center bg-slate-900 border border-slate-800 rounded-3xl text-slate-500">
            <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-500" />
            <p className="text-sm font-semibold text-slate-300">Hệ thống an toàn!</p>
            <p className="text-xs text-slate-400 mt-0.5">Không có cảnh báo nào chưa xử lý.</p>
          </div>
        ) : (
          filteredAlerts.map((alt) => {
            const isUnread = !alt.acknowledged;

            return (
              <div
                key={alt.id}
                className={`p-4 sm:p-5 rounded-3xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                  isUnread
                    ? alt.severity === 'critical'
                      ? 'bg-rose-950/30 border-rose-800/80 shadow-lg shadow-rose-950/40'
                      : 'bg-amber-950/20 border-amber-800/60 shadow-md'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 opacity-75'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      alt.severity === 'critical'
                        ? 'bg-rose-600 text-white'
                        : alt.severity === 'warning'
                        ? 'bg-amber-600 text-white'
                        : 'bg-blue-600 text-white'
                    }`}
                  >
                    {alt.severity === 'critical' ? (
                      <Flame className="w-5 h-5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-white text-sm sm:text-base">
                        {alt.title}
                      </h3>
                      <span className="font-mono text-[10px] bg-slate-950 px-2 py-0.5 rounded-md text-slate-400 border border-slate-800">
                        {alt.id}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {alt.message}
                    </p>

                    <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400 font-mono">
                      <span>{new Date(alt.createdAt).toLocaleString('vi-VN')}</span>
                      {alt.referenceId && (
                        <span>Mã liên kết: <strong>{alt.referenceId}</strong></span>
                      )}
                      {alt.acknowledgedBy && (
                        <span className="text-emerald-400">
                          ✓ Đã tiếp nhận bởi: {alt.acknowledgedBy}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="shrink-0 w-full sm:w-auto">
                  {isUnread ? (
                    <button
                      onClick={() => handleAcknowledge(alt.id)}
                      className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-md"
                    >
                      <Check className="w-4 h-4" />
                      <span>Xác nhận đã tiếp nhận</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-3 py-1.5 rounded-xl">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Đã xử lý
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
