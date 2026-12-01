export type UserRole = 
  | 'super_admin'        // Quản trị toàn bộ hệ thống
  | 'security_manager'   // Quản lý bảo vệ, ca trực, điểm QR, báo cáo
  | 'shift_supervisor'   // Giám sát ca trực realtime, xử lý cảnh báo
  | 'guard'              // Nhân viên bảo vệ tuần tra, báo cáo
  | 'executive';         // Ban lãnh đạo xem thống kê dashboard

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface GuardProfile {
  id: string; // Mã nhân viên, ví dụ BV-001
  userId: string;
  fullName: string;
  phone: string;
  avatarUrl?: string;
  unit: string; // Tổ / Đội bảo vệ, ví dụ: Tổ 1 - Cổng chính
  position: string; // Chức vụ: Nhân viên, Ca trưởng, v.v.
  status: 'active' | 'on_duty' | 'off_duty' | 'suspended';
  metrics: {
    totalCompleted: number;
    totalLate: number;
    totalMissed: number;
  };
  activeShiftId?: string;
}

export type ShiftType =
  | 'shift_24h'
  | 'day_shift'
  | 'night_shift'
  | 'morning'
  | 'afternoon'
  | 'night'
  | 'reinforcement'
  | 'special'
  | 'kip_1' // Giữ tương thích đọc dữ liệu lịch sử cũ
  | 'kip_2'; // Giữ tương thích đọc dữ liệu lịch sử cũ

export interface Facility {
  id: string;
  name: string;
  address?: string;
  requiredGuardsPerShift: number; // Định biên nhân sự yêu cầu
  defaultShiftId?: string;
  status: 'active' | 'inactive';
}

export interface Shift {
  id: string;
  name: string; // Ví dụ: Ca 24H (06:00 - 06:00), Kíp 1, Kíp 2
  type: ShiftType;
  startTime: string; // "06:00"
  endTime: string;   // "06:00"
  isOvernight?: boolean; // Ca qua ngày (VD: 06:00 -> 06:00 hôm sau, hoặc 22:00 -> 06:00)
  durationHours?: number; // 24, 12, 8...
  requiredGuards?: number; // Định biên nhân sự yêu cầu của ca
  facilityIds?: string[]; // Áp dụng cho cơ sở nào (trống = tất cả)
  isDefault?: boolean;
  routeIds: string[];
  status: 'active' | 'inactive';
}

export type ShiftAssignmentStatus = 'scheduled' | 'in_progress' | 'completed' | 'handed_over';

export type HandoverStatus =
  | 'pending'       // Chờ bàn giao
  | 'in_progress'   // Đang bàn giao
  | 'completed'     // Đã bàn giao
  | 'late'          // Bàn giao trễ
  | 'incomplete';   // Chưa hoàn tất

export type StayStatus =
  | 'none'              // Không lưu trú
  | 'registered'        // Đăng ký lưu trú
  | 'staying'           // Đang lưu trú
  | 'waiting_next_shift'// Lưu trú chờ ca tiếp theo
  | 'left';             // Đã rời cơ sở

export interface HandoverRecord {
  fromGuardId: string;
  fromGuardName: string;
  toGuardId?: string;
  toGuardName?: string;
  expectedTime: string; // ISO hoặc "YYYY-MM-DD HH:mm"
  actualTime?: string;
  status: HandoverStatus;
  notes?: string;
  equipmentStatus?: string; // Tình trạng chìa khóa, bộ đàm, tài sản
  existingIssues?: string;  // Sự cố đang tồn tại nếu có
  confirmedByReceiver?: boolean;
}

export interface ShiftChangeRecord {
  id: string;
  oldGuardId: string;
  oldGuardName: string;
  newGuardId: string;
  newGuardName: string;
  facilityId?: string;
  facilityName?: string;
  date: string;
  changeTime: string; // Giờ thay đổi (VD: "18:00" hoặc "toàn ca")
  changeType: 'full_shift' | 'partial_evening' | 'emergency' | 'transfer' | 'reinforcement' | 'absence';
  reason: string;
  changedBy: string;
  updatedAt: string;
}

