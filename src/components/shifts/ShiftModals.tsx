'use client';

import React, { useState, useEffect } from 'react';
import {
  BaseSchedule,
  Facility,
  GuardProfile,
  GuardStayRecord,
  RotationCycle,
  RotationCycleSlot,
  Shift,
  ShiftAssignment,
  StayStatus,
} from '@/types';
import { addDays, computeShiftWindow } from '@/lib/services/shiftEngine';
import {
  X,
  ArrowRightLeft,
  Copy,
  BedDouble,
  Plus,
  CheckCircle2,
  AlertTriangle,
  History,
  UserCheck,
} from 'lucide-react';

interface DispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignment: ShiftAssignment | null;
  preselectedGuardId?: string;
  guards: GuardProfile[];
  facilities: Facility[];
  shifts: Shift[];
  onSubmit: (params: {
    mode: 'full_shift' | 'partial_evening' | 'reinforcement' | 'transfer';
    oldGuardId: string;
    newGuard: GuardProfile;
    changeTime: string;
    newFacility?: Facility;
    reason: string;
  }) => void;
}

export function DispatchModal({
  isOpen,
  onClose,
  assignment,
  preselectedGuardId,
  guards,
  facilities,
  onSubmit,
}: DispatchModalProps) {
  const [mode, setMode] = useState<'full_shift' | 'partial_evening' | 'reinforcement' | 'transfer'>('full_shift');
  const [oldGuardId, setOldGuardId] = useState('');
  const [newGuardId, setNewGuardId] = useState('');
  const [changeTime, setChangeTime] = useState('18:00');
  const [newFacilityId, setNewFacilityId] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (assignment) {
      setOldGuardId(preselectedGuardId || assignment.guardIds[0] || '');
      const other = guards.find((g) => !assignment.guardIds.includes(g.id));
      setNewGuardId(other?.id || guards[0]?.id || '');
      setNewFacilityId(assignment.facilityId || facilities[0]?.id || '');
      setReason('');
    }
  }, [assignment, preselectedGuardId, guards, facilities]);

  if (!isOpen || !assignment) return null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const newGuard = guards.find((g) => g.id === newGuardId);
    if (!newGuard && mode !== 'transfer') {
      alert('Vui lòng chọn nhân viên thay thế / tăng cường.');
      return;
    }
    const fallbackGuard = newGuard || guards[0];
    const targetFac = facilities.find((f) => f.id === newFacilityId);

    onSubmit({
      mode,
      oldGuardId,
      newGuard: fallbackGuard,
      changeTime,
      newFacility: targetFac,
      reason: reason || 'Điều phối ca theo yêu cầu vận hành',
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-200">
        <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-white text-sm">Điều Phối & Đổi Ca Nhanh</h3>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700">
            <p className="font-bold text-white">{assignment.facilityName || assignment.shiftName}</p>
            <p className="text-slate-400 mt-0.5">
              Ngày {assignment.date} • {assignment.shiftName} • Hiện tại: {assignment.guardNames.join(', ')}
            </p>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1.5">Hình thức điều phối:</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'full_shift', label: 'Thay toàn ca / Thay người nghỉ' },
                { id: 'partial_evening', label: 'Thay nửa ca / Buổi tối' },
                { id: 'reinforcement', label: 'Thêm người tăng cường' },
                { id: 'transfer', label: 'Điều chuyển cơ sở khác' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id as any)}
                  className={`p-2.5 rounded-xl border text-left font-medium transition-colors ${
                    mode === opt.id
                      ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300'
                      : 'bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {(mode === 'full_shift' || mode === 'partial_evening') && assignment.guardIds.length > 0 && (
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Nhân viên được thay:</label>
              <select
                value={oldGuardId}
                onChange={(e) => setOldGuardId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                {assignment.guardIds.map((gid, i) => (
                  <option key={gid} value={gid}>
                    {assignment.guardNames[i]} ({gid})
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode !== 'transfer' && (
            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                {mode === 'reinforcement' ? 'Nhân viên tăng cường:' : 'Nhân viên nhận thay:'}
              </label>
              <select
                value={newGuardId}
                onChange={(e) => setNewGuardId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              >
                <option value="">-- Chọn nhân viên --</option>
                {guards.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName} ({g.id}) - {g.unit}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 'partial_evening' && (
            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Giờ bắt đầu thay ca (VD: 18:00 buổi tối):
              </label>
              <input
                type="time"
                value={changeTime}
                onChange={(e) => setChangeTime(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                required
              />
              <p className="text-[11px] text-emerald-400 mt-1">
                Hệ thống tự động tách bàn giao lúc {changeTime} và giữ nguyên lịch các ngày khác.
              </p>
            </div>
          )}

          {mode === 'transfer' && (
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Chuyển đến cơ sở:</label>
              <select
                value={newFacilityId}
                onChange={(e) => setNewFacilityId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Lý do điều phối:</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Anh Sơn nghỉ phép, anh Luân thay ca buổi tối..."
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              required
            />
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
              Hủy
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
              Xác Nhận Điều Phối
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CopyScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDate: string;
  onConfirmCopy: (params: {
    sourceDate: string;
    targetStartDate: string;
    daysCount: number;
    keepExceptions: boolean;
  }) => void;
}

export function CopyScheduleModal({
  isOpen,
  onClose,
  currentDate,
  onConfirmCopy,
}: CopyScheduleModalProps) {
  const [sourceDate, setSourceDate] = useState(() => (currentDate ? addDays(currentDate, -1) : ''));
  const [targetStartDate, setTargetStartDate] = useState(currentDate);
  const [daysCount, setDaysCount] = useState(1);
  const [keepExceptions, setKeepExceptions] = useState(false);

  useEffect(() => {
    setSourceDate(addDays(currentDate, -1));
    setTargetStartDate(currentDate);
  }, [currentDate, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmCopy({ sourceDate, targetStartDate, daysCount, keepExceptions });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
        <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Copy className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-white text-sm">Sao Chép Lịch Nhanh</h3>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Lấy lịch mẫu từ ngày:</label>
            <input
              type="date"
              value={sourceDate}
              onChange={(e) => setSourceDate(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Áp dụng từ ngày:</label>
              <input
                type="date"
                value={targetStartDate}
                onChange={(e) => setTargetStartDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Số ngày áp dụng:</label>
              <select
                value={daysCount}
                onChange={(e) => setDaysCount(Number(e.target.value))}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value={1}>1 ngày</option>
                <option value={3}>3 ngày liên tiếp</option>
                <option value={7}>7 ngày (1 tuần)</option>
                <option value={14}>14 ngày (2 tuần)</option>
                <option value={30}>30 ngày (1 tháng)</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={keepExceptions}
              onChange={(e) => setKeepExceptions(e.target.checked)}
              className="mt-0.5 rounded-sm bg-slate-900 border-slate-600 text-emerald-500"
            />
            <div>
              <span className="font-semibold text-white block">Giữ lại các ngoại lệ thay ca của ngày nguồn</span>
              <span className="text-[11px] text-slate-400">
                Nếu bỏ chọn, hệ thống sẽ tự khôi phục theo nhân sự Lịch nền. Không sao chép bàn giao hay lưu trú cũ.
              </span>
            </div>
          </label>

          <div className="pt-2 border-t border-slate-800 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
              Hủy
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
              Sao Chép Lịch
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface StayModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate: string;
  guards: GuardProfile[];
  facilities: Facility[];
  onSaveStay: (record: GuardStayRecord) => void;
}

export function StayModal({
  isOpen,
  onClose,
  defaultDate,
  guards,
  facilities,
  onSaveStay,
}: StayModalProps) {
  const [guardId, setGuardId] = useState(guards[0]?.id || '');
  const [facilityId, setFacilityId] = useState(facilities[0]?.id || '');
  const [date, setDate] = useState(defaultDate);
  const [status, setStatus] = useState<StayStatus>('registered');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setDate(defaultDate);
    if (!guardId && guards[0]) setGuardId(guards[0].id);
    if (!facilityId && facilities[0]) setFacilityId(facilities[0].id);
  }, [defaultDate, guards, facilities, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const g = guards.find((x) => x.id === guardId);
    const f = facilities.find((x) => x.id === facilityId);
    if (!g || !f) return;

    onSaveStay({
      guardId: g.id,
      guardName: g.fullName,
      facilityId: f.id,
      facilityName: f.name,
      date,
      status,
      notes,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
        <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-blue-400" />
            <h3 className="font-bold text-white text-sm">Quản Lý Lưu Trú Tại Cơ Sở</h3>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <p className="text-[11px] text-blue-300 bg-blue-950/40 border border-blue-800/50 p-2.5 rounded-xl">
            Lưu trú tách biệt hoàn toàn với ca trực. Nhân viên lưu trú không bị tính là người đang trực ca.
          </p>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Nhân viên bảo vệ:</label>
            <select
              value={guardId}
              onChange={(e) => setGuardId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              required
            >
              {guards.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.fullName} ({g.id})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Cơ sở lưu trú:</label>
              <select
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Ngày lưu trú:</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Trạng thái lưu trú:</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StayStatus)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="registered">Đăng ký lưu trú</option>
              <option value="staying">Đang lưu trú</option>
              <option value="waiting_next_shift">Lưu trú chờ ca tiếp theo</option>
              <option value="left">Đã rời cơ sở</option>
              <option value="none">Không lưu trú</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Ghi chú:</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Ngủ lại chờ nhận ca sáng mai"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="pt-2 border-t border-slate-800 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
              Hủy
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold">
              Lưu Thông Tin Lưu Trú
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AssignDayModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate: string;
  defaultFacilityId?: string;
  facilities: Facility[];
  shifts: Shift[];
  guards: GuardProfile[];
  onSaveAssignment: (assignment: ShiftAssignment) => void;
}

export function AssignDayModal({
  isOpen,
  onClose,
  defaultDate,
  defaultFacilityId,
  facilities,
  shifts,
  guards,
  onSaveAssignment,
}: AssignDayModalProps) {
  const [facilityId, setFacilityId] = useState(defaultFacilityId || facilities[0]?.id || '');
  const [shiftId, setShiftId] = useState(shifts[0]?.id || 'shift_24h');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('06:00');
  const [selectedGuardIds, setSelectedGuardIds] = useState<string[]>([]);
  const [nextGuardId, setNextGuardId] = useState('');

  useEffect(() => {
    setDate(defaultDate);
    if (defaultFacilityId) setFacilityId(defaultFacilityId);
    const s = shifts.find((x) => x.id === shiftId);
    if (s) {
      setStartTime(s.startTime);
      setEndTime(s.endTime);
    }
  }, [defaultDate, defaultFacilityId, shiftId, shifts, isOpen]);

  if (!isOpen) return null;

  const toggleGuard = (gid: string) => {
    setSelectedGuardIds((prev) =>
      prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fac = facilities.find((f) => f.id === facilityId);
    const shift = shifts.find((s) => s.id === shiftId);
    if (!fac || !shift || selectedGuardIds.length === 0) {
      alert('Vui lòng chọn cơ sở, ca trực và ít nhất 1 nhân viên bảo vệ.');
      return;
    }

    const win = computeShiftWindow(date, startTime, endTime, shift.isOvernight);
    const chosenGuards = guards.filter((g) => selectedGuardIds.includes(g.id));
    const nextG = guards.find((g) => g.id === nextGuardId);

    onSaveAssignment({
      id: `assign_${date}_${fac.id}_${shift.id}_${Date.now().toString(36)}`,
      shiftId: shift.id,
      shiftName: shift.name,
      facilityId: fac.id,
      facilityName: fac.name,
      date,
      endDate: win.endDate,
      startTime,
      endTime,
      isOvernight: win.isOvernight,
      requiredGuards: fac.requiredGuardsPerShift,
      guardIds: chosenGuards.map((g) => g.id),
      guardNames: chosenGuards.map((g) => g.fullName),
      nextGuardIds: nextG ? [nextG.id] : undefined,
      nextGuardNames: nextG ? [nextG.fullName] : undefined,
      supervisorId: 'supervisor',
      supervisorName: 'Chỉ huy Ca Trực',
      status: 'scheduled',
      isConfirmed: true,
    });
    setSelectedGuardIds([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-200">
        <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-white text-sm">Phân Công Lịch Trực Theo Ngày</h3>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Ngày trực:</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Cơ sở trực:</label>
              <select
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} (Định biên: {f.requiredGuardsPerShift})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Ca trực mẫu:</label>
            <select
              value={shiftId}
              onChange={(e) => setShiftId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {shifts
                .filter((s) => s.status === 'active' && s.type !== 'kip_1' && s.type !== 'kip_2')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Giờ bắt đầu:</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Giờ kết thúc:</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1.5">
              Chọn nhân viên bảo vệ ({selectedGuardIds.length} đã chọn):
            </label>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {guards.map((g) => {
                const checked = selectedGuardIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGuard(g.id)}
                    className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between ${
                      checked
                        ? 'bg-emerald-950/60 border-emerald-500 text-white'
                        : 'bg-slate-800/40 border-slate-700 text-slate-300'
                    }`}
                  >
                    <span>
                      <strong className="text-emerald-400 font-mono mr-2">{g.id}</strong>
                      {g.fullName}
                    </span>
                    {checked && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Người trực tiếp theo (dự kiến nhận bàn giao - tùy chọn):
            </label>
            <select
              value={nextGuardId}
              onChange={(e) => setNextGuardId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="">-- Chưa chỉ định --</option>
              {guards.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.fullName} ({g.id})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
              Hủy
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
              Lưu Phân Công
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RotationCycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultAnchorDate: string;
  facilities: Facility[];
  shifts: Shift[];
  guards: GuardProfile[];
  onSaveCycle: (cycle: RotationCycle) => void;
}

export function RotationCycleModal({
  isOpen,
  onClose,
  defaultAnchorDate,
  facilities,
  shifts,
  guards,
  onSaveCycle,
}: RotationCycleModalProps) {
  const activeShifts = shifts.filter((s) => s.status === 'active' && s.type !== 'kip_1' && s.type !== 'kip_2');
  const [facilityId, setFacilityId] = useState(facilities[0]?.id || '');
  const [shiftId, setShiftId] = useState(activeShifts[0]?.id || 'shift_24h');
  const [anchorDate, setAnchorDate] = useState(defaultAnchorDate);
  const [cycleLength, setCycleLength] = useState(2);
  const [slots, setSlots] = useState<RotationCycleSlot[]>([
    { dayOffset: 0, label: 'Ngày 1 chu kỳ', guardIds: [], guardNames: [] },
    { dayOffset: 1, label: 'Ngày 2 chu kỳ', guardIds: [], guardNames: [] },
  ]);

  useEffect(() => {
    setAnchorDate(defaultAnchorDate);
    if (!facilityId && facilities[0]) setFacilityId(facilities[0].id);
  }, [defaultAnchorDate, facilities, isOpen]);

  const handleLengthChange = (len: number) => {
    setCycleLength(len);
    setSlots((prev) => {
      const next: RotationCycleSlot[] = [];
      for (let i = 0; i < len; i++) {
        next.push(
          prev[i] || {
            dayOffset: i,
            label: `Ngày ${i + 1} chu kỳ`,
            guardIds: [],
            guardNames: [],
          }
        );
      }
      return next;
    });
  };

  const toggleSlotGuard = (dayOffset: number, guard: GuardProfile) => {
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.dayOffset !== dayOffset) return slot;
        const exists = slot.guardIds.includes(guard.id);
        const nextIds = exists
          ? slot.guardIds.filter((id) => id !== guard.id)
          : [...slot.guardIds, guard.id];
        const nextNames = guards.filter((g) => nextIds.includes(g.id)).map((g) => g.fullName);
        return { ...slot, guardIds: nextIds, guardNames: nextNames };
      })
    );
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fac = facilities.find((f) => f.id === facilityId);
    const shift = shifts.find((s) => s.id === shiftId) || activeShifts[0];
    if (!fac || !shift) return;

    onSaveCycle({
      id: `rot_${fac.id}`,
      facilityId: fac.id,
      facilityName: fac.name,
      shiftId: shift.id,
      shiftName: shift.name,
      anchorDate: anchorDate || defaultAnchorDate,
      cycleLength,
      slots,
      requiredGuards: fac.requiredGuardsPerShift,
      active: true,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl text-slate-200">
        <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
          <h3 className="font-bold text-white text-sm">Thiết Lập Chu Kỳ Luân Phiên Theo Ngày</h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Cơ sở:</label>
              <select
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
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
              <label className="block text-slate-300 font-semibold mb-1">Ca trực áp dụng:</label>
              <select
                value={shiftId}
                onChange={(e) => setShiftId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                {activeShifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Ngày bắt đầu chu kỳ:</label>
              <input
                type="date"
                value={anchorDate}
                onChange={(e) => setAnchorDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Số ngày trong 1 chu kỳ lặp:</label>
            <select
              value={cycleLength}
              onChange={(e) => handleLengthChange(Number(e.target.value))}
              className="w-full sm:w-48 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {[1, 2, 3, 4, 5, 7].map((n) => (
                <option key={n} value={n}>
                  Chu kỳ {n} ngày
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {slots.map((slot) => (
              <div key={slot.dayOffset} className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-emerald-400">
                    Ngày {slot.dayOffset + 1} của chu kỳ
                  </strong>
                  <span className="text-[11px] text-slate-400">
                    Đã chọn: {slot.guardNames.join(', ') || 'Chưa chọn'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {guards.map((g) => {
                    const active = slot.guardIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleSlotGuard(slot.dayOffset, g)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                          active
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {g.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
              Hủy
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
              Lưu Chu Kỳ Luân Phiên
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
