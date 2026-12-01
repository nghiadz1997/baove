import {
  User,
  GuardProfile,
  Facility,
  Shift,
  BaseSchedule,
  ShiftAssignment,
  PatrolPoint,
  PatrolRoute,
  PatrolSchedule,
  PatrolLog,
  Incident,
  Alert,
  SystemSettings,
} from '@/types';

// Đã xóa toàn bộ dữ liệu mẫu để vận hành dữ liệu thật 100%
export const SEED_USERS: User[] = [];
export const SEED_GUARDS: GuardProfile[] = [];
export const SEED_BASE_SCHEDULES: BaseSchedule[] = [];
export const SEED_FACILITIES: Facility[] = [];
export const SEED_SHIFTS: Shift[] = [];
export const SEED_ASSIGNMENTS: ShiftAssignment[] = [];
export const SEED_POINTS: PatrolPoint[] = [];
export const SEED_ROUTES: PatrolRoute[] = [];
export const SEED_SCHEDULES: PatrolSchedule[] = [];
export const SEED_INCIDENTS: Incident[] = [];
export const SEED_ALERTS: Alert[] = [];
export const SEED_LOGS: PatrolLog[] = [];

export const SEED_SETTINGS: SystemSettings = {
  campusName: 'Trường Cao Đẳng Bách Khoa Nam Sài Gòn',
  address: '47 Cao Lỗ, Phường 4, Quận 8, TP. Hồ Chí Minh',
  defaultAllowedRadiusMeters: 35,
  defaultMaxAccuracyMeters: 45,
  defaultScheduleToleranceMinutes: 15,
  antiReplayCooldownMinutes: 5,
  enableDynamicQr: false,
  requireIncidentPhoto: true,
};