export interface GuardStayRecord {
  guardId: string;
  guardName: string;
  facilityId: string;
  facilityName: string;
  date: string; // Ngày lưu trú (VD: tối 02/12)
  status: StayStatus;
  notes?: string;
  registeredBy?: string;
  updatedAt: string;
}

export interface BaseSchedule {
  id: string;
  facilityId: string;
  facilityName: string;
  shiftId: string;
  shiftName: string;
  guardIds: string[];
  guardNames: string[];
  supervisorId?: string;
  supervisorName?: string;
  requiredGuards: number;
  active: boolean;
  updatedAt: string;
}

export interface RotationCycleSlot {
  dayOffset: number; // 0 = Ngày 1 chu kỳ, 1 = Ngày 2 chu kỳ...
  label?: string;    // VD: "Nhóm A", "Nhóm B"
  guardIds: string[];
  guardNames: string[];
}

export interface RotationCycle {
  id: string;
  facilityId: string;
  facilityName: string;
  shiftId: string;
  shiftName: string;
  anchorDate: string; // Ngày mốc bắt đầu chu kỳ (YYYY-MM-DD)
  cycleLength: number; // Số ngày lặp lại (VD: 2, 3, 4...)
  slots: RotationCycleSlot[];
  requiredGuards: number;
  active: boolean;
  updatedAt: string;
}

export type ScheduleCategory =
  | 'rotation'      // Lịch luân phiên thông thường
  | 'adjusted'      // Lịch đã điều chỉnh
  | 'replacement'   // Lịch thay người
  | 'reinforcement' // Lịch tăng cường
  | 'off'           // Lịch nghỉ
  | 'handed_over';  // Lịch bàn giao

export interface ShiftAssignment {
  id: string;
  shiftId: string;
  shiftName: string;
  facilityId?: string;
  facilityName?: string;
  date: string; // Ngày bắt đầu ca: YYYY-MM-DD
  endDate?: string; // Ngày kết thúc ca (quan trọng cho ca 24H / qua ngày)
  startTime?: string; // Giờ bắt đầu thực tế ("06:00")
  endTime?: string;   // Giờ kết thúc thực tế ("06:00" hoặc "18:00")
  isOvernight?: boolean;
  requiredGuards?: number;
  guardIds: string[];
  guardNames: string[];
  nextGuardIds?: string[]; // Người trực tiếp theo (dự kiến nhận bàn giao)
  nextGuardNames?: string[];
  supervisorId: string;
  supervisorName: string;
  status: ShiftAssignmentStatus;
  scheduleCategory?: ScheduleCategory;
  rotationCycleId?: string;
  isConfirmed?: boolean; // Quản lý đã chốt/xác nhận lịch chưa
  isModifiedFromBase?: boolean; // Có thay đổi so với lịch luân phiên/lịch nền không
  baseScheduleId?: string;
  checkInTime?: string;
  checkOutTime?: string;
  checkInMethod?: 'qr' | 'manual';
  handoverNotes?: string;
  handover?: HandoverRecord;
  changeHistory?: ShiftChangeRecord[];
  approvedException?: {
    reason: string;
    approvedBy: string;
    approvedAt: string;
  };
}

export type ChecklistCategory = 
  | 'gate'          // Kiểm tra cổng
  | 'door'          // Kiểm tra cửa phòng
  | 'parking'       // Kiểm tra bãi xe
  | 'hallway'       // Kiểm tra hành lang
  | 'equipment'     // Kiểm tra phòng thiết bị / kỹ thuật
  | 'fire_safety';  // Kiểm tra khu vực nguy cơ cháy nổ / PCCC

export interface ChecklistItem {
  id: string;
  label: string;
  required: boolean;
}

