import {
  BaseSchedule,
  Facility,
  GuardProfile,
  GuardStayRecord,
  RotationCycle,
  RotationCycleSlot,
  ScheduleCategory,
  Shift,
  ShiftAssignment,
  ShiftChangeRecord,
} from '@/types';

/**
 * Cộng/trừ số ngày cho chuỗi YYYY-MM-DD theo UTC để tránh lệch múi giờ.
 */
export function addDays(dateStr: string, days: number): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr || '';
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toISOString().split('T')[0];
}

/**
 * Tạo mảng các ngày liên tiếp từ startDate.
 */
export function getDateRange(startDate: string, count: number): string[] {
  const dates: string[] = [];
  for (let i = 0; i < count; i++) {
    dates.push(addDays(startDate, i));
  }
  return dates;
}

/**
 * Tính số ngày chênh lệch (targetDate - anchorDate) theo UTC.
 */
export function diffDays(anchorDate: string, targetDate: string): number {
  const [y1, m1, d1] = anchorDate.split('-').map(Number);
  const [y2, m2, d2] = targetDate.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (24 * 60 * 60 * 1000));
}

/**
 * Xác định nhóm nhân sự theo chu kỳ luân phiên tại một ngày bất kỳ.
 */
export function resolveRotationSlotForDate(
  cycle: RotationCycle,
  targetDate: string
): RotationCycleSlot | null {
  if (!cycle.active || cycle.cycleLength <= 0 || cycle.slots.length === 0) {
    return null;
  }
  const diff = diffDays(cycle.anchorDate, targetDate);
  const idx = ((diff % cycle.cycleLength) + cycle.cycleLength) % cycle.cycleLength;
  return cycle.slots.find((s) => s.dayOffset === idx) || cycle.slots[idx % cycle.slots.length] || null;
}

/**
 * Sinh lịch thực tế từ các chu kỳ luân phiên cho danh sách ngày.
 * Ưu tiên tuyệt đối lịch thực tế: nếu ngày & cơ sở đó đã có phân công thì KHÔNG tự động ghi đè.
 */
export function generateAssignmentsFromRotationCycles(params: {
  cycles: RotationCycle[];
  shifts: Shift[];
  targetDates: string[];
  existingAssignments: ShiftAssignment[];
  supervisorId: string;
  supervisorName: string;
}): ShiftAssignment[] {
  const { cycles, shifts, targetDates, existingAssignments, supervisorId, supervisorName } = params;
  const created: ShiftAssignment[] = [];

  for (const targetDate of targetDates) {
    for (const cycle of cycles) {
      if (!cycle.active) continue;

      // Đã có lịch thực tế tại cơ sở này trong ngày này -> Không ghi đè
      const hasActual = existingAssignments.some(
        (a) => a.date === targetDate && a.facilityId === cycle.facilityId
      );
      if (hasActual) continue;

      const slot = resolveRotationSlotForDate(cycle, targetDate);
      if (!slot || slot.guardIds.length === 0) continue;

      const shift = shifts.find((s) => s.id === cycle.shiftId);
      const startTime = shift?.startTime || '06:00';
      const endTime = shift?.endTime || '06:00';
      const win = computeShiftWindow(targetDate, startTime, endTime, shift?.isOvernight);

      created.push({
        id: `assign_${targetDate}_${cycle.facilityId}_${cycle.shiftId}_rot`,
        shiftId: cycle.shiftId,
        shiftName: cycle.shiftName,
        facilityId: cycle.facilityId,
        facilityName: cycle.facilityName,
        date: targetDate,
        endDate: win.endDate,
        startTime,
        endTime,
        isOvernight: win.isOvernight,
        requiredGuards: cycle.requiredGuards,
        guardIds: [...slot.guardIds],
        guardNames: [...slot.guardNames],
        supervisorId,
        supervisorName,
        status: 'scheduled',
        scheduleCategory: 'rotation',
        rotationCycleId: cycle.id,
        isConfirmed: true,
        isModifiedFromBase: false,
      });
    }
  }

  return created;
}

/**
 * Nhãn phân loại trạng thái lịch trực (phân biệt luân phiên, điều chỉnh, thay người, tăng cường, bàn giao).
 */
