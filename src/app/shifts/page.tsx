'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/auth/AuthContext';
import { dataService } from '@/lib/services/dataService';
import { NSG_CAMPUS_CATALOG } from '@/lib/services/campusCatalog';
import {
  BaseSchedule,
  Facility,
  GuardProfile,
  GuardStayRecord,
  PatrolRoute,
  RotationCycle,
  Shift,
  ShiftAssignment,
} from '@/types';
import {
  addDays,
  applyShiftDispatch,
  buildAssignmentsFromBaseSchedules,
  cloneAssignmentsToDates,
  detectScheduleIssues,
  generateAssignmentsFromRotationCycles,
  getAssignmentWindow,
  getDateRange,
  getScheduleCategoryLabel,
  getStayStatusLabel,
} from '@/lib/services/shiftEngine';
import {
  AssignDayModal,
  CopyScheduleModal,
  DispatchModal,
  RotationCycleModal,
  StayModal,
} from '@/components/shifts/ShiftModals';
import {
  CalendarCheck,
  Plus,
  Clock,
  Users,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  X,
  Copy,
  ChevronLeft,
  ChevronRight,
  Building2,
  BedDouble,
  CalendarDays,
  History,
  ShieldCheck,
  Filter,
  Sparkles,
  Trash2,
} from 'lucide-react';

type ViewMode = 'facilities' | 'staff' | 'timeline' | 'calendar' | 'config';

