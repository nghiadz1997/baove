'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/AuthContext';
import { dataService } from '@/lib/services/dataService';
import { 
  PatrolLog, 
  Incident, 
  Alert, 
  PatrolPoint, 
  GuardProfile, 
  ShiftAssignment,
  Facility,
  Shift,
  GuardStayRecord,
} from '@/types';
import { detectScheduleIssues, getStayStatusLabel } from '@/lib/services/shiftEngine';
import {
  ShieldCheck,
  Users,
  CalendarCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  TrendingUp,
  MapPin,
  QrCode,
  ArrowUpRight,
  Activity,
  Flame,
  Radio,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';

export default function DashboardPage() {
  const { role, currentUser } = useAuth();
  const [logs, setLogs] = useState<PatrolLog[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [points, setPoints] = useState<PatrolPoint[]>([]);
  const [guards, setGuards] = useState<GuardProfile[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [stays, setStays] = useState<GuardStayRecord[]>([]);

  const [todayText, setTodayText] = useState('');
  const [todayIso, setTodayIso] = useState('');
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    const now = new Date();
    setTodayIso(now.toISOString().split('T')[0]);
    setNowMs(now.getTime());
    setTodayText(
      now.toLocaleDateString('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    );

    const unsubLogs = dataService.subscribe<PatrolLog[]>('patrol_logs_v1', setLogs);
    const unsubIncidents = dataService.subscribe<Incident[]>('patrol_incidents_v1', setIncidents);
    const unsubAlerts = dataService.subscribe<Alert[]>('patrol_alerts_v1', setAlerts);
    const unsubPoints = dataService.subscribe<PatrolPoint[]>('patrol_points_v1', setPoints);
    const unsubGuards = dataService.subscribe<GuardProfile[]>('patrol_guards_v2', setGuards);
    const unsubAssign = dataService.subscribe<ShiftAssignment[]>('patrol_assignments_v2', setAssignments);
    const unsubFacs = dataService.subscribe<Facility[]>('patrol_facilities_v2', setFacilities);
    const unsubShifts = dataService.subscribe<Shift[]>('patrol_shifts_v2', setShifts);
    const unsubStays = dataService.subscribe<GuardStayRecord[]>('patrol_stays_v2', setStays);

    return () => {
      unsubLogs();
      unsubIncidents();
      unsubAlerts();
      unsubPoints();
      unsubGuards();
      unsubAssign();
      unsubFacs();
      unsubShifts();
      unsubStays();
    };
  }, []);

  // Tính toán KPI thực tế
  const todayAssignments = assignments.filter((a) => a.date === todayIso);
  const totalActiveGuards = todayAssignments
    .filter((a) => a.status === 'in_progress')
    .reduce((sum, a) => sum + a.guardIds.length, 0) || guards.filter((g) => g.status === 'on_duty').length;
  const shiftIssues = todayIso && nowMs
    ? detectScheduleIssues(assignments, facilities, shifts, todayIso, nowMs)
    : [];
  const todayStays = stays.filter(
    (s) => s.date === todayIso && s.status !== 'none' && s.status !== 'left'
  );
  
  // Tính toán từ dữ liệu thật (không dùng số giả định)
  const expectedScansToday = points.length > 0 ? points.length * Math.max(1, todayAssignments.length) : 0;
  const verifiedLogs = logs.filter((l) => l.verificationStatus === 'verified');
  const rejectedLogs = logs.filter((l) => l.verificationStatus !== 'verified');
  
  const completedScans = verifiedLogs.length;
  const pendingScans = Math.max(0, expectedScansToday - completedScans);
  const openIncidents = incidents.filter((i) => i.status !== 'resolved' && i.status !== 'closed');
  const completionRate = expectedScansToday > 0 ? Math.min(100, Math.round((completedScans / expectedScansToday) * 100)) : 0;

  // Dữ liệu biểu đồ tiến độ theo giờ từ nhật ký thật
  const hourlyData = ['06h', '08h', '10h', '12h', '14h', '16h', '18h', '20h'].map((label) => {
    const startH = parseInt(label, 10);
    const completed = verifiedLogs.filter((l) => {
      const h = new Date(l.serverTimestamp).getHours();
      return h >= startH && h < startH + 2;
    }).length;
    return { hour: label, completed, expected: points.length };
  });

  // Dữ liệu so sánh hiệu suất giữa các ca từ dữ liệu thật
  const shiftComparisonData = shifts
    .filter((s) => s.type !== 'kip_1' && s.type !== 'kip_2')
    .map((s) => {
      const shiftLogs = verifiedLogs.filter((l) => l.shiftName === s.name);
      const rate = expectedScansToday > 0 ? Math.min(100, Math.round((shiftLogs.length / Math.max(1, points.length)) * 100)) : 0;
      return {
        name: s.name,
        rate,
        onTime: shiftLogs.length,
        late: 0,
      };
    });

  const PIE_COLORS = ['#10b981', '#f59e0b', '#ef4444'];
  const statusPieData = [
    { name: 'Đã hoàn thành', value: completedScans },
    { name: 'Đang chờ', value: pendingScans },
    { name: 'Từ chối / Lỗi', value: rejectedLogs.length || 1 },
  ];

  return (
    <div className="space-y-6">
      
      {/* Top Banner & Quick Controls */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              Realtime Giám sát Trực tiếp
            </span>
            <span className="text-slate-400 text-xs font-mono">
              Hôm nay: {todayText || 'Đang tải...'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white mt-1.5">
            Trung tâm Điều hành & Giám sát Tuần tra
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Trường Cao Đẳng Bách Khoa Nam Sài Gòn • 47 Cao Lỗ, Phường 4, Quận 8, TP.HCM
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Link
            href="/patrol"
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-emerald-900/40 transition-all"
          >
            <QrCode className="w-4 h-4" />
            <span>Quét QR Tuần Tra</span>
          </Link>
          <Link
            href="/map"
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs sm:text-sm border border-slate-700 transition-all"
          >
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>Bản đồ Trực quan</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        
        {/* KPI 1: Bảo vệ trực */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Bảo vệ đang trực</span>
            <Users className="w-4 h-4 text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-white">{totalActiveGuards}</span>
            <span className="text-xs text-emerald-400 font-medium">/{guards.length} nhân sự</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Ca sáng đang hoạt động
          </div>
        </div>

        {/* KPI 2: Lượt hoàn thành */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Đã hoàn thành</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-400">{completedScans}</span>
            <span className="text-xs text-slate-400 font-medium">/{expectedScansToday} lượt</span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-400/80">
            Tỷ lệ đạt {completionRate}%
          </div>
        </div>

        {/* KPI 3: Lượt đang chờ */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Lượt đang chờ</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-amber-400">{pendingScans}</span>
            <span className="text-xs text-slate-400 font-medium">lượt còn lại</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Theo khung giờ kế tiếp
          </div>
        </div>

        {/* KPI 4: Sự cố đang xử lý */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Sự cố đang xử lý</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-rose-400">{openIncidents.length}</span>
            <span className="text-xs text-slate-400 font-medium">phiếu mở</span>
          </div>
          <div className="mt-2 text-[11px] text-rose-400/80">
            {incidents.filter((i) => i.severity === 'high' || i.severity === 'critical').length} mức độ cao/khẩn
          </div>
        </div>

        {/* KPI 5: Điểm vi phạm / Từ chối GPS */}
        <div className="col-span-2 lg:col-span-1 bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span>Từ chối GPS / Replay</span>
            <XCircle className="w-4 h-4 text-purple-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-purple-400">{rejectedLogs.length}</span>
            <span className="text-xs text-slate-400 font-medium">lượt bị chặn</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Bảo vệ trung thực 100%
          </div>
        </div>

      </div>

      {/* Tổng quan Ca trực & Điều phối Hôm Nay */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Tình Hình Trực Ca & Lưu Trú Hôm Nay</h2>
            <p className="text-xs text-slate-400">
              Tổng hợp theo từng cơ sở • Cảnh báo thiếu định biên, chưa nhận ca, chờ bàn giao
            </p>
          </div>
          <Link
            href="/shifts"
            className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
          >
            Điều phối ca trực <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {(() => {
          const activeFacs = facilities.filter((f) => f.status === 'active');
          const assignedGuardSet = new Set<string>();
          todayAssignments.forEach((a) => a.guardIds.forEach((id) => assignedGuardSet.add(id)));

          const enoughFacs = activeFacs.filter((f) => {
            const facAssigns = todayAssignments.filter((a) => a.facilityId === f.id);
            if (facAssigns.length === 0) return false;
            return facAssigns.every((a) => a.guardIds.length >= (a.requiredGuards ?? f.requiredGuardsPerShift));
          }).length;
          const understaffedFacs = Math.max(0, activeFacs.length - enoughFacs);
          const unreceivedShifts = todayAssignments.filter((a) => a.status === 'scheduled').length;
          const waitingHandover = todayAssignments.filter(
            (a) => a.status === 'in_progress' || a.handover?.status === 'pending'
          ).length;
          const replacingGuards = todayAssignments.filter(
            (a) => a.scheduleCategory === 'replacement' || a.changeHistory?.some((c) => c.changeType === 'full_shift' || c.changeType === 'partial_evening')
          ).length;

          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-slate-400 text-[11px] block">Nhân sự hôm nay</span>
                <span className="text-lg font-bold text-white">{assignedGuardSet.size}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-slate-400 text-[11px] block">Tổng số cơ sở</span>
                <span className="text-lg font-bold text-white">{activeFacs.length}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-slate-400 text-[11px] block">Cơ sở đủ người</span>
                <span className="text-lg font-bold text-emerald-400">{enoughFacs}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-slate-400 text-[11px] block">Cơ sở thiếu người</span>
                <span className={`text-lg font-bold ${understaffedFacs > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {understaffedFacs}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-slate-400 text-[11px] block">Ca chưa nhận</span>
                <span className="text-lg font-bold text-amber-400">{unreceivedShifts}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-slate-400 text-[11px] block">Chờ bàn giao</span>
                <span className="text-lg font-bold text-blue-400">{waitingHandover}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-slate-400 text-[11px] block">Đang thay ca</span>
                <span className="text-lg font-bold text-purple-400">{replacingGuards}</span>
              </div>
            </div>
          );
        })()}

        {todayStays.length > 0 && (
          <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-800/40 text-xs text-blue-200">
            Lưu trú hôm nay (không trực):{' '}
            <strong>{todayStays.map((s) => `${s.guardName} (${getStayStatusLabel(s.status)})`).join(', ')}</strong>
          </div>
        )}
      </div>

      {/* Main Charts & Activity Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Hourly Progress Chart */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Tiến độ Tuần tra theo Giờ</h2>
              <p className="text-xs text-slate-400">So sánh số lượt quét thực tế và chỉ tiêu dự kiến</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-emerald-500" /> Đã quét
              </span>
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-3 h-3 rounded-xs bg-slate-700" /> Dự kiến
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="hour" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '12px' }}
                  labelStyle={{ color: '#fff' }}
                />
                <Bar dataKey="completed" fill="#10b981" radius={[4, 4, 0, 0]} name="Thực tế" />
                <Bar dataKey="expected" fill="#334155" radius={[4, 4, 0, 0]} name="Dự kiến" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Shift Performance Summary */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-white">So sánh Hiệu suất Ca</h2>
              <span className="text-xs text-emerald-400 font-semibold">Tỷ lệ chung: {completionRate}%</span>
            </div>
            <p className="text-xs text-slate-400 mb-4">Mức độ tuân thủ giờ và lộ trình theo từng ca trực</p>

            <div className="space-y-4">
              {shiftComparisonData.map((shift) => (
                <div key={shift.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{shift.name}</span>
                    <span className="font-semibold text-emerald-400">{shift.rate}%</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${shift.rate}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Đúng giờ: {shift.onTime} lượt</span>
                    <span>Trễ: {shift.late} lượt</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">Báo cáo ca chi tiết</span>
            <Link
              href="/shifts"
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
            >
              Xem quản lý ca <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

      </div>

      {/* Bottom Grid: Live Activity Feed + Incidents Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Live Patrol Log Feed */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-400" />
              <h2 className="text-base font-semibold text-white">Nhật ký Tuần tra Thời gian thực</h2>
            </div>
            <Link
              href="/reports"
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium"
            >
              Xem toàn bộ &rarr;
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-800/60 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Thời gian</th>
                  <th className="py-2.5 px-3">Bảo vệ</th>
                  <th className="py-2.5 px-3">Điểm tuần tra</th>
                  <th className="py-2.5 px-3">Khoảng cách</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 px-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.slice(0, 6).map((log) => {
                  const isVerified = log.verificationStatus === 'verified';
                  return (
                    <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-400">
                        {new Date(log.serverTimestamp).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-3 font-medium text-white">
                        {log.guardName}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {log.guardId}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-slate-200 font-medium">{log.pointName}</span>
                        <span className="block text-[10px] text-slate-400">{log.area}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-300">
                        {log.distanceMeters >= 0 ? `${log.distanceMeters}m` : 'N/A'}
                        <span className="text-[10px] text-slate-500 block">
                          ±{Math.round(log.clientCoordinates?.accuracy || 0)}m
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                            <CheckCircle2 className="w-3 h-3" /> Hợp lệ
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-950 text-rose-400 border border-rose-800/60">
                            <XCircle className="w-3 h-3" /> Bị từ chối
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className="text-[11px] text-slate-400">{log.notes || 'Bình thường'}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Urgent Incidents & Quick Actions */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-400" />
              <h2 className="text-base font-semibold text-white">Sự cố Cần Chú Ý</h2>
            </div>
            <Link
              href="/incidents"
              className="text-xs text-rose-400 hover:text-rose-300 font-medium"
            >
              Quản lý ({openIncidents.length})
            </Link>
          </div>

          <div className="space-y-3">
            {incidents.slice(0, 3).map((inc) => (
              <div
                key={inc.id}
                className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-2 hover:border-slate-600 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-xs text-white line-clamp-1">
                    {inc.title}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md uppercase ${
                      inc.severity === 'critical'
                        ? 'bg-rose-900/60 text-rose-300 border border-rose-700'
                        : inc.severity === 'high'
                        ? 'bg-amber-900/60 text-amber-300 border border-amber-700'
                        : 'bg-blue-900/60 text-blue-300 border border-blue-700'
                    }`}
                  >
                    {inc.severity}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 line-clamp-2">
                  {inc.description}
                </p>
                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-700/40">
                  <span>{inc.pointName}</span>
                  <span>Bởi {inc.guardName}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Patrol Checkpoint Status Mini List */}
          <div className="pt-2">
            <p className="text-xs font-semibold text-slate-300 mb-2">Trạng thái các Điểm Tuần tra:</p>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-800/40 flex items-center justify-between">
                <span className="text-emerald-300">Điểm Đã Hoàn Thành</span>
                <span className="font-bold text-emerald-400">{completedScans}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/40 flex items-center justify-between">
                <span className="text-amber-300">Điểm Chưa Quét</span>
                <span className="font-bold text-amber-400">{pendingScans}</span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