export function getScheduleCategoryLabel(a: ShiftAssignment): {
  category: ScheduleCategory;
  label: string;
} {
  if (a.status === 'handed_over') {
    return { category: 'handed_over', label: 'Đã bàn giao' };
  }
  if (a.scheduleCategory === 'replacement') {
    return { category: 'replacement', label: 'Thay người' };
  }
  if (a.scheduleCategory === 'reinforcement') {
    return { category: 'reinforcement', label: 'Tăng cường' };
  }
  if (a.scheduleCategory === 'off') {
    return { category: 'off', label: 'Nghỉ ca' };
  }
  if (a.scheduleCategory === 'adjusted' || a.isModifiedFromBase) {
    return { category: 'adjusted', label: 'Đã điều chỉnh' };
  }
  return { category: 'rotation', label: 'Lịch luân phiên' };
}

/**
 * Tính toán chính xác khung thời gian bắt đầu và kết thúc của ca (hỗ trợ Ca 24H / qua ngày).
 */
export function computeShiftWindow(
  date: string,
  startTime = '06:00',
  endTime = '06:00',
  explicitOvernight?: boolean
): {
  startDate: string;
  endDate: string;
  isOvernight: boolean;
  startMs: number;
  endMs: number;
} {
  const isOvernight =
    explicitOvernight !== undefined ? explicitOvernight : endTime <= startTime;
  const endDate = isOvernight ? addDays(date, 1) : date;

  const startMs = new Date(`${date}T${startTime}:00`).getTime();
  const endMs = new Date(`${endDate}T${endTime}:00`).getTime();

  return {
    startDate: date,
    endDate,
    isOvernight,
    startMs,
    endMs,
  };
}

/**
 * Lấy thông tin khung giờ đầy đủ từ 1 ShiftAssignment (tương thích ngược bản ghi cũ).
 */
export function getAssignmentWindow(
  assignment: ShiftAssignment,
  shifts: Shift[] = []
): {
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  startMs: number;
  endMs: number;
} {
  const shift = shifts.find((s) => s.id === assignment.shiftId);
  const startTime = assignment.startTime || shift?.startTime || '06:00';
  const endTime = assignment.endTime || shift?.endTime || '06:00';
  const explicitOvernight =
    assignment.isOvernight !== undefined
      ? assignment.isOvernight
      : shift?.isOvernight;

  const win = computeShiftWindow(assignment.date, startTime, endTime, explicitOvernight);
  return {
    ...win,
    startDate: assignment.date,
    endDate: assignment.endDate || win.endDate,
    startTime,
    endTime,
  };
}

/**
 * Kiểm tra xem 1 ca có đang hiệu lực tại thời điểm `nowMs` hay không (không reset lúc 00:00).
 */
export function isAssignmentCoveringTimestamp(
  assignment: ShiftAssignment,
  nowMs: number,
  shifts: Shift[] = []
): boolean {
  if (assignment.status === 'handed_over' || assignment.status === 'completed') {
    return false;
  }
  if (assignment.status === 'in_progress') {
    return true;
  }
  const win = getAssignmentWindow(assignment, shifts);
  // Cho phép nhận ca sớm trước 30 phút
  return nowMs >= win.startMs - 30 * 60 * 1000 && nowMs <= win.endMs;
}

export interface ScheduleAlertItem {
  id: string;
  severity: 'warning' | 'critical' | 'info';
  type:
    | 'overlap'
    | 'understaffed'
    | 'not_checked_in'
    | 'overdue_handover'
    | 'unconfirmed_change'
    | 'missing_receiver';
  title: string;
  message: string;
  facilityId?: string;
  assignmentId?: string;
  guardId?: string;
}

/**
 * Kiểm tra tự động các rủi ro lịch trực của một ngày hoặc danh sách phân công.
 */