export default function ShiftsPage() {
  const { currentUser } = useAuth();

  const [shifts, setShifts] = useState<Shift[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [baseSchedules, setBaseSchedules] = useState<BaseSchedule[]>([]);
  const [rotationCycles, setRotationCycles] = useState<RotationCycle[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([]);
  const [guards, setGuards] = useState<GuardProfile[]>([]);
  const [stays, setStays] = useState<GuardStayRecord[]>([]);
  const [routes, setRoutes] = useState<PatrolRoute[]>([]);

  const [selectedDate, setSelectedDate] = useState('');
  const [nowMs, setNowMs] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('facilities');
  const [calendarDays, setCalendarDays] = useState<7 | 14 | 30>(7);

  // Filters for Staff view
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [facilityFilter, setFacilityFilter] = useState<string>('all');

  // Modals
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignTargetFacilityId, setAssignTargetFacilityId] = useState<string | undefined>();
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [preselectedGuardId, setPreselectedGuardId] = useState<string | undefined>();
  const [selectedAssignment, setSelectedAssignment] = useState<ShiftAssignment | null>(null);
  const [rotationModalOpen, setRotationModalOpen] = useState(false);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [stayModalOpen, setStayModalOpen] = useState(false);
  const [handoverModalOpen, setHandoverModalOpen] = useState(false);
  const [detailAssignment, setDetailAssignment] = useState<ShiftAssignment | null>(null);

  // Handover form states
  const [handoverNotes, setHandoverNotes] = useState('');
  const [handoverReceiverId, setHandoverReceiverId] = useState('');
  const [handoverEquipment, setHandoverEquipment] = useState('Đủ chìa khóa, bộ đàm, sổ trực');
  const [handoverIssues, setHandoverIssues] = useState('');
  const [hasException, setHasException] = useState(false);
  const [exceptionReason, setExceptionReason] = useState('');

  // New facility modal
  const [newFacilityModalOpen, setNewFacilityModalOpen] = useState(false);
  const [facilityForm, setFacilityForm] = useState({
    name: '',
    address: '',
    requiredGuardsPerShift: 1,
  });

  // New shift modal
  const [newShiftModalOpen, setNewShiftModalOpen] = useState(false);
  const [shiftForm, setShiftForm] = useState({
    name: '',
    type: 'shift_24h' as Shift['type'],
    startTime: '06:00',
    endTime: '06:00',
    isOvernight: true,
    requiredGuards: 1,
    routeIds: ['ROUTE-01'],
  });

  // Base schedule form
  const [baseModalOpen, setBaseModalOpen] = useState(false);
  const [baseFacId, setBaseFacId] = useState('');
  const [baseShiftId, setBaseShiftId] = useState('shift_24h');
  const [baseGuardIds, setBaseGuardIds] = useState<string[]>([]);

  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDate(new Date().toISOString().split('T')[0]);
    setNowMs(Date.now());

    const u1 = dataService.subscribe<Shift[]>('patrol_shifts_v2', setShifts);
    const u2 = dataService.subscribe<Facility[]>('patrol_facilities_v2', setFacilities);
    const u3 = dataService.subscribe<BaseSchedule[]>('patrol_base_schedules_v2', setBaseSchedules);
    const uRot = dataService.subscribe<RotationCycle[]>('patrol_rotation_cycles_v2', setRotationCycles);
    const u4 = dataService.subscribe<ShiftAssignment[]>('patrol_assignments_v2', setAssignments);
    const u5 = dataService.subscribe<GuardProfile[]>('patrol_guards_v2', setGuards);
    const u6 = dataService.subscribe<GuardStayRecord[]>('patrol_stays_v2', setStays);
    const u7 = dataService.subscribe<PatrolRoute[]>('patrol_routes_v2', setRoutes);

    return () => {
      u1();
      u2();
      u3();
      uRot();
      u4();
      u5();
      u6();
      u7();
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const todayIso = useMemo(() => {
    if (typeof window === 'undefined') return selectedDate;
    return new Date().toISOString().split('T')[0];
  }, [selectedDate]);

  // Phân công thuộc ngày đang chọn (bao gồm cả ca 24H bắt đầu từ hôm trước vẫn đang trực sang sáng nay)
  const dayAssignments = useMemo(() => {
    if (!selectedDate) return [];
    return assignments.filter((a) => a.date === selectedDate);
  }, [assignments, selectedDate]);

  const activeAlerts = useMemo(() => {
    if (!selectedDate || !nowMs) return [];
    return detectScheduleIssues(assignments, facilities, shifts, selectedDate, nowMs);
  }, [assignments, facilities, shifts, selectedDate, nowMs]);

  // 4 chỉ số thống kê thật
  const stats = useMemo(() => {
    const uniqueGuardIds = new Set<string>();
    dayAssignments.forEach((a) => a.guardIds.forEach((gid) => uniqueGuardIds.add(gid)));

    const onDutyCount = dayAssignments
      .filter((a) => a.status === 'in_progress')
      .reduce((sum, a) => sum + a.guardIds.length, 0);

    const waitingHandoverCount = dayAssignments.filter(
      (a) => a.status === 'in_progress' || a.handover?.status === 'pending' || a.handover?.status === 'in_progress'
    ).length;

    const understaffedFacilities = facilities.filter((f) => {
      if (f.status !== 'active') return false;
      const facAssigns = dayAssignments.filter((a) => a.facilityId === f.id);
      if (facAssigns.length === 0) return true;
      return facAssigns.some((a) => a.guardIds.length < (a.requiredGuards ?? f.requiredGuardsPerShift));
    }).length;

    return {
      totalAssigned: uniqueGuardIds.size,
      onDutyCount,
      waitingHandoverCount,
      understaffedFacilities,
    };
  }, [dayAssignments, facilities]);

  const handleGenerateFromRotation = (daysCount = 1) => {
    if (!selectedDate) return;
    if (rotationCycles.length === 0) {
      showToast('Chưa có chu kỳ luân phiên. Hãy thiết lập ở tab "Ca trực & Luân phiên".');
      setViewMode('config');
      return;
    }
    const targetDates = getDateRange(selectedDate, daysCount);
    const created = generateAssignmentsFromRotationCycles({
      cycles: rotationCycles,
      shifts,
      targetDates,
      existingAssignments: assignments,
      supervisorId: currentUser?.id || 'admin',
      supervisorName: currentUser?.fullName || 'Quản lý ca',
    });
    if (created.length === 0) {
      showToast('Các ngày đã có lịch thực tế — hệ thống giữ nguyên, không ghi đè.');
      return;
    }
    dataService.saveAssignmentsBulk(created);
    showToast(`Đã sinh ${created.length} phân công từ Chu kỳ luân phiên!`);
  };

  const handleInitFromBase = () => {
    if (!selectedDate) return;
    if (baseSchedules.length === 0) {
      showToast('Chưa có Lịch nền. Vui lòng thiết lập ở tab "Danh mục ca & Lịch nền" hoặc bấm Phân công trực tiếp.');
      return;
    }
    const created = buildAssignmentsFromBaseSchedules(
      baseSchedules,
      shifts,
      selectedDate,
      assignments,
      currentUser?.id || 'admin',
      currentUser?.fullName || 'Quản lý ca'
    );
    if (created.length === 0) {
      showToast('Ngày này đã có đầy đủ lịch từ lịch nền.');
      return;
    }
    dataService.saveAssignmentsBulk(created);
    showToast(`Đã tạo ${created.length} phân công từ Lịch nền cho ngày ${selectedDate}.`);
  };

  const handleConfirmAllDay = () => {
    if (dayAssignments.length === 0) return;
    const updated = dayAssignments.map((a) => ({ ...a, isConfirmed: true }));
    dataService.saveAssignmentsBulk(updated);
    showToast(`Đã xác nhận chốt lịch ngày ${selectedDate}!`);
  };

  const handleCopySchedule = (params: {
    sourceDate: string;
    targetStartDate: string;
    daysCount: number;
    keepExceptions: boolean;
  }) => {
    const targetDates = getDateRange(params.targetStartDate, params.daysCount);
    const cloned = cloneAssignmentsToDates({
      sourceDate: params.sourceDate,
      targetDates,
      allAssignments: assignments,
      baseSchedules,
      shifts,
      keepExceptions: params.keepExceptions,
    });
    if (cloned.length === 0) {
      showToast(`Không tìm thấy lịch mẫu ở ngày ${params.sourceDate} để sao chép.`);
      return;
    }
    dataService.saveAssignmentsBulk(cloned);
    showToast(`Đã sao chép ${cloned.length} phân công sang ${params.daysCount} ngày!`);
  };

  const handleDispatchSubmit = (params: {
    mode: 'full_shift' | 'partial_evening' | 'reinforcement' | 'transfer';
    oldGuardId: string;
    newGuard: GuardProfile;
    changeTime: string;
    newFacility?: Facility;
    reason: string;
  }) => {
    if (!selectedAssignment) return;
    const { updatedAssignment, createdSplitAssignment } = applyShiftDispatch({
      targetAssignment: selectedAssignment,
      ...params,
      actorName: currentUser?.fullName || 'Quản lý điều phối',
      shifts,
    });

    dataService.saveAssignment(updatedAssignment);
    if (createdSplitAssignment) {
      dataService.saveAssignment(createdSplitAssignment);
    }
    setDispatchModalOpen(false);
    showToast('Đã cập nhật điều phối ca và lưu lịch sử thay đổi!');
  };

  const handleOpenHandover = (assign: ShiftAssignment) => {
    setSelectedAssignment(assign);
    setHandoverNotes(assign.handover?.notes || assign.handoverNotes || '');
    setHandoverReceiverId(assign.nextGuardIds?.[0] || assign.handover?.toGuardId || '');
    setHandoverEquipment(assign.handover?.equipmentStatus || 'Đủ chìa khóa, bộ đàm, sổ trực');
    setHandoverIssues(assign.handover?.existingIssues || '');
    setHasException(false);
    setExceptionReason('');
    setHandoverModalOpen(true);
  };

  const handleSaveHandover = () => {
    if (!selectedAssignment) return;
    const receiver = guards.find((g) => g.id === handoverReceiverId);
    const win = getAssignmentWindow(selectedAssignment, shifts);
    const nowIso = new Date().toISOString();

    const updated: ShiftAssignment = {
      ...selectedAssignment,
      status: 'handed_over',
      handoverNotes,
      checkOutTime: nowIso,
      nextGuardIds: receiver ? [receiver.id] : selectedAssignment.nextGuardIds,
      nextGuardNames: receiver ? [receiver.fullName] : selectedAssignment.nextGuardNames,
      handover: {
        fromGuardId: selectedAssignment.guardIds[0] || '',
        fromGuardName: selectedAssignment.guardNames.join(', '),
        toGuardId: receiver?.id,
        toGuardName: receiver?.fullName,
        expectedTime: `${win.endDate} ${win.endTime}`,
        actualTime: nowIso,
        status: 'completed',
        notes: handoverNotes,
        equipmentStatus: handoverEquipment,
        existingIssues: handoverIssues,
        confirmedByReceiver: Boolean(receiver),
      },
      approvedException: hasException
        ? {
            reason: exceptionReason,
            approvedBy: currentUser?.fullName || 'Chỉ huy ca',
            approvedAt: nowIso,
          }
        : undefined,
    };

    dataService.saveAssignment(updated);
    setHandoverModalOpen(false);
    showToast('Đã xác nhận bàn giao ca thành công!');
  };

  const handleQuickSeed7Facilities = () => {
    NSG_CAMPUS_CATALOG.forEach((c) => {
      dataService.saveFacility({
        id: c.facilityId,
        name: c.facilityName,
        address: c.address,
        requiredGuardsPerShift: c.facilityId === 'FAC-CS1' ? 2 : 1,
        status: 'active',
      });
    });
    showToast('Đã khởi tạo danh sách 7 Cơ sở của Trường!');
  };

  const handleCreateFacility = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facilityForm.name.trim()) return;
    const newFac: Facility = {
      id: `FAC-${Date.now().toString(36).toUpperCase()}`,
      name: facilityForm.name.trim(),
      address: facilityForm.address.trim(),
      requiredGuardsPerShift: Math.max(1, facilityForm.requiredGuardsPerShift),
      status: 'active',
    };
    dataService.saveFacility(newFac);
    setFacilityForm({ name: '', address: '', requiredGuardsPerShift: 1 });
    setNewFacilityModalOpen(false);
    showToast(`Đã thêm cơ sở "${newFac.name}"`);
  };

  const handleCreateShift = (e: React.FormEvent) => {
    e.preventDefault();
    const newShift: Shift = {
      id: `shift_${Date.now().toString(36)}`,
      name: shiftForm.name,
      type: shiftForm.type,
      startTime: shiftForm.startTime,
      endTime: shiftForm.endTime,
      isOvernight: shiftForm.isOvernight,
      requiredGuards: shiftForm.requiredGuards,
      routeIds: shiftForm.routeIds,
      status: 'active',
    };
    dataService.saveShift(newShift);
    setNewShiftModalOpen(false);
    showToast(`Đã tạo mẫu ca trực "${newShift.name}"`);
  };

  const handleSaveBaseSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const fac = facilities.find((f) => f.id === baseFacId);
    const shift = shifts.find((s) => s.id === baseShiftId);
    if (!fac || !shift || baseGuardIds.length === 0) {
      alert('Vui lòng chọn cơ sở, ca trực và ít nhất 1 nhân viên.');
      return;
    }
    const chosen = guards.filter((g) => baseGuardIds.includes(g.id));
    dataService.saveBaseSchedule({
      id: `base_${fac.id}_${shift.id}`,
      facilityId: fac.id,
      facilityName: fac.name,
      shiftId: shift.id,
      shiftName: shift.name,
      guardIds: chosen.map((g) => g.id),
      guardNames: chosen.map((g) => g.fullName),
      requiredGuards: fac.requiredGuardsPerShift,
      active: true,
      updatedAt: new Date().toISOString(),
    });
    setBaseModalOpen(false);
    showToast('Đã lưu Lịch nền mặc định!');
  };

  // Filtered staff assignments
  const filteredStaffAssignments = useMemo(() => {
    return dayAssignments.filter((a) => {
      if (facilityFilter !== 'all' && a.facilityId !== facilityFilter) return false;
      if (staffFilter === 'in_progress') return a.status === 'in_progress';
      if (staffFilter === 'not_checked_in') return a.status === 'scheduled';
      if (staffFilter === 'waiting_handover') return a.status === 'in_progress' || a.handover?.status === 'pending';
      if (staffFilter === 'handed_over') return a.status === 'handed_over';
      if (staffFilter === 'modified') return Boolean(a.isModifiedFromBase);
      if (staffFilter === 'understaffed') {
        const req = a.requiredGuards ?? 1;
        return a.guardIds.length < req;
      }
      return true;
    });
  }, [dayAssignments, staffFilter, facilityFilter]);

  const calendarDates = useMemo(() => {
    if (!selectedDate) return [];
    return getDateRange(selectedDate, calendarDays);
  }, [selectedDate, calendarDays]);

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-3 bg-emerald-600 text-white text-xs font-semibold rounded-2xl shadow-2xl flex items-center gap-2 border border-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* TOP BAR: Chọn ngày & Thao tác điều phối nhanh */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-emerald-400" />
              Điều Phối & Quản Lý Ca Trực Thông Minh V2
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Tách biệt Lịch nền & Lịch thực tế • Hỗ trợ Ca 24H qua ngày, đổi ca tối, bàn giao và lưu trú
            </p>
          </div>

          {/* Date Navigation */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => selectedDate && setSelectedDate(addDays(selectedDate, -1))}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              title="Ngày trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-white font-mono"
            />
            <button
              onClick={() => selectedDate && setSelectedDate(addDays(selectedDate, 1))}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              title="Ngày sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-semibold border border-slate-700"
            >
              Hôm nay
            </button>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800 text-xs">
          <button
            onClick={() => setNewFacilityModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold border border-slate-700"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>+ Thêm Cơ Sở</span>
          </button>

          <button
            onClick={() => {
              setAssignTargetFacilityId(undefined);
              setAssignModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Phân Công Ca</span>
          </button>

          <button
            onClick={() => handleGenerateFromRotation(1)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold border border-slate-700"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sinh Lịch Luân Phiên</span>
          </button>

          <button
            onClick={() => setRotationModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold border border-slate-700"
          >
            <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
            <span>Cấu Hình Luân Phiên</span>
          </button>

          <button
            onClick={() => setCopyModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold border border-slate-700"
          >
            <Copy className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sao Chép Lịch</span>
          </button>

          <button
            onClick={handleConfirmAllDay}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold border border-slate-700"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Xác Nhận Chốt Lịch</span>
          </button>

          <button
            onClick={() => setStayModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-950/60 hover:bg-blue-900/60 text-blue-300 font-semibold border border-blue-800/60 ml-auto"
          >
            <BedDouble className="w-3.5 h-3.5" />
            <span>Đăng Ký Lưu Trú</span>
          </button>
        </div>
      </div>

      {/* 4 QUICK STATS CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-xs text-slate-400 block">Tổng nhân sự phân công</span>
          <span className="text-2xl font-bold text-white mt-1 block">{stats.totalAssigned}</span>
          <span className="text-[11px] text-slate-500">Ngày {selectedDate}</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-xs text-slate-400 block">Số người đang trực</span>
          <span className="text-2xl font-bold text-emerald-400 mt-1 block">{stats.onDutyCount}</span>
          <span className="text-[11px] text-emerald-500/80">Đang trong ca hiện tại</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-xs text-slate-400 block">Số ca chờ bàn giao</span>
          <span className="text-2xl font-bold text-amber-400 mt-1 block">{stats.waitingHandoverCount}</span>
          <span className="text-[11px] text-slate-500">Chưa xác nhận kết thúc</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-xs text-slate-400 block">Cơ sở thiếu nhân sự</span>
          <span className={`text-2xl font-bold mt-1 block ${stats.understaffedFacilities > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {stats.understaffedFacilities}
          </span>
          <span className="text-[11px] text-slate-500">So với định biên yêu cầu</span>
        </div>
      </div>

      {/* SMART ALERTS BANNER (Only actionable issues) */}
      {activeAlerts.length > 0 && (
        <div className="bg-amber-950/25 border border-amber-800/50 rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
            <AlertTriangle className="w-4 h-4" />
            <span>Cảnh báo điều phối cần xử lý ({activeAlerts.length}):</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {activeAlerts.slice(0, 4).map((al) => (
              <div
                key={al.id}
                className={`p-2.5 rounded-xl border text-xs ${
                  al.severity === 'critical'
                    ? 'bg-rose-950/50 border-rose-800/70 text-rose-200'
                    : 'bg-slate-900/80 border-amber-800/40 text-amber-200'
                }`}
              >
                <strong className="block">{al.title}</strong>
                <span className="text-[11px] opacity-85">{al.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW MODE TABS */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3 text-xs">
        {[
          { id: 'facilities', label: 'Theo cơ sở', icon: Building2 },
          { id: 'staff', label: 'Theo nhân viên', icon: Users },
          { id: 'timeline', label: 'Timeline thay ca', icon: Clock },
          { id: 'calendar', label: 'Lịch 7/14/30 ngày', icon: CalendarDays },
          { id: 'config', label: 'Ca trực & Luân phiên', icon: CalendarCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setViewMode(t.id as ViewMode)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold transition-all ${
                viewMode === t.id
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* VIEW 1: THEO CƠ SỞ (MẶC ĐỊNH - GỌN NHẸ) */}
      {viewMode === 'facilities' && (
        facilities.length === 0 ? (
          <div className="bg-slate-900 border border-dashed border-slate-700 rounded-3xl p-8 text-center space-y-3">
            <Building2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h3 className="text-base font-bold text-white">Chưa có cơ sở trực nào</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Dữ liệu mẫu đã được xóa sạch. Hãy bấm <strong>+ Thêm Cơ Sở</strong> để tạo cơ sở trực thật (ví dụ: Trụ sở chính 47 Cao Lỗ) và bắt đầu phân công.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={handleQuickSeed7Facilities}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
              >
                + Khởi Tạo Nhanh 7 Cơ Sở Của Trường
              </button>
              <button
                onClick={() => setNewFacilityModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700"
              >
                + Tự Nhập Cơ Sở Mới
              </button>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {facilities.map((fac) => {
            const facAssigns = dayAssignments.filter((a) => a.facilityId === fac.id);
            const facStays = stays.filter(
              (s) => s.facilityId === fac.id && s.date === selectedDate && s.status !== 'none' && s.status !== 'left'
            );
            const assignedCount = facAssigns.reduce((acc, a) => acc + a.guardIds.length, 0);
            const isUnderstaffed = assignedCount < fac.requiredGuardsPerShift;

            return (
              <div
                key={fac.id}
                className={`bg-slate-900 border rounded-3xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 transition-all ${
                  isUnderstaffed ? 'border-amber-700/70' : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-white text-sm sm:text-base leading-snug">{fac.name}</h3>
                      <p className="text-[11px] text-slate-400">Định biên: {fac.requiredGuardsPerShift} bảo vệ / ca</p>
                    </div>
                    {isUnderstaffed ? (
                      <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-800">
                        Thiếu người ({assignedCount}/{fac.requiredGuardsPerShift})
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                        Đủ định biên
                      </span>
                    )}
                  </div>

                  {facAssigns.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 text-center text-xs text-slate-500">
                      Chưa phân công ca cho ngày {selectedDate}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {facAssigns.map((a) => {
                        const win = getAssignmentWindow(a, shifts);
                        return (
                          <div
                            key={a.id}
                            className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-emerald-300">
                                {a.shiftName}
                              </span>
                              <span className="font-mono text-[11px] text-slate-300">
                                {win.startTime} → {win.endTime}
                                {win.isOvernight && ' (+1 ngày)'}
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              {a.guardNames.map((gName, idx) => {
                                const gid = a.guardIds[idx];
                                return (
                                  <div
                                    key={gid || idx}
                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white border border-slate-700"
                                  >
                                    <span className="font-medium truncate">{gName}</span>
                                    <button
                                      onClick={() => {
                                        setSelectedAssignment(a);
                                        setPreselectedGuardId(gid);
                                        setDispatchModalOpen(true);
                                      }}
                                      className="shrink-0 text-[10px] font-bold text-amber-300 hover:text-amber-200 bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded-md"
                                    >
                                      Thay người
                                    </button>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-slate-400">
                                Phân loại:{' '}
                                <strong className="text-emerald-300">
                                  {getScheduleCategoryLabel(a).label}
                                </strong>
                              </span>
                            </div>

                            {a.nextGuardNames && a.nextGuardNames.length > 0 && (
                              <p className="text-[11px] text-slate-400">
                                Kế tiếp nhận ca: <strong className="text-slate-200">{a.nextGuardNames.join(', ')}</strong>
                              </p>
                            )}

                            <div className="flex items-center justify-between pt-1.5 border-t border-slate-700/50">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  a.status === 'in_progress'
                                    ? 'bg-emerald-950 text-emerald-400'
                                    : a.status === 'handed_over'
                                    ? 'bg-blue-950 text-blue-400'
                                    : 'bg-slate-900 text-slate-400'
                                }`}
                              >
                                {a.status === 'in_progress'
                                  ? 'Đang trực'
                                  : a.status === 'handed_over'
                                  ? 'Đã bàn giao'
                                  : 'Chờ nhận ca'}
                              </span>

                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setSelectedAssignment(a);
                                    setDispatchModalOpen(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-emerald-950 text-emerald-400 border border-slate-700 text-[11px] font-semibold"
                                >
                                  Đổi ca
                                </button>
                                <button
                                  onClick={() => handleOpenHandover(a)}
                                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-blue-950 text-blue-400 border border-slate-700 text-[11px] font-semibold"
                                >
                                  Bàn giao
                                </button>
                                <button
                                  onClick={() => setDetailAssignment(a)}
                                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px]"
                                  title="Chi tiết & Lịch sử"
                                >
                                  Chi tiết
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Stay info at this facility (separated from duty status) */}
                  {facStays.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-blue-950/30 border border-blue-800/40 text-[11px] text-blue-200 flex items-center gap-2">
                      <BedDouble className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>
                        Lưu trú (không trực):{' '}
                        <strong>{facStays.map((s) => `${s.guardName} (${getStayStatusLabel(s.status)})`).join(', ')}</strong>
                      </span>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    setAssignTargetFacilityId(fac.id);
                    setAssignModalOpen(true);
                  }}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                >
                  + Thêm / Điều chỉnh phân công
                </button>
              </div>
            );
          })}
        </div>
        )
      )}

      {/* VIEW 2: THEO NHÂN VIÊN (BẢNG THỰC TẾ + BỘ LỌC) */}
      {viewMode === 'staff' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-emerald-400" />
              <select
                value={staffFilter}
                onChange={(e) => setStaffFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="in_progress">Đang trực</option>
                <option value="not_checked_in">Chưa nhận ca</option>
                <option value="waiting_handover">Chờ bàn giao</option>
                <option value="handed_over">Đã bàn giao</option>
                <option value="modified">Có thay ca</option>
                <option value="understaffed">Thiếu nhân sự</option>
              </select>

              <select
                value={facilityFilter}
                onChange={(e) => setFacilityFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
              >
                <option value="all">Tất cả cơ sở</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-slate-400">Hiển thị {filteredStaffAssignments.length} phân công</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Nhân viên</th>
                  <th className="py-3 px-4">Cơ sở trực</th>
                  <th className="py-3 px-4">Ca trực</th>
                  <th className="py-3 px-4">Giờ nhận / kết thúc</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Kế tiếp / Bàn giao</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredStaffAssignments.map((a) => {
                  const win = getAssignmentWindow(a, shifts);
                  return (
                    <tr key={a.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <span className="font-bold text-white block">{a.guardNames.join(', ')}</span>
                        <span className="text-[10px] font-mono text-emerald-400">{a.guardIds.join(', ')}</span>
                      </td>
                      <td className="py-3 px-4">{a.facilityName || 'Chưa gắn cơ sở'}</td>
                      <td className="py-3 px-4">
                        <span className="text-slate-200 font-medium">{a.shiftName}</span>
                        {a.isModifiedFromBase && (
                          <span className="ml-1.5 text-[9px] bg-amber-950 text-amber-300 border border-amber-800 px-1.5 py-0.5 rounded-sm">
                            Đã điều phối
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {win.startTime} ({a.date}) → {win.endTime} ({win.endDate})
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-200 border border-slate-700">
                          {a.status === 'in_progress'
                            ? 'Đang trực'
                            : a.status === 'handed_over'
                            ? 'Đã bàn giao'
                            : 'Chưa nhận ca'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {a.handover?.toGuardName || a.nextGuardNames?.join(', ') || 'Chưa chỉ định'}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <button
                          onClick={() => {
                            setSelectedAssignment(a);
                            setDispatchModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-emerald-950 text-emerald-400 border border-slate-700 text-[11px]"
                        >
                          Đổi ca
                        </button>
                        <button
                          onClick={() => handleOpenHandover(a)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-blue-950 text-blue-400 border border-slate-700 text-[11px]"
                        >
                          Bàn giao
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: TIMELINE THAY CA & BÀN GIAO */}
      {viewMode === 'timeline' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400" />
            Dòng Thời Gian Ca Trực & Điều Phối Ngày {selectedDate}
          </h3>
          {dayAssignments.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Chưa có dữ liệu lịch trực cho ngày này.</p>
          ) : (
            <div className="space-y-3">
              {dayAssignments.map((a) => {
                const win = getAssignmentWindow(a, shifts);
                return (
                  <div key={a.id} className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-emerald-400 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                          {win.startTime} ({win.startDate}) → {win.endTime} ({win.endDate})
                        </span>
                        <span className="font-bold text-white">{a.facilityName}</span>
                      </div>
                      <span className="text-slate-300 font-semibold">{a.guardNames.join(', ')}</span>
                    </div>

                    {a.changeHistory && a.changeHistory.length > 0 && (
                      <div className="pl-3 border-l-2 border-amber-500/60 space-y-1 text-[11px] text-amber-200">
                        {a.changeHistory.map((ch) => (
                          <div key={ch.id}>
                            [{ch.changeTime}] <strong>{ch.oldGuardName}</strong> → <strong>{ch.newGuardName}</strong> ({ch.reason})
                          </div>
                        ))}
                      </div>
                    )}

                    {a.handover && (
                      <div className="pl-3 border-l-2 border-blue-500/60 text-[11px] text-blue-200">
                        Bàn giao: {a.handover.fromGuardName} → {a.handover.toGuardName || 'Ca sau'} ({a.handover.expectedTime}) •{' '}
                        <strong>{a.handover.status === 'completed' ? 'Đã hoàn tất' : 'Chờ xác nhận'}</strong>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 4: LỊCH 7 / 14 / 30 NGÀY */}
      {viewMode === 'calendar' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-white">Xem Trước Lịch Theo Nhiều Ngày</h3>
            <div className="flex items-center gap-1.5 text-xs">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setCalendarDays(d)}
                  className={`px-3 py-1.5 rounded-xl font-bold ${
                    calendarDays === d ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {d} ngày
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[10px]">
                  <th className="py-2 px-3 sticky left-0 bg-slate-900 min-w-[180px]">Cơ sở</th>
                  {calendarDates.map((dt) => (
                    <th key={dt} className="py-2 px-2 text-center min-w-[110px] font-mono">
                      <button
                        onClick={() => {
                          setSelectedDate(dt);
                          setViewMode('facilities');
                        }}
                        className="hover:text-emerald-400 underline-offset-2 hover:underline"
                      >
                        {dt.slice(5)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {facilities.map((fac) => (
                  <tr key={fac.id}>
                    <td className="py-2.5 px-3 font-semibold text-white sticky left-0 bg-slate-900">
                      {fac.name}
                    </td>
                    {calendarDates.map((dt) => {
                      const list = assignments.filter((a) => a.date === dt && a.facilityId === fac.id);
                      const dayStays = stays.filter(
                        (s) => s.date === dt && s.facilityId === fac.id && s.status !== 'none' && s.status !== 'left'
                      );
                      return (
                        <td key={dt} className="py-2 px-2 text-center align-top">
                          {list.length === 0 ? (
                            <span className="text-[10px] text-slate-600">—</span>
                          ) : (
                            <div className="space-y-1">
                              {list.map((a) => (
                                <div
                                  key={a.id}
                                  className={`px-1.5 py-1 rounded-lg text-[10px] border ${
                                    a.isModifiedFromBase
                                      ? 'bg-amber-950/50 border-amber-700/60 text-amber-200'
                                      : 'bg-slate-800/80 border-slate-700 text-slate-200'
                                  }`}
                                >
                                  {a.guardNames.join(', ')}
                                </div>
                              ))}
                              {dayStays.map((s) => (
                                <div key={s.guardId} className="text-[9px] text-blue-300 bg-blue-950/40 rounded-sm px-1">
                                  Lưu trú: {s.guardName}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 5: DANH MỤC CA TRỰC & LỊCH NỀN */}
      {viewMode === 'config' && (
        <div className="space-y-6">
          {/* Danh mục ca trực cố định */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Danh Mục Ca Trực Mẫu (Hỗ trợ Ca 24H, Kíp 1, Kíp 2)</h3>
              <button
                onClick={() => setNewShiftModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo Mẫu Ca</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {shifts
                .filter((s) => s.type !== 'kip_1' && s.type !== 'kip_2')
                .map((s) => (
                <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-emerald-400 bg-emerald-950 px-2.5 py-0.5 rounded-full border border-emerald-800">
                      {s.startTime} - {s.endTime} {s.isOvernight ? '(Qua ngày)' : ''}
                    </span>
                    <button
                      onClick={() =>
                        dataService.saveShift({
                          ...s,
                          status: s.status === 'active' ? 'inactive' : 'active',
                        })
                      }
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        s.status === 'active' ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {s.status === 'active' ? 'Đang bật' : 'Đã tắt'}
                    </button>
                  </div>
                  <h4 className="font-bold text-white text-sm">{s.name}</h4>
                  <p className="text-[11px] text-slate-400">
                    Định biên mặc định: {s.requiredGuards ?? 1} người • {s.isDefault ? 'Ca mặc định' : 'Ca tùy chọn'}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Chu kỳ luân phiên theo ngày */}
          <div className="space-y-3 pt-4 border-t border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Chu Kỳ Luân Phiên Theo Cơ Sở</h3>
                <p className="text-xs text-slate-400">
                  Mỗi cơ sở có thể có chu kỳ lặp riêng (VD: Ngày 1 nhóm A, Ngày 2 nhóm B). Lịch thực tế luôn được ưu tiên.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleGenerateFromRotation(7)}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  Sinh 7 ngày tới
                </button>
                <button
                  onClick={() => setRotationModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold border border-slate-700"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thiết Lập Chu Kỳ</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {rotationCycles.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có chu kỳ luân phiên nào được thiết lập.</p>
              ) : (
                rotationCycles.map((c) => (
                  <div key={c.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <strong className="text-white">{c.facilityName}</strong>
                      <button
                        onClick={() => dataService.deleteRotationCycle(c.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                        title="Xóa chu kỳ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-emerald-400">
                      {c.shiftName} • Chu kỳ {c.cycleLength} ngày (Từ {c.anchorDate})
                    </p>
                    <div className="space-y-1 text-[11px] text-slate-300">
                      {c.slots.map((sl) => (
                        <div key={sl.dayOffset}>
                          Ngày {sl.dayOffset + 1}: <strong>{sl.guardNames.join(', ') || 'Trống'}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Lịch nền mặc định theo cơ sở */}
          <div className="space-y-3 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Lịch Nền Mặc Định Theo Cơ Sở</h3>
                <p className="text-xs text-slate-400">
                  Dùng làm chuẩn tham chiếu; việc thay ca ngày cụ thể sẽ không làm hỏng Lịch nền.
                </p>
              </div>
              <button
                onClick={() => {
                  setBaseFacId(facilities[0]?.id || '');
                  setBaseGuardIds([]);
                  setBaseModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold border border-slate-700"
              >
                <Plus className="w-4 h-4" />
                <span>Thiết Lập Lịch Nền</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {baseSchedules.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa có lịch nền nào được thiết lập.</p>
              ) : (
                baseSchedules.map((b) => (
                  <div key={b.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <strong className="text-white block">{b.facilityName}</strong>
                      <span className="text-emerald-400">{b.shiftName}</span>
                      <p className="text-slate-300 mt-1">Nhân sự nền: {b.guardNames.join(', ')}</p>
                    </div>
                    <button
                      onClick={() => dataService.deleteBaseSchedule(b.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                      title="Xóa lịch nền"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      <AssignDayModal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        defaultDate={selectedDate || todayIso}
        defaultFacilityId={assignTargetFacilityId}
        facilities={facilities}
        shifts={shifts}
        guards={guards}
        onSaveAssignment={(a) => {
          dataService.saveAssignment(a);
          showToast('Đã lưu phân công ca trực!');
        }}
      />

      <DispatchModal
        isOpen={dispatchModalOpen}
        onClose={() => {
          setDispatchModalOpen(false);
          setPreselectedGuardId(undefined);
        }}
        assignment={selectedAssignment}
        preselectedGuardId={preselectedGuardId}
        guards={guards}
        facilities={facilities}
        shifts={shifts}
        onSubmit={handleDispatchSubmit}
      />

      <RotationCycleModal
        isOpen={rotationModalOpen}
        onClose={() => setRotationModalOpen(false)}
        defaultAnchorDate={selectedDate || todayIso}
        facilities={facilities}
        shifts={shifts}
        guards={guards}
        onSaveCycle={(cycle) => {
          dataService.saveRotationCycle(cycle);
          showToast(`Đã lưu chu kỳ luân phiên cho ${cycle.facilityName}!`);
        }}
      />

      <CopyScheduleModal
        isOpen={copyModalOpen}
        onClose={() => setCopyModalOpen(false)}
        currentDate={selectedDate || todayIso}
        onConfirmCopy={handleCopySchedule}
      />

      <StayModal
        isOpen={stayModalOpen}
        onClose={() => setStayModalOpen(false)}
        defaultDate={selectedDate || todayIso}
        guards={guards}
        facilities={facilities}
        onSaveStay={(rec) => {
          dataService.saveStayRecord(rec);
          showToast(`Đã cập nhật lưu trú cho ${rec.guardName}`);
        }}
      />

      {/* Handover Modal */}
      {handoverModalOpen && selectedAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">Bàn Giao & Kết Thúc Ca Trực</h3>
              <button onClick={() => setHandoverModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700">
                <p className="font-bold text-white">{selectedAssignment.facilityName || selectedAssignment.shiftName}</p>
                <p className="text-slate-400 text-[11px]">Người giao: {selectedAssignment.guardNames.join(', ')}</p>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Người nhận bàn giao:</label>
                <select
                  value={handoverReceiverId}
                  onChange={(e) => setHandoverReceiverId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="">-- Chọn người nhận ca --</option>
                  {guards.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.fullName} ({g.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Tình trạng chìa khóa / thiết bị:</label>
                <input
                  type="text"
                  value={handoverEquipment}
                  onChange={(e) => setHandoverEquipment(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Sự cố tồn tại (nếu có):</label>
                <input
                  type="text"
                  value={handoverIssues}
                  onChange={(e) => setHandoverIssues(e.target.value)}
                  placeholder="Không có / Mô tả ngắn..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Ghi chú bàn giao:</label>
                <textarea
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={hasException}
                  onChange={(e) => setHasException(e.target.checked)}
                  className="rounded-sm bg-slate-800 border-slate-700 text-emerald-500"
                />
                <span className="font-semibold text-amber-400">Phê duyệt ngoại lệ kết thúc ca</span>
              </label>

              {hasException && (
                <input
                  type="text"
                  value={exceptionReason}
                  onChange={(e) => setExceptionReason(e.target.value)}
                  placeholder="Lý do phê duyệt ngoại lệ..."
                  className="w-full bg-slate-800 border border-amber-800 rounded-xl px-3 py-2 text-white"
                />
              )}
            </div>

            <div className="p-4 bg-slate-800/90 border-t border-slate-700 flex justify-end gap-2">
              <button onClick={() => setHandoverModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs">
                Hủy
              </button>
              <button onClick={handleSaveHandover} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs">
                Xác Nhận Bàn Giao
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail & History Modal */}
      {detailAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-white text-sm">Chi Tiết & Lịch Sử Điều Phối</h3>
              </div>
              <button onClick={() => setDetailAssignment(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs max-h-[70vh] overflow-y-auto">
              <p className="font-bold text-white text-sm">{detailAssignment.facilityName || detailAssignment.shiftName}</p>
              <p className="text-slate-400">Ngày: {detailAssignment.date} • Nhân sự: {detailAssignment.guardNames.join(', ')}</p>

              <div className="pt-2 border-t border-slate-800 space-y-2">
                <span className="font-semibold text-slate-300 block">Lịch sử thay đổi:</span>
                {!detailAssignment.changeHistory || detailAssignment.changeHistory.length === 0 ? (
                  <p className="text-slate-500">Chưa có thay đổi nào so với lịch gốc.</p>
                ) : (
                  detailAssignment.changeHistory.map((ch) => (
                    <div key={ch.id} className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700 space-y-0.5">
                      <p className="text-white font-semibold">
                        {ch.oldGuardName} → {ch.newGuardName} ({ch.changeTime})
                      </p>
                      <p className="text-slate-400">Lý do: {ch.reason}</p>
                      <p className="text-[10px] text-slate-500">Bởi {ch.changedBy} • {new Date(ch.updatedAt).toLocaleString('vi-VN')}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Facility Modal */}
      {newFacilityModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">Thêm Cơ Sở Trực Mới</h3>
              <button onClick={() => setNewFacilityModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFacility} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Tên cơ sở:</label>
                <input
                  type="text"
                  value={facilityForm.name}
                  onChange={(e) => setFacilityForm({ ...facilityForm, name: e.target.value })}
                  placeholder="VD: Trụ sở chính – 47 Cao Lỗ"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Địa chỉ:</label>
                <input
                  type="text"
                  value={facilityForm.address}
                  onChange={(e) => setFacilityForm({ ...facilityForm, address: e.target.value })}
                  placeholder="VD: 47 Cao Lỗ, Phường 4, Quận 8, TP.HCM"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Định biên bảo vệ / ca:</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={facilityForm.requiredGuardsPerShift}
                  onChange={(e) => setFacilityForm({ ...facilityForm, requiredGuardsPerShift: Number(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                  required
                />
              </div>
              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setNewFacilityModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold">
                  Lưu Cơ Sở
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Shift Template Modal */}
      {newShiftModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">Tạo Mẫu Ca Trực Mới</h3>
              <button onClick={() => setNewShiftModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateShift} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Tên ca trực:</label>
                <input
                  type="text"
                  value={shiftForm.name}
                  onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })}
                  placeholder="VD: Ca 24H hoặc Ca Tăng Cường"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Bắt đầu:</label>
                  <input
                    type="time"
                    value={shiftForm.startTime}
                    onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Kết thúc:</label>
                  <input
                    type="time"
                    value={shiftForm.endTime}
                    onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shiftForm.isOvernight}
                  onChange={(e) => setShiftForm({ ...shiftForm, isOvernight: e.target.checked })}
                />
                <span>Ca qua ngày (kết thúc ngày hôm sau)</span>
              </label>
              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setNewShiftModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold">
                  Lưu Ca Mẫu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Base Schedule Modal */}
      {baseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">Thiết Lập Lịch Nền Mặc Định</h3>
              <button onClick={() => setBaseModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBaseSchedule} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Cơ sở:</label>
                <select
                  value={baseFacId}
                  onChange={(e) => setBaseFacId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Ca mặc định:</label>
                <select
                  value={baseShiftId}
                  onChange={(e) => setBaseShiftId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {shifts.filter((s) => s.status === 'active').map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Nhân sự cố định:</label>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {guards.map((g) => {
                    const checked = baseGuardIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          setBaseGuardIds((prev) =>
                            prev.includes(g.id) ? prev.filter((x) => x !== g.id) : [...prev, g.id]
                          )
                        }
                        className={`w-full text-left p-2 rounded-xl border flex justify-between ${
                          checked ? 'bg-emerald-950/60 border-emerald-500 text-white' : 'bg-slate-800/40 border-slate-700 text-slate-300'
                        }`}
                      >
                        <span>{g.fullName} ({g.id})</span>
                        {checked && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setBaseModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold">
                  Lưu Lịch Nền
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
