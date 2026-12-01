'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/auth/AuthContext';
import { dataService } from '@/lib/services/dataService';
import {
  PatrolPoint,
  PatrolRoute,
  PatrolLog,
  VerificationStatus,
  IncidentSeverity,
  ShiftAssignment,
  Shift,
  GuardStayRecord,
} from '@/types';
import { calculateHaversineDistanceMeters } from '@/lib/geo/haversine';
import {
  addDays,
  getAssignmentWindow,
  getStayStatusLabel,
  isAssignmentCoveringTimestamp,
} from '@/lib/services/shiftEngine';
import { QrScannerModal } from '@/components/patrol/QrScannerModal';
import { VerificationChecklistModal } from '@/components/patrol/VerificationChecklistModal';
import {
  QrCode,
  Clock,
  Compass,
  CheckCircle2,
  LocateFixed,
  ChevronRight,
  Info,
  CalendarDays,
  ArrowRightLeft,
  AlertTriangle,
  Building2,
  UserCheck,
  BedDouble,
} from 'lucide-react';

export default function PatrolPage() {
  const { currentUser, guardProfile, activeAssignment } = useAuth();
  const [points, setPoints] = useState<PatrolPoint[]>([]);
  const [routes, setRoutes] = useState<PatrolRoute[]>([]);
  const [logs, setLogs] = useState<PatrolLog[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [stays, setStays] = useState<GuardStayRecord[]>([]);

  const [guardTab, setGuardTab] = useState<'duty' | 'schedule'>('duty');
  const [todayIso, setTodayIso] = useState('');
  const [nowMs, setNowMs] = useState(0);

  // GPS State
  const [userCoords, setUserCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
  }>({
    latitude: 10.74108,
    longitude: 106.67875,
    accuracy: 8.5,
  });
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  // Scanner & Modal State
  const [scannerOpen, setScannerOpen] = useState(false);
  const [checkInScannerOpen, setCheckInScannerOpen] = useState(false);
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [targetPoint, setTargetPoint] = useState<PatrolPoint | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('verified');
  const [rejectionMessage, setRejectionMessage] = useState<string>('');
  const [calculatedDistance, setCalculatedDistance] = useState<number>(0);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Quick handover & incident state
  const [handoverConfirmOpen, setHandoverConfirmOpen] = useState(false);
  const [handoverNote, setHandoverNote] = useState('Đã kiểm tra đầy đủ chìa khóa, bộ đàm và khu vực trực.');
  const [quickIncidentOpen, setQuickIncidentOpen] = useState(false);
  const [quickIncidentTitle, setQuickIncidentTitle] = useState('');
  const [quickIncidentDesc, setQuickIncidentDesc] = useState('');

  useEffect(() => {
    setTodayIso(new Date().toISOString().split('T')[0]);
    setNowMs(Date.now());
    const unsubPoints = dataService.subscribe<PatrolPoint[]>('patrol_points_v3', setPoints);
    const unsubRoutes = dataService.subscribe<PatrolRoute[]>('patrol_routes_v3', setRoutes);
    const unsubLogs = dataService.subscribe<PatrolLog[]>('patrol_logs_v3', setLogs);
    const unsubAssign = dataService.subscribe<ShiftAssignment[]>('patrol_assignments_v3', setAssignments);
    const unsubShifts = dataService.subscribe<Shift[]>('patrol_shifts_v3', setShifts);
    const unsubStays = dataService.subscribe<GuardStayRecord[]>('patrol_stays_v3', setStays);

    void dataService.syncPointsFromFirestore();
    requestLocation();

    return () => {
      unsubPoints();
      unsubRoutes();
      unsubLogs();
      unsubAssign();
      unsubShifts();
      unsubStays();
    };
  }, []);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const requestLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsError('Thiết bị không hỗ trợ định vị vị trí.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setGpsError(null);
        setIsLocating(false);
      },
      () => {
        setGpsError('Chưa lấy được GPS ngoài trời. Đang dùng vị trí cơ sở.');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const myGuardId = guardProfile?.id || currentUser?.id || '';

  // Tìm ca trực thực tế của bảo vệ (hỗ trợ ca 24H qua ngày, không reset lúc 00:00)
  const myCurrentShift = useMemo(() => {
    const matchByGuard = (a: ShiftAssignment) =>
      a.guardIds.includes(myGuardId) ||
      (currentUser?.fullName && a.guardNames.includes(currentUser.fullName));

    const inProgress = assignments.find((a) => matchByGuard(a) && a.status === 'in_progress');
    if (inProgress) return inProgress;

    const covering = nowMs
      ? assignments.find(
          (a) => matchByGuard(a) && isAssignmentCoveringTimestamp(a, nowMs, shifts)
        )
      : undefined;
    if (covering) return covering;

    const todayMatch = assignments.find(
      (a) => matchByGuard(a) && a.date === todayIso && a.status !== 'handed_over'
    );
    return todayMatch || activeAssignment || null;
  }, [assignments, myGuardId, currentUser, shifts, todayIso, nowMs, activeAssignment]);

  // Lịch sắp tới của bảo vệ (Hôm nay, Ngày mai, Các ngày tới)
  const myUpcomingShifts = useMemo(() => {
    if (!todayIso) return [];
    const matchByGuard = (a: ShiftAssignment) =>
      a.guardIds.includes(myGuardId) ||
      (currentUser?.fullName && a.guardNames.includes(currentUser.fullName));

    return assignments
      .filter((a) => matchByGuard(a) && a.date >= todayIso)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [assignments, myGuardId, currentUser, todayIso]);

  const myNextShift = useMemo(() => {
    return myUpcomingShifts.find((a) => a.id !== myCurrentShift?.id) || null;
  }, [myUpcomingShifts, myCurrentShift]);

  const myStays = useMemo(() => {
    return stays.filter(
      (s) =>
        (s.guardId === myGuardId || (currentUser?.fullName && s.guardName === currentUser.fullName)) &&
        s.date >= todayIso &&
        s.status !== 'none' &&
        s.status !== 'left'
    );
  }, [stays, myGuardId, currentUser, todayIso]);

  // Nhận ca (1 chạm hoặc qua QR)
  const handleConfirmCheckIn = (method: 'qr' | 'manual') => {
    if (!myCurrentShift) return;
    const updated: ShiftAssignment = {
      ...myCurrentShift,
      status: 'in_progress',
      checkInTime: new Date().toISOString(),
      checkInMethod: method,
    };
    dataService.saveAssignment(updated);
    setCheckInScannerOpen(false);
    showToast(`Đã nhận ca tại ${updated.facilityName || updated.shiftName}!`);
  };

  // Bàn giao ca đơn giản cho bảo vệ
  const handleGuardHandover = () => {
    if (!myCurrentShift) return;
    const updated: ShiftAssignment = {
      ...myCurrentShift,
      status: 'handed_over',
      checkOutTime: new Date().toISOString(),
      handoverNotes: handoverNote,
      handover: {
        fromGuardId: myGuardId,
        fromGuardName: guardProfile?.fullName || currentUser?.fullName || 'Bảo vệ',
        toGuardId: myCurrentShift.nextGuardIds?.[0] || myCurrentShift.handover?.toGuardId,
        toGuardName: myCurrentShift.nextGuardNames?.[0] || myCurrentShift.handover?.toGuardName || 'Ca tiếp theo',
        expectedTime: myCurrentShift.handover?.expectedTime || `${myCurrentShift.endDate || myCurrentShift.date} ${myCurrentShift.endTime || '06:00'}`,
        actualTime: new Date().toISOString(),
        status: 'completed',
        notes: handoverNote,
      },
    };
    dataService.saveAssignment(updated);
    setHandoverConfirmOpen(false);
    showToast('Đã hoàn tất bàn giao ca trực!');
  };

  // Xử lý quét mã QR tuần tra (đồng bộ Firestore nếu cache chưa có điểm)
  const handleScanSuccess = async (qrText: string) => {
    setScannerOpen(false);
    const cleanQr = (qrText || '').trim();

    let result = dataService.verifyPatrolScan({
      qrRawData: cleanQr,
      userCoordinates: userCoords,
      guardId: guardProfile?.id || 'BV-001',
      guardName: guardProfile?.fullName || currentUser?.fullName || 'Bảo vệ',
      shiftAssignmentId: myCurrentShift?.id,
    });

    if (!result.success && result.status === 'rejected_invalid_qr') {
      await dataService.syncPointsFromFirestore();
      result = dataService.verifyPatrolScan({
        qrRawData: cleanQr,
        userCoordinates: userCoords,
        guardId: guardProfile?.id || 'BV-001',
        guardName: guardProfile?.fullName || currentUser?.fullName || 'Bảo vệ',
        shiftAssignmentId: myCurrentShift?.id,
      });
    }

    setVerificationStatus(result.status);
    setCalculatedDistance(result.distanceMeters);
    setRejectionMessage(
      result.point
        ? result.message
        : `${result.message} (Mã đã quét: "${cleanQr}"). Hãy kiểm tra lại xem điểm đã được lưu lên Firestore chưa.`
    );
    setTargetPoint(result.point || null);
    setVerificationModalOpen(true);
  };

  const handleConfirmSubmit = (data: {
    checklistResults: { itemLabel: string; isOk: boolean; note?: string }[];
    overallStatus: 'normal' | 'abnormal';
    notes: string;
    photoUrls: string[];
    createIncident: boolean;
    incidentDetails?: {
      title: string;
      description: string;
      severity: IncidentSeverity;
    };
  }) => {
    if (!targetPoint) return;

    let createdIncidentId: string | undefined;

    if (data.createIncident && data.incidentDetails) {
      const inc = dataService.createIncident({
        title: data.incidentDetails.title,
        description: data.incidentDetails.description,
        pointId: targetPoint.id,
        guardId: guardProfile?.id || 'BV-001',
        guardName: guardProfile?.fullName || currentUser?.fullName || 'Bảo vệ',
        severity: data.incidentDetails.severity,
        photoUrls: data.photoUrls,
      });
      createdIncidentId = inc.id;
    }

    const log: PatrolLog = {
      id: `LOG-${Date.now().toString().slice(-6)}`,
      eventId: `EVT-${Date.now().toString(36).toUpperCase()}`,
      pointId: targetPoint.id,
      pointName: targetPoint.name,
      area: targetPoint.area,
      guardId: guardProfile?.id || 'BV-001',
      guardName: guardProfile?.fullName || currentUser?.fullName || 'Bảo vệ',
      shiftAssignmentId: myCurrentShift?.id,
      shiftName: myCurrentShift?.shiftName || 'Ca trực',
      serverTimestamp: new Date().toISOString(),
      clientTimestamp: new Date().toISOString(),
      clientCoordinates: userCoords,
      targetCoordinates: {
        latitude: targetPoint.latitude,
        longitude: targetPoint.longitude,
      },
      distanceMeters: calculatedDistance,
      verificationStatus: 'verified',
      checklistResults: data.checklistResults,
      overallStatus: data.overallStatus,
      notes: data.notes,
      photoUrls: data.photoUrls,
      hasIncidentCreated: Boolean(createdIncidentId),
      incidentId: createdIncidentId,
    };

    dataService.recordLog(log);
    setVerificationModalOpen(false);
    showToast(`Đã ghi nhận tuần tra tại ${targetPoint.name}!`);
  };

  const handleQuickIncidentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickIncidentTitle) return;
    const defaultPoint = points[0];
    dataService.createIncident({
      title: quickIncidentTitle,
      description: quickIncidentDesc || 'Bảo vệ báo cáo sự cố trực tiếp trong ca trực.',
      pointId: defaultPoint?.id || 'NSG-GATE-01',
      guardId: myGuardId || 'BV-001',
      guardName: guardProfile?.fullName || currentUser?.fullName || 'Bảo vệ',
      severity: 'medium',
    });
    setQuickIncidentTitle('');
    setQuickIncidentDesc('');
    setQuickIncidentOpen(false);
    showToast('Đã gửi báo cáo sự cố lên Ban chỉ huy!');
  };

  const activeRoute = routes[0] || null;
  const shiftWin = myCurrentShift ? getAssignmentWindow(myCurrentShift, shifts) : null;
  const isWaitingCheckIn = myCurrentShift?.status === 'scheduled';
  const isOnDuty = myCurrentShift?.status === 'in_progress';
  const showHandoverBox =
    isOnDuty || Boolean(myCurrentShift?.handover && myCurrentShift.handover.status !== 'completed');

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {successToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3.5 bg-emerald-600 text-white text-sm font-bold rounded-2xl shadow-2xl flex items-center gap-2 border border-emerald-400">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* TABS ĐƠN GIẢN DÀNH CHO BẢO VỆ */}
      <div className="grid grid-cols-2 gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
        <button
          onClick={() => setGuardTab('duty')}
          className={`py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            guardTab === 'duty'
              ? 'bg-emerald-600 text-white shadow-lg'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <QrCode className="w-5 h-5" />
          <span>Ca Trực & Tuần Tra</span>
        </button>
        <button
          onClick={() => setGuardTab('schedule')}
          className={`py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            guardTab === 'schedule'
              ? 'bg-emerald-600 text-white shadow-lg'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <CalendarDays className="w-5 h-5" />
          <span>Lịch Của Tôi</span>
        </button>
      </div>

      {guardTab === 'duty' && (
        <>
          {/* 1. CA TRỰC CỦA TÔI (Rõ ràng, chữ to, tự hiển thị) */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-400">Xin chào nhân viên:</p>
                <h2 className="text-xl font-black text-white">
                  {guardProfile?.fullName || currentUser?.fullName || 'Nhân viên bảo vệ'}
                </h2>
                <p className="text-xs text-emerald-400 font-semibold mt-0.5">
                  Mã thẻ: {guardProfile?.id || 'Đang đồng bộ'}
                </p>
              </div>

              <span
                className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                  isOnDuty
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                    : isWaitingCheckIn
                    ? 'bg-amber-950 text-amber-300 border-amber-700'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                {isOnDuty ? '● Đang trực ca' : isWaitingCheckIn ? 'Chờ nhận ca' : 'Chưa vào ca'}
              </span>
            </div>

            {myCurrentShift && shiftWin ? (
              <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-2.5">
                <div className="flex items-center gap-2 text-white font-bold text-base">
                  <Building2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>{myCurrentShift.facilityName || 'Cơ sở được phân công'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-xs text-slate-400 block">Ca trực hôm nay:</span>
                    <strong className="text-emerald-300">{myCurrentShift.shiftName}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Giờ trực:</span>
                    <strong className="text-white font-mono">
                      {shiftWin.startTime} → {shiftWin.endTime}
                      {shiftWin.isOvernight ? ' (Hôm sau)' : ''}
                    </strong>
                  </div>
                </div>

                {myCurrentShift.isModifiedFromBase && (
                  <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-700/60 text-xs text-amber-200 flex items-center gap-2">
                    <Info className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Lịch trực hôm nay đã được quản lý điều chỉnh.</span>
                  </div>
                )}

                {myNextShift && (
                  <p className="text-xs text-slate-400 pt-1 border-t border-slate-700/60">
                    Ca tiếp theo: <strong className="text-slate-200">{myNextShift.date}</strong> •{' '}
                    {myNextShift.facilityName || myNextShift.shiftName}
                  </p>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700 text-sm text-slate-300">
                Hôm nay bạn chưa có lịch trực nào được phân công. Bạn vẫn có thể quét QR tuần tra khi cần.
              </div>
            )}

            {/* 2. NÚT NHẬN CA LỚN */}
            {isWaitingCheckIn && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  onClick={() => setCheckInScannerOpen(true)}
                  className="py-4 px-4 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-black text-base shadow-lg flex items-center justify-center gap-2"
                >
                  <QrCode className="w-6 h-6" />
                  <span>QUÉT QR NHẬN CA</span>
                </button>
                <button
                  onClick={() => handleConfirmCheckIn('manual')}
                  className="py-4 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-sm border border-emerald-700/50 flex items-center justify-center gap-2"
                >
                  <UserCheck className="w-5 h-5" />
                  <span>Xác Nhận Nhận Ca Nhanh</span>
                </button>
              </div>
            )}

            {/* Trạng thái GPS gọn */}
            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800">
              <div className="flex items-center gap-1.5 text-slate-300">
                <LocateFixed className="w-4 h-4 text-emerald-400" />
                <span>Vị trí GPS:</span>
                <span className="text-emerald-400 font-mono">±{Math.round(userCoords.accuracy)}m</span>
              </div>
              <button
                onClick={requestLocation}
                disabled={isLocating}
                className="text-emerald-400 font-semibold"
              >
                {isLocating ? 'Đang định vị...' : 'Cập nhật vị trí'}
              </button>
            </div>
            {gpsError && <p className="text-xs text-amber-400">{gpsError}</p>}
          </div>

          {/* 3. NÚT LỚN QUÉT MÃ QR TUẦN TRA */}
          <button
            onClick={() => setScannerOpen(true)}
            className="w-full rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 p-6 shadow-2xl border-2 border-emerald-400/50 text-white active:scale-[0.99] transition-transform"
          >
            <div className="flex flex-col items-center justify-center gap-2.5">
              <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center">
                <QrCode className="w-10 h-10" />
              </div>
              <span className="text-xl sm:text-2xl font-black tracking-tight">
                QUÉT MÃ QR TUẦN TRA
              </span>
              <span className="text-xs sm:text-sm text-emerald-100">
                Bấm vào đây để mở camera và quét điểm kiểm tra
              </span>
            </div>
          </button>

          {/* 4. KHỐI BÀN GIAO CA (Chỉ hiện khi đang trực hoặc có lịch bàn giao) */}
          {showHandoverBox && myCurrentShift && (
            <div className="bg-blue-950/30 border border-blue-800/60 rounded-3xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-blue-300 font-bold text-base">
                <ArrowRightLeft className="w-5 h-5" />
                <span>Bàn Giao Ca Trực</span>
              </div>
              <div className="text-sm text-slate-200 space-y-1">
                <p>
                  Cơ sở: <strong>{myCurrentShift.facilityName || 'Cơ sở đang trực'}</strong>
                </p>
                <p>
                  Giao cho:{' '}
                  <strong className="text-blue-300">
                    {myCurrentShift.handover?.toGuardName ||
                      myCurrentShift.nextGuardNames?.join(', ') ||
                      'Người trực ca tiếp theo'}
                  </strong>
                </p>
                <p>
                  Thời gian dự kiến:{' '}
                  <strong className="font-mono">
                    {myCurrentShift.handover?.expectedTime || `${shiftWin?.endTime} (${shiftWin?.endDate})`}
                  </strong>
                </p>
              </div>
              <button
                onClick={() => setHandoverConfirmOpen(true)}
                className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg"
              >
                XÁC NHẬN BÀN GIAO CA
              </button>
            </div>
          )}

          {/* 5. BÁO SỰ CỐ NHANH */}
          <button
            onClick={() => setQuickIncidentOpen(true)}
            className="w-full py-4 px-5 rounded-2xl bg-rose-950/40 hover:bg-rose-950/60 border border-rose-800/60 text-rose-300 font-bold text-sm flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-5 h-5" />
            <span>BÁO SỰ CỐ KHẨN CẤP</span>
          </button>

          {/* DANH SÁCH ĐIỂM TUẦN TRA */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-emerald-400" />
              Các điểm cần quét ({activeRoute?.name || 'Toàn trường'})
            </h3>

            <div className="space-y-3">
              {points.map((point, index) => {
                const distance = calculateHaversineDistanceMeters(
                  userCoords.latitude,
                  userCoords.longitude,
                  point.latitude,
                  point.longitude
                );
                const isCompleted = logs.some(
                  (l) => l.pointId === point.id && l.verificationStatus === 'verified'
                );
                const isNearby = distance <= point.allowedRadiusMeters;

                return (
                  <div
                    key={point.id}
                    className={`p-4 rounded-2xl border ${
                      isCompleted
                        ? 'bg-slate-800/30 border-emerald-900/40 text-slate-300'
                        : 'bg-slate-800/70 border-slate-700 text-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                            isCompleted ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200'
                          }`}
                        >
                          {isCompleted ? '✓' : index + 1}
                        </div>
                        <div>
                          <span className="font-bold text-sm block">{point.name}</span>
                          <span className="text-xs text-slate-400">{point.area}</span>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                          isCompleted
                            ? 'bg-emerald-950 text-emerald-400'
                            : 'bg-amber-950 text-amber-400'
                        }`}
                      >
                        {isCompleted ? 'Đã quét' : 'Chưa quét'}
                      </span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-700/50 flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Khoảng cách:{' '}
                        <strong className={isNearby ? 'text-emerald-400' : 'text-slate-200'}>
                          {distance}m
                        </strong>
                      </span>
                      <button
                        onClick={() => handleScanSuccess(point.qrSecretToken)}
                        className="flex items-center gap-1 text-xs text-emerald-400 font-bold px-3 py-2 rounded-xl bg-slate-900 border border-slate-700"
                      >
                        <span>Quét điểm này</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: LỊCH CỦA TÔI (Hôm nay, Ngày mai, Sắp tới - Chỉ đọc) */}
      {guardTab === 'schedule' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-emerald-400" />
              Lịch Trực Sắp Tới Của Bạn
            </h3>
            <p className="text-xs text-slate-400">
              Hiển thị lịch hôm nay, ngày mai và các ngày kế tiếp. Nếu có thay đổi đột xuất, hệ thống sẽ báo tại đây.
            </p>

            {myUpcomingShifts.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Hiện chưa có lịch trực sắp tới được phân công.
              </p>
            ) : (
              <div className="space-y-3">
                {myUpcomingShifts.map((a) => {
                  const win = getAssignmentWindow(a, shifts);
                  const isToday = a.date === todayIso;
                  const isTomorrow = todayIso && a.date === addDays(todayIso, 1);
                  return (
                    <div
                      key={a.id}
                      className={`p-4 rounded-2xl border space-y-1.5 ${
                        isToday
                          ? 'bg-emerald-950/30 border-emerald-600/60'
                          : 'bg-slate-800/60 border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-400">
                          {isToday ? 'HÔM NAY' : isTomorrow ? 'NGÀY MAI' : a.date} ({a.date})
                        </span>
                        <span className="text-xs font-mono text-slate-300">
                          {win.startTime} → {win.endTime}
                          {win.isOvernight ? ' (+1 ngày)' : ''}
                        </span>
                      </div>
                      <p className="font-bold text-white text-sm">{a.facilityName || a.shiftName}</p>
                      <p className="text-xs text-slate-300">{a.shiftName}</p>
                      {a.isModifiedFromBase && (
                        <p className="text-xs text-amber-300 font-semibold">
                          ★ Có điều chỉnh nhân sự / thay ca từ quản lý
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {myStays.length > 0 && (
            <div className="bg-blue-950/30 border border-blue-800/50 rounded-3xl p-5 space-y-2">
              <h4 className="font-bold text-blue-300 text-sm flex items-center gap-2">
                <BedDouble className="w-5 h-5" />
                Thông Tin Lưu Trú Tại Cơ Sở
              </h4>
              {myStays.map((s) => (
                <div key={`${s.date}_${s.facilityId}`} className="text-xs text-slate-200">
                  Ngày <strong>{s.date}</strong> tại <strong>{s.facilityName}</strong>:{' '}
                  <span className="text-blue-300 font-semibold">{getStayStatusLabel(s.status)}</span>
                  {s.notes && ` (${s.notes})`}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal quét QR tuần tra */}
      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
        points={points}
      />

      {/* Modal quét QR nhận ca */}
      <QrScannerModal
        isOpen={checkInScannerOpen}
        onClose={() => setCheckInScannerOpen(false)}
        onScanSuccess={() => handleConfirmCheckIn('qr')}
        points={points}
      />

      {/* Modal xác nhận điểm tuần tra & checklist */}
      <VerificationChecklistModal
        isOpen={verificationModalOpen}
        onClose={() => setVerificationModalOpen(false)}
        point={targetPoint}
        guard={guardProfile}
        assignment={myCurrentShift}
        verificationStatus={verificationStatus}
        rejectionMessage={rejectionMessage}
        distanceMeters={calculatedDistance}
        accuracy={userCoords.accuracy}
        clientCoords={userCoords}
        onConfirmSubmit={handleConfirmSubmit}
      />

      {/* Modal xác nhận bàn giao đơn giản */}
      {handoverConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md p-5 space-y-4 text-slate-200">
            <h3 className="font-bold text-white text-base">Xác Nhận Bàn Giao Ca</h3>
            <p className="text-xs text-slate-400">
              Xác nhận bạn đã giao lại khu vực trực, chìa khóa và thiết bị cho ca tiếp theo.
            </p>
            <textarea
              value={handoverNote}
              onChange={(e) => setHandoverNote(e.target.value)}
              rows={3}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setHandoverConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                onClick={handleGuardHandover}
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                Xác Nhận Bàn Giao
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal báo sự cố nhanh */}
      {quickIncidentOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickIncidentSubmit}
            className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md p-5 space-y-4 text-slate-200"
          >
            <h3 className="font-bold text-rose-400 text-base">Báo Sự Cố Khẩn Cấp</h3>
            <input
              type="text"
              value={quickIncidentTitle}
              onChange={(e) => setQuickIncidentTitle(e.target.value)}
              placeholder="Tên sự cố (VD: Cửa cổng hỏng, mất điện khu A...)"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-3 text-sm text-white"
              required
            />
            <textarea
              value={quickIncidentDesc}
              onChange={(e) => setQuickIncidentDesc(e.target.value)}
              placeholder="Mô tả ngắn gọn tình huống..."
              rows={3}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuickIncidentOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                Gửi Báo Cáo Ngay
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