export function detectScheduleIssues(
  assignments: ShiftAssignment[],
  facilities: Facility[],
  shifts: Shift[],
  targetDate: string,
  nowMs: number = Date.now()
): ScheduleAlertItem[] {
  const alerts: ScheduleAlertItem[] = [];
  const dayAssignments = assignments.filter((a) => a.date === targetDate);

  // 1. Kiểm tra trùng lịch nhân viên (1 người trực 2 cơ sở / 2 ca giao nhau)
  const activePool = assignments.filter(
    (a) =>
      a.status !== 'handed_over' &&
      (a.date === targetDate || a.date === addDays(targetDate, -1) || a.date === addDays(targetDate, 1))
  );

  const byGuard = new Map<string, { assignment: ShiftAssignment; startMs: number; endMs: number }[]>();
  for (const a of activePool) {
    const win = getAssignmentWindow(a, shifts);
    for (const gid of a.guardIds) {
      if (!byGuard.has(gid)) byGuard.set(gid, []);
      byGuard.get(gid)!.push({ assignment: a, startMs: win.startMs, endMs: win.endMs });
    }
  }

  byGuard.forEach((entries, gid) => {
    if (entries.length < 2) return;
    entries.sort((x, y) => x.startMs - y.startMs);
    for (let i = 0; i < entries.length - 1; i++) {
      const cur = entries[i];
      const next = entries[i + 1];
      // Giao nhau thực sự (cho phép chạm mốc bàn giao: cur.endMs === next.startMs không phải trùng)
      if (cur.endMs > next.startMs && (cur.assignment.date === targetDate || next.assignment.date === targetDate)) {
        const idx = cur.assignment.guardIds.indexOf(gid);
        const gName = idx >= 0 ? cur.assignment.guardNames[idx] : gid;
        alerts.push({
          id: `overlap_${gid}_${cur.assignment.id}_${next.assignment.id}`,
          severity: 'critical',
          type: 'overlap',
          title: 'Trùng lịch trực nhân sự',
          message: `${gName} đang bị phân công trùng giờ giữa ${cur.assignment.facilityName || cur.assignment.shiftName} và ${next.assignment.facilityName || next.assignment.shiftName}.`,
          guardId: gid,
          assignmentId: next.assignment.id,
        });
      }
    }
  });

  // 2. Kiểm tra định biên từng cơ sở trong ngày
  const activeFacilities = facilities.filter((f) => f.status === 'active');
  for (const fac of activeFacilities) {
    const facAssigns = dayAssignments.filter((a) => a.facilityId === fac.id);
    if (facAssigns.length === 0) {
      alerts.push({
        id: `understaffed_empty_${fac.id}_${targetDate}`,
        severity: 'warning',
        type: 'understaffed',
        title: `Cơ sở chưa có lịch trực: ${fac.name}`,
        message: `Cần ${fac.requiredGuardsPerShift} bảo vệ nhưng hiện chưa phân công nhân sự cho ngày ${targetDate}.`,
        facilityId: fac.id,
      });
      continue;
    }

    for (const a of facAssigns) {
      const required = a.requiredGuards ?? fac.requiredGuardsPerShift ?? 1;
      if (a.guardIds.length < required) {
        alerts.push({
          id: `understaffed_${a.id}`,
          severity: 'warning',
          type: 'understaffed',
          title: `Thiếu định biên tại ${fac.name}`,
          message: `${a.shiftName}: Yêu cầu ${required} bảo vệ, hiện mới có ${a.guardIds.length} người.`,
          facilityId: fac.id,
          assignmentId: a.id,
        });
      }
    }
  }

  // 3. Kiểm tra ca chưa nhận, quá giờ chưa bàn giao, lịch sửa chưa xác nhận
  for (const a of dayAssignments) {
    const win = getAssignmentWindow(a, shifts);
    if (a.status === 'scheduled' && nowMs > win.startMs + 15 * 60 * 1000 && nowMs < win.endMs) {
      alerts.push({
        id: `not_checked_in_${a.id}`,
        severity: 'warning',
        type: 'not_checked_in',
        title: `Chưa nhận ca tại ${a.facilityName || a.shiftName}`,
        message: `${a.guardNames.join(', ') || 'Nhân viên'} chưa bấm nhận ca (bắt đầu lúc ${win.startTime}).`,
        facilityId: a.facilityId,
        assignmentId: a.id,
      });
    }

    if ((a.status === 'in_progress' || a.status === 'scheduled') && nowMs > win.endMs + 15 * 60 * 1000) {
      alerts.push({
        id: `overdue_handover_${a.id}`,
        severity: 'critical',
        type: 'overdue_handover',
        title: `Quá giờ chưa bàn giao: ${a.facilityName || a.shiftName}`,
        message: `Ca kết thúc lúc ${win.endTime} (${win.endDate}) nhưng chưa hoàn tất bàn giao ca.`,
        facilityId: a.facilityId,
        assignmentId: a.id,
      });
    }

    if (a.isModifiedFromBase && !a.isConfirmed) {
      alerts.push({
        id: `unconfirmed_${a.id}`,
        severity: 'info',
        type: 'unconfirmed_change',
        title: `Lịch điều chỉnh chưa chốt: ${a.facilityName || a.shiftName}`,
        message: `Ca trực ngày ${a.date} đã có thay đổi nhân sự nhưng chưa được xác nhận chốt lịch.`,
        facilityId: a.facilityId,
        assignmentId: a.id,
      });
    }
  }

  return alerts;
}