export interface PatrolPoint {
  id: string; // Mã điểm: CP-KHACH-01
  name: string; // Tên điểm: Cổng chính & Tiếp đón
  description?: string;
  area: string; // Khu vực: Tòa nhà A, Khuôn viên phía Tây...
  floor?: string; // Tầng trệt, Tầng 3...
  latitude: number;
  longitude: number;
  allowedRadiusMeters: number; // Mặc định 30m - 50m
  maxGpsAccuracyMeters: number; // Mặc định < 40m
  qrSecretToken: string; // Token định danh bảo mật chống giả mạo
  checklistType: ChecklistCategory;
  customChecklist?: ChecklistItem[];
  status: 'active' | 'locked';
  lastScannedAt?: string;
  lastScannedBy?: string;
}

export interface PatrolRoute {
  id: string; // ROUTE-01
  name: string; // Tuyến vành đai ngoài
  description?: string;
  pointIds: string[]; // Danh sách mã điểm theo thứ tự
  estimatedDurationMinutes: number; // Dự kiến 45 phút
  allowFlexibleOrder: boolean;
}

export interface PatrolSchedule {
  id: string;
  shiftId: string;
  routeId: string;
  timeSlot: string; // "07:00 - 07:45"
  earlyLateToleranceMinutes: number; // 10 phút
}

export type PatrolPointStatus = 
  | 'upcoming'      // Chưa đến hạn
  | 'due_soon'      // Sắp đến hạn (< 15 phút)
  | 'completed'     // Đã hoàn thành
  | 'overdue'       // Quá hạn
  | 'incident'      // Đang có sự cố
  | 'rejected';     // Chưa xác minh được GPS / Bị từ chối

export type VerificationStatus = 
  | 'verified'              // Hợp lệ, đã xác nhận
  | 'rejected_distance'     // Ngoài vùng GPS cho phép
  | 'rejected_accuracy'     // GPS chưa đủ độ chính xác
  | 'rejected_no_shift'     // Chưa được phân công ca trực
  | 'rejected_schedule'     // Chưa đến hoặc quá khung giờ tuần tra
  | 'rejected_route'        // Điểm không thuộc lộ trình được giao
  | 'rejected_invalid_qr'   // Mã QR không hợp lệ hoặc đã bị khóa
  | 'rejected_replay';      // Lượt quét bị trùng hoặc phát lại

export interface PatrolLog {
  id: string;
  eventId: string;
  sessionId?: string;
  pointId: string;
  pointName: string;
  area: string;
  guardId: string; // Mã nhân viên
  guardName: string;
  shiftAssignmentId?: string;
  shiftName?: string;
  serverTimestamp: string;
  clientTimestamp: string;
  clientCoordinates: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
  targetCoordinates: {
    latitude: number;
    longitude: number;
  };
  distanceMeters: number;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  checklistResults: {
    itemLabel: string;
    isOk: boolean;
    note?: string;
  }[];
  overallStatus: 'normal' | 'abnormal';
  notes?: string;
  photoUrls?: string[];
  hasIncidentCreated?: boolean;
  incidentId?: string;
}

export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus = 'open' | 'investigating' | 'resolved' | 'closed';

export interface Incident {
  id: string; // INC-2026-001
  title: string;
  description: string;
  pointId: string;
  pointName: string;
  area: string;
  guardId: string;
  guardName: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  photoUrls: string[];
  assignedTo?: string; // Tên/ID người tiếp nhận
  assignedToName?: string;
  resolutionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertType = 
  | 'point_overdue' 
  | 'unclaimed_shift' 
  | 'route_incomplete' 
  | 'invalid_location' 
  | 'emergency_incident'
  | 'gps_degraded';

export interface Alert {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  severity: AlertSeverity;
  referenceId?: string;
  referenceType?: 'point' | 'shift' | 'incident' | 'guard';
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string; // "EDIT_POINT", "FORCE_END_SHIFT", "APPROVE_EXCEPTION"
  resource: string;
  details: string;
  ipAddress?: string;
  timestamp: string;
}

export interface SystemSettings {
  campusName: string;
  address: string;
  defaultAllowedRadiusMeters: number;
  defaultMaxAccuracyMeters: number;
  defaultScheduleToleranceMinutes: number;
  antiReplayCooldownMinutes: number;
  enableDynamicQr: boolean;
  requireIncidentPhoto: boolean;
}