/**
 * Tạo lịch thực tế cho 1 ngày từ Lịch nền (BaseSchedule), không ghi đè các phân công đã có của ngày đó.
 */
export function buildAssignmentsFromBaseSchedules(
  baseSchedules: BaseSchedule[],
  shifts: Shift[],
  targetDate: string,
  existingAssignments: ShiftAssignment[],
  supervisorId: string,
  supervisorName: string
): ShiftAssignment[] {
  const activeBases = baseSchedules.filter((b) => b.active);
  const created: ShiftAssignment[] = [];

  for (const base of activeBases) {
    const alreadyExists = existingAssignments.some(
      (a) =>
        a.date === targetDate &&
        a.facilityId === base.facilityId &&
        a.shiftId === base.shiftId
    );
    if (alreadyExists) continue;

    const shift = shifts.find((s) => s.id === base.shiftId);
    const startTime = shift?.startTime || '06:00';
    const endTime = shift?.endTime || '06:00';
    const win = computeShiftWindow(targetDate, startTime, endTime, shift?.isOvernight);

    created.push({
      id: `assign_${targetDate}_${base.facilityId}_${base.shiftId}`,
      shiftId: base.shiftId,
      shiftName: base.shiftName,
      facilityId: base.facilityId,
      facilityName: base.facilityName,
      date: targetDate,
      endDate: win.endDate,
      startTime,
      endTime,
      isOvernight: win.isOvernight,
      requiredGuards: base.requiredGuards,
      guardIds: [...base.guardIds],
      guardNames: [...base.guardNames],
      supervisorId: base.supervisorId || supervisorId,
      supervisorName: base.supervisorName || supervisorName,
      status: 'scheduled',
      isConfirmed: true,
      isModifiedFromBase: false,
      baseScheduleId: base.id,
    });
  }

  return created;
}

/**
 * Sao chép lịch từ ngày nguồn sang danh sách ngày đích.
 * Tuyệt đối không sao chép checkInTime, checkOutTime, bàn giao cũ hoặc lưu trú cũ.
 */
export function cloneAssignmentsToDates(params: {
  sourceDate: string;
  targetDates: string[];
  allAssignments: ShiftAssignment[];
  baseSchedules: BaseSchedule[];
  shifts: Shift[];
  keepExceptions: boolean;
}): ShiftAssignment[] {
  const { sourceDate, targetDates, allAssignments, baseSchedules, shifts, keepExceptions } = params;

  const sourceList = allAssignments.filter((a) => a.date === sourceDate);
  const result: ShiftAssignment[] = [];

  for (const targetDate of targetDates) {
    if (targetDate === sourceDate) continue;

    for (const src of sourceList) {
      // Nếu bỏ qua các ngoại lệ thay ca (ví dụ ca cắt nửa buổi do thay tối)
      if (!keepExceptions && src.isModifiedFromBase && src.changeHistory?.some((c) => c.changeType === 'partial_evening')) {
        continue;
      }

      const base = src.baseScheduleId
        ? baseSchedules.find((b) => b.id === src.baseScheduleId)
        : baseSchedules.find((b) => b.facilityId === src.facilityId && b.shiftId === src.shiftId);

      const useBaseGuards = !keepExceptions && base;
      const shift = shifts.find((s) => s.id === src.shiftId);
      const startTime = useBaseGuards ? (shift?.startTime || '06:00') : (src.startTime || shift?.startTime || '06:00');
      const endTime = useBaseGuards ? (shift?.endTime || '06:00') : (src.endTime || shift?.endTime || '06:00');
      const win = computeShiftWindow(targetDate, startTime, endTime, src.isOvernight ?? shift?.isOvernight);

      result.push({
        id: `assign_${targetDate}_${src.facilityId || 'FAC'}_${src.shiftId}_${Math.random().toString(36).slice(2, 6)}`,
        shiftId: src.shiftId,
        shiftName: src.shiftName,
        facilityId: src.facilityId,
        facilityName: src.facilityName,
        date: targetDate,
        endDate: win.endDate,
        startTime,
        endTime,
        isOvernight: win.isOvernight,
        requiredGuards: src.requiredGuards,
        guardIds: useBaseGuards ? [...base!.guardIds] : [...src.guardIds],
        guardNames: useBaseGuards ? [...base!.guardNames] : [...src.guardNames],
        supervisorId: src.supervisorId,
        supervisorName: src.supervisorName,
        status: 'scheduled',
        isConfirmed: false,
        isModifiedFromBase: keepExceptions ? Boolean(src.isModifiedFromBase) : false,
        baseScheduleId: src.baseScheduleId,
        // Không sao chép checkInTime, checkOutTime, handover, changeHistory cũ
      });
    }
  }

  return result;
}

/**
 * Nghiệp vụ điều phối thay ca / đổi người / tăng cường / chuyển cơ sở.
 * Bảo toàn lịch các ngày khác và lưu lịch sử thay đổi.
 */
export function applyShiftDispatch(params: {
  targetAssignment: ShiftAssignment;
  mode: 'full_shift' | 'partial_evening' | 'reinforcement' | 'transfer';
  oldGuardId: string;
  newGuard: GuardProfile;
  changeTime?: string; // Dùng cho thay một phần ca (VD "18:00")
  newFacility?: Facility; // Dùng cho điều chuyển cơ sở
  reason: string;
  actorName: string;
  shifts: Shift[];
}): {
  updatedAssignment: ShiftAssignment;
  createdSplitAssignment?: ShiftAssignment;
} {
  const {
    targetAssignment,
    mode,
    oldGuardId,
    newGuard,
    changeTime = '18:00',
    newFacility,
    reason,
    actorName,
    shifts,
  } = params;

  const oldIdx = targetAssignment.guardIds.indexOf(oldGuardId);
  const oldGuardName = oldIdx >= 0 ? targetAssignment.guardNames[oldIdx] : oldGuardId;
  const nowIso = new Date().toISOString();

  const changeLog: ShiftChangeRecord = {
    id: `CHG-${Date.now().toString(36).toUpperCase()}`,
    oldGuardId,
    oldGuardName,
    newGuardId: newGuard.id,
    newGuardName: newGuard.fullName,
    facilityId: newFacility?.id || targetAssignment.facilityId,
    facilityName: newFacility?.name || targetAssignment.facilityName,
    date: targetAssignment.date,
    changeTime: mode === 'partial_evening' ? changeTime : 'Toàn ca',
    changeType: mode,
    reason: reason || 'Điều phối thay ca theo thực tế',
    changedBy: actorName,
    updatedAt: nowIso,
  };

  const existingHistory = targetAssignment.changeHistory || [];

  // Trường hợp 1: Thay toàn ca (hoặc thay người nghỉ)
  if (mode === 'full_shift') {
    const nextIds = [...targetAssignment.guardIds];
    const nextNames = [...targetAssignment.guardNames];
    if (oldIdx >= 0) {
      nextIds[oldIdx] = newGuard.id;
      nextNames[oldIdx] = newGuard.fullName;
    } else {
      nextIds.push(newGuard.id);
      nextNames.push(newGuard.fullName);
    }

    return {
      updatedAssignment: {
        ...targetAssignment,
        guardIds: nextIds,
        guardNames: nextNames,
        scheduleCategory: 'replacement',
        isModifiedFromBase: true,
        isConfirmed: true,
        changeHistory: [changeLog, ...existingHistory],
      },
    };
  }

  // Trường hợp 2: Tăng cường thêm người vào ca hiện tại
  if (mode === 'reinforcement') {
    const alreadyIn = targetAssignment.guardIds.includes(newGuard.id);
    const nextIds = alreadyIn ? targetAssignment.guardIds : [...targetAssignment.guardIds, newGuard.id];
    const nextNames = alreadyIn ? targetAssignment.guardNames : [...targetAssignment.guardNames, newGuard.fullName];

    return {
      updatedAssignment: {
        ...targetAssignment,
        guardIds: nextIds,
        guardNames: nextNames,
        scheduleCategory: 'reinforcement',
        isModifiedFromBase: true,
        isConfirmed: true,
        changeHistory: [changeLog, ...existingHistory],
      },
    };
  }

  // Trường hợp 3: Điều chuyển sang cơ sở khác
  if (mode === 'transfer' && newFacility) {
    return {
      updatedAssignment: {
        ...targetAssignment,
        facilityId: newFacility.id,
        facilityName: newFacility.name,
        scheduleCategory: 'adjusted',
        isModifiedFromBase: true,
        isConfirmed: true,
        changeHistory: [changeLog, ...existingHistory],
      },
    };
  }

  // Trường hợp 4: Thay một phần ca / Thay vào buổi tối (VD 06:00->18:00 người cũ, 18:00->06:00 hôm sau người mới)
  const win = getAssignmentWindow(targetAssignment, shifts);
  const originalEndTime = win.endTime;
  const originalEndDate = win.endDate;

  const updatedAssignment: ShiftAssignment = {
    ...targetAssignment,
    endTime: changeTime,
    endDate: changeTime <= win.startTime ? addDays(targetAssignment.date, 1) : targetAssignment.date,
    isOvernight: changeTime <= win.startTime,
    nextGuardIds: [newGuard.id],
    nextGuardNames: [newGuard.fullName],
    scheduleCategory: 'replacement',
    isModifiedFromBase: true,
    isConfirmed: true,
    handover: {
      fromGuardId: oldGuardId,
      fromGuardName: oldGuardName,
      toGuardId: newGuard.id,
      toGuardName: newGuard.fullName,
      expectedTime: `${changeTime <= win.startTime ? addDays(targetAssignment.date, 1) : targetAssignment.date} ${changeTime}`,
      status: 'pending',
      notes: `Bàn giao đổi ca buổi tối: ${reason}`,
    },
    changeHistory: [changeLog, ...existingHistory],
  };

  const splitStartDate = changeTime <= win.startTime ? addDays(targetAssignment.date, 1) : targetAssignment.date;
  const splitIsOvernight = originalEndTime <= changeTime || originalEndDate > splitStartDate;

  const createdSplitAssignment: ShiftAssignment = {
    id: `assign_${splitStartDate}_${targetAssignment.facilityId || 'FAC'}_split_${Date.now().toString(36)}`,
    shiftId: targetAssignment.shiftId,
    shiftName: `${targetAssignment.shiftName} (Thay người từ ${changeTime})`,
    facilityId: targetAssignment.facilityId,
    facilityName: targetAssignment.facilityName,
    date: splitStartDate,
    endDate: originalEndDate,
    startTime: changeTime,
    endTime: originalEndTime,
    isOvernight: splitIsOvernight,
    requiredGuards: 1,
    guardIds: [newGuard.id],
    guardNames: [newGuard.fullName],
    supervisorId: targetAssignment.supervisorId,
    supervisorName: targetAssignment.supervisorName,
    status: 'scheduled',
    scheduleCategory: 'replacement',
    isConfirmed: true,
    isModifiedFromBase: true,
    baseScheduleId: targetAssignment.baseScheduleId,
    changeHistory: [changeLog],
  };

  return { updatedAssignment, createdSplitAssignment };
}

/**
 * Lấy nhãn tiếng Việt cho trạng thái lưu trú (tách biệt hoàn toàn với trạng thái trực).
 */
export function getStayStatusLabel(status: GuardStayRecord['status']): string {
  switch (status) {
    case 'registered':
      return 'Đăng ký lưu trú';
    case 'staying':
      return 'Đang lưu trú tại cơ sở';
    case 'waiting_next_shift':
      return 'Lưu trú chờ ca tiếp theo';
    case 'left':
      return 'Đã rời cơ sở';
    default:
      return 'Không lưu trú';
  }
}
