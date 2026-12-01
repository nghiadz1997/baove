import {
  collection,
  doc,
  setDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  limit,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  User,
  GuardProfile,
  Facility,
  Shift,
  BaseSchedule,
  RotationCycle,
  ShiftAssignment,
  GuardStayRecord,
  PatrolPoint,
  PatrolRoute,
  PatrolSchedule,
  PatrolLog,
  Incident,
  Alert,
  AuditLog,
  SystemSettings,
  VerificationStatus,
  IncidentSeverity,
} from '@/types';
import {
  SEED_USERS,
  SEED_GUARDS,
  SEED_FACILITIES,
  SEED_SHIFTS,
  SEED_BASE_SCHEDULES,
  SEED_ASSIGNMENTS,
  SEED_POINTS,
  SEED_ROUTES,
  SEED_SCHEDULES,
  SEED_INCIDENTS,
  SEED_ALERTS,
  SEED_LOGS,
  SEED_SETTINGS,
} from './seedData';
import { verifyGpsCheckpoint } from '../geo/haversine';
import { isAssignmentCoveringTimestamp } from './shiftEngine';

const STORAGE_KEYS = {
  USERS: 'patrol_users_v3',
  GUARDS: 'patrol_guards_v3',
  FACILITIES: 'patrol_facilities_v3',
  SHIFTS: 'patrol_shifts_v3',
  BASE_SCHEDULES: 'patrol_base_schedules_v3',
  ROTATION_CYCLES: 'patrol_rotation_cycles_v3',
  ASSIGNMENTS: 'patrol_assignments_v3',
  STAYS: 'patrol_stays_v3',
  POINTS: 'patrol_points_v3',
  ROUTES: 'patrol_routes_v3',
  SCHEDULES: 'patrol_schedules_v3',
  LOGS: 'patrol_logs_v3',
  INCIDENTS: 'patrol_incidents_v3',
  ALERTS: 'patrol_alerts_v3',
  AUDIT: 'patrol_audit_v3',
  SETTINGS: 'patrol_settings_v3',
};

type Listener<T> = (data: T) => void;

class DataService {
  private listeners: Map<string, Set<Listener<any>>> = new Map();

  constructor() {
    if (typeof window !== 'undefined') {
      // Xóa sạch bộ nhớ đệm dữ liệu mẫu cũ (v1, v2)
      try {
        Object.keys(localStorage).forEach((key) => {
          if (key.startsWith('patrol_') && (key.includes('_v1') || key.includes('_v2'))) {
            localStorage.removeItem(key);
          }
        });
      } catch (e) {
        // ignore
      }
    }
  }

  private getStorageItem<T>(key: string, defaultValue: T): T {
    if (typeof window === 'undefined') return defaultValue;
    try {
      const item = localStorage.getItem(key);
      if (!item) {
        localStorage.setItem(key, JSON.stringify(defaultValue));
        return defaultValue;
      }
      return JSON.parse(item) as T;
    } catch {
      return defaultValue;
    }
  }

  private setStorageItem<T>(key: string, value: T): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
      this.notifyListeners(key, value);
    } catch (e) {
      console.error('Storage write error:', e);
    }
  }

  private normalizeKey(key: string): string {
    if (key.includes('users')) return STORAGE_KEYS.USERS;
    if (key.includes('guards')) return STORAGE_KEYS.GUARDS;
    if (key.includes('facilities')) return STORAGE_KEYS.FACILITIES;
    if (key.includes('base_schedules')) return STORAGE_KEYS.BASE_SCHEDULES;
    if (key.includes('rotation_cycles')) return STORAGE_KEYS.ROTATION_CYCLES;
    if (key.includes('stays')) return STORAGE_KEYS.STAYS;
    if (key.includes('shifts')) return STORAGE_KEYS.SHIFTS;
    if (key.includes('assignments')) return STORAGE_KEYS.ASSIGNMENTS;
    if (key.includes('points')) return STORAGE_KEYS.POINTS;
    if (key.includes('routes')) return STORAGE_KEYS.ROUTES;
    if (key.includes('schedules')) return STORAGE_KEYS.SCHEDULES;
    if (key.includes('logs')) return STORAGE_KEYS.LOGS;
    if (key.includes('incidents')) return STORAGE_KEYS.INCIDENTS;
    if (key.includes('alerts')) return STORAGE_KEYS.ALERTS;
    if (key.includes('settings')) return STORAGE_KEYS.SETTINGS;
    return key;
  }

  public subscribe<T>(key: string, callback: Listener<T>): () => void {
    const normKey = this.normalizeKey(key);
    if (!this.listeners.has(normKey)) {
      this.listeners.set(normKey, new Set());
    }
    this.listeners.get(normKey)!.add(callback);

    const current = this.getStorageItem<T>(normKey, this.getDefaultForKey(normKey));
    callback(current);

    // Kích hoạt Firebase Firestore Realtime listener nếu khả dụng
    if (typeof window !== 'undefined' && db) {
      try {
        const collectionName = this.mapStorageKeyToCollection(normKey);
        if (collectionName) {
          const q = query(collection(db, collectionName), limit(100));
          const unsubscribeFirestore = onSnapshot(
            q,
            (snapshot) => {
              const firestoreData: any[] = [];
              snapshot.forEach((d) => firestoreData.push(d.data()));
              if (firestoreData.length > 0 || !snapshot.metadata.fromCache) {
                this.setStorageItem(normKey, firestoreData);
              }
            },
            (err) => {
              console.warn(`[Firestore] Lỗi đọc ${collectionName}:`, err.code || err.message);
            }
          );

          return () => {
            unsubscribeFirestore();
            this.listeners.get(normKey)?.delete(callback);
          };
        }
      } catch (e) {}
    }

    return () => {
      this.listeners.get(normKey)?.delete(callback);
    };
  }

  private mapStorageKeyToCollection(key: string): string | null {
    switch (key) {
      case STORAGE_KEYS.USERS: return 'users';
      case STORAGE_KEYS.GUARDS: return 'guards';
      case STORAGE_KEYS.FACILITIES: return 'facilities';
      case STORAGE_KEYS.BASE_SCHEDULES: return 'baseSchedules';
      case STORAGE_KEYS.ROTATION_CYCLES: return 'rotationCycles';
      case STORAGE_KEYS.STAYS: return 'guardStays';
      case STORAGE_KEYS.SHIFTS: return 'shifts';
      case STORAGE_KEYS.ASSIGNMENTS: return 'shiftAssignments';
      case STORAGE_KEYS.POINTS: return 'patrolPoints';
      case STORAGE_KEYS.ROUTES: return 'patrolRoutes';
      case STORAGE_KEYS.LOGS: return 'patrolLogs';
      case STORAGE_KEYS.INCIDENTS: return 'incidents';
      case STORAGE_KEYS.ALERTS: return 'alerts';
      default: return null;
    }
  }

  private notifyListeners(key: string, data: any) {
    const list = this.listeners.get(key);
    if (list) {
      list.forEach((cb) => cb(data));
    }
  }

  private getDefaultForKey(key: string): any {
    switch (key) {
      case STORAGE_KEYS.USERS: return SEED_USERS;
      case STORAGE_KEYS.GUARDS: return SEED_GUARDS;
      case STORAGE_KEYS.FACILITIES: return SEED_FACILITIES;
      case STORAGE_KEYS.BASE_SCHEDULES: return SEED_BASE_SCHEDULES;
      case STORAGE_KEYS.ROTATION_CYCLES: return [];
      case STORAGE_KEYS.STAYS: return [];
      case STORAGE_KEYS.SHIFTS: return SEED_SHIFTS;
      case STORAGE_KEYS.ASSIGNMENTS: return SEED_ASSIGNMENTS;
      case STORAGE_KEYS.POINTS: return SEED_POINTS;
      case STORAGE_KEYS.ROUTES: return SEED_ROUTES;
      case STORAGE_KEYS.SCHEDULES: return SEED_SCHEDULES;
      case STORAGE_KEYS.LOGS: return SEED_LOGS;
      case STORAGE_KEYS.INCIDENTS: return SEED_INCIDENTS;
      case STORAGE_KEYS.ALERTS: return SEED_ALERTS;
      case STORAGE_KEYS.AUDIT: return [];
      case STORAGE_KEYS.SETTINGS: return SEED_SETTINGS;
      default: return null;
    }
  }

  // --- USERS & GUARDS ---
  public getUsers(): User[] {
    return this.getStorageItem<User[]>(STORAGE_KEYS.USERS, SEED_USERS);
  }

  public saveUser(user: User): void {
    const list = this.getUsers();
    const idx = list.findIndex((u) => u.id === user.id || u.email === user.email);
    if (idx >= 0) {
      list[idx] = user;
    } else {
      list.push(user);
    }
    this.setStorageItem(STORAGE_KEYS.USERS, list);

    // Sync to Firestore
    if (db) {
      try {
        setDoc(doc(db, 'users', user.id), user, { merge: true }).catch(() => {});
      } catch (e) {}
    }
  }

  public getGuards(): GuardProfile[] {
    return this.getStorageItem<GuardProfile[]>(STORAGE_KEYS.GUARDS, SEED_GUARDS);
  }

  public saveGuard(guard: GuardProfile): void {
    const list = this.getGuards();
    const idx = list.findIndex((g) => g.id === guard.id || g.userId === guard.userId);
    if (idx >= 0) {
      list[idx] = guard;
    } else {
      list.push(guard);
    }
    this.setStorageItem(STORAGE_KEYS.GUARDS, list);

    // Sync to Firestore
    if (db) {
      try {
        setDoc(doc(db, 'guards', guard.id), guard, { merge: true }).catch(() => {});
      } catch (e) {}
    }
  }

  public getGuardByUserId(userId: string): GuardProfile | undefined {
    return this.getGuards().find((g) => g.userId === userId);
  }

  public getGuardById(guardId: string): GuardProfile | undefined {
    return this.getGuards().find((g) => g.id === guardId);
  }

  public deleteUser(userId: string): void {
    const users = this.getUsers().filter((u) => u.id !== userId);
    this.setStorageItem(STORAGE_KEYS.USERS, users);

    const relatedGuards = this.getGuards().filter((g) => g.userId === userId);
    if (relatedGuards.length > 0) {
      const remainingGuards = this.getGuards().filter((g) => g.userId !== userId);
      this.setStorageItem(STORAGE_KEYS.GUARDS, remainingGuards);
      if (db) {
        relatedGuards.forEach((g) => {
          deleteDoc(doc(db, 'guards', g.id)).catch(() => {});
        });
      }
    }

    if (db) {
      deleteDoc(doc(db, 'users', userId)).catch(() => {});
    }
  }

  public deleteGuard(guardId: string): void {
    const remaining = this.getGuards().filter((g) => g.id !== guardId);
    this.setStorageItem(STORAGE_KEYS.GUARDS, remaining);
    if (db) {
      deleteDoc(doc(db, 'guards', guardId)).catch(() => {});
    }
  }

  // --- FACILITIES ---
  public getFacilities(): Facility[] {
    return this.getStorageItem<Facility[]>(STORAGE_KEYS.FACILITIES, SEED_FACILITIES);
  }

  public saveFacility(facility: Facility): void {
    const list = this.getFacilities();
    const idx = list.findIndex((f) => f.id === facility.id);
    if (idx >= 0) {
      list[idx] = facility;
    } else {
      list.push(facility);
    }
    this.setStorageItem(STORAGE_KEYS.FACILITIES, list);
    if (db) {
      setDoc(doc(db, 'facilities', facility.id), facility, { merge: true }).catch(() => {});
    }
  }

  // --- BASE SCHEDULES (LỊCH NỀN) ---
  public getBaseSchedules(): BaseSchedule[] {
    return this.getStorageItem<BaseSchedule[]>(STORAGE_KEYS.BASE_SCHEDULES, SEED_BASE_SCHEDULES);
  }

  public saveBaseSchedule(base: BaseSchedule): void {
    const list = this.getBaseSchedules();
    const idx = list.findIndex((b) => b.id === base.id);
    if (idx >= 0) {
      list[idx] = base;
    } else {
      list.push(base);
    }
    this.setStorageItem(STORAGE_KEYS.BASE_SCHEDULES, list);
    if (db) {
      setDoc(doc(db, 'baseSchedules', base.id), base, { merge: true }).catch(() => {});
    }
  }

  public deleteBaseSchedule(id: string): void {
    const list = this.getBaseSchedules().filter((b) => b.id !== id);
    this.setStorageItem(STORAGE_KEYS.BASE_SCHEDULES, list);
    if (db) {
      deleteDoc(doc(db, 'baseSchedules', id)).catch(() => {});
    }
  }

  // --- ROTATION CYCLES (CHU KỲ LUÂN PHIÊN THEO NGÀY) ---
  public getRotationCycles(): RotationCycle[] {
    return this.getStorageItem<RotationCycle[]>(STORAGE_KEYS.ROTATION_CYCLES, []);
  }

  public saveRotationCycle(cycle: RotationCycle): void {
    const list = this.getRotationCycles();
    const idx = list.findIndex((c) => c.id === cycle.id);
    if (idx >= 0) {
      list[idx] = cycle;
    } else {
      list.push(cycle);
    }
    this.setStorageItem(STORAGE_KEYS.ROTATION_CYCLES, list);
    if (db) {
      setDoc(doc(db, 'rotationCycles', cycle.id), cycle, { merge: true }).catch(() => {});
    }
  }

  public deleteRotationCycle(id: string): void {
    const list = this.getRotationCycles().filter((c) => c.id !== id);
    this.setStorageItem(STORAGE_KEYS.ROTATION_CYCLES, list);
    if (db) {
      deleteDoc(doc(db, 'rotationCycles', id)).catch(() => {});
    }
  }

  // --- STAYS (LƯU TRÚ TẠI CƠ SỞ - TÁCH BIỆT TRỰC CA) ---
  public getStayRecords(): GuardStayRecord[] {
    return this.getStorageItem<GuardStayRecord[]>(STORAGE_KEYS.STAYS, []);
  }

  public saveStayRecord(record: GuardStayRecord): void {
    const list = this.getStayRecords();
    const idx = list.findIndex(
      (s) => s.guardId === record.guardId && s.date === record.date && s.facilityId === record.facilityId
    );
    if (idx >= 0) {
      list[idx] = record;
    } else {
      list.push(record);
    }
    this.setStorageItem(STORAGE_KEYS.STAYS, list);
    const docId = `${record.date}_${record.facilityId}_${record.guardId}`;
    if (db) {
      setDoc(doc(db, 'guardStays', docId), record, { merge: true }).catch(() => {});
    }
  }

  // --- SHIFTS & ASSIGNMENTS ---
  public getShifts(): Shift[] {
    return this.getStorageItem<Shift[]>(STORAGE_KEYS.SHIFTS, SEED_SHIFTS);
  }

  public saveShift(shift: Shift): void {
    const list = this.getShifts();
    const idx = list.findIndex((s) => s.id === shift.id);
    if (idx >= 0) {
      list[idx] = shift;
    } else {
      list.push(shift);
    }
    this.setStorageItem(STORAGE_KEYS.SHIFTS, list);

    if (db) {
      setDoc(doc(db, 'shifts', shift.id), shift, { merge: true }).catch(() => {});
    }
  }

  public getAssignments(): ShiftAssignment[] {
    return this.getStorageItem<ShiftAssignment[]>(STORAGE_KEYS.ASSIGNMENTS, SEED_ASSIGNMENTS);
  }

  public saveAssignment(assignment: ShiftAssignment): void {
    const list = this.getAssignments();
    const idx = list.findIndex((a) => a.id === assignment.id);
    if (idx >= 0) {
      list[idx] = assignment;
    } else {
      list.push(assignment);
    }
    this.setStorageItem(STORAGE_KEYS.ASSIGNMENTS, list);

    if (db) {
      setDoc(doc(db, 'shiftAssignments', assignment.id), assignment, { merge: true }).catch(() => {});
    }
  }

  public saveAssignmentsBulk(newAssignments: ShiftAssignment[]): void {
    if (newAssignments.length === 0) return;
    const list = [...this.getAssignments()];
    for (const item of newAssignments) {
      const idx = list.findIndex((a) => a.id === item.id);
      if (idx >= 0) {
        list[idx] = item;
      } else {
        list.push(item);
      }
      if (db) {
        setDoc(doc(db, 'shiftAssignments', item.id), item, { merge: true }).catch(() => {});
      }
    }
    this.setStorageItem(STORAGE_KEYS.ASSIGNMENTS, list);
  }

  public deleteAssignment(assignmentId: string): void {
    const list = this.getAssignments().filter((a) => a.id !== assignmentId);
    this.setStorageItem(STORAGE_KEYS.ASSIGNMENTS, list);
    if (db) {
      deleteDoc(doc(db, 'shiftAssignments', assignmentId)).catch(() => {});
    }
  }

  public getActiveAssignmentForGuard(guardId: string): ShiftAssignment | undefined {
    const assignments = this.getAssignments();
    const shifts = this.getShifts();
    const nowMs = Date.now();
    // 1. Ưu tiên ca đang trực (in_progress)
    const inProgress = assignments.find(
      (a) => a.guardIds.includes(guardId) && a.status === 'in_progress'
    );
    if (inProgress) return inProgress;

    // 2. Ca đang nằm trong khung giờ hiệu lực (kể cả ca 24H qua ngày từ hôm qua)
    const covering = assignments.find(
      (a) => a.guardIds.includes(guardId) && isAssignmentCoveringTimestamp(a, nowMs, shifts)
    );
    if (covering) return covering;

    // 3. Ca hôm nay sắp diễn ra
    const today = new Date().toISOString().split('T')[0];
    return assignments.find(
      (a) => a.guardIds.includes(guardId) && a.date === today && a.status === 'scheduled'
    );
  }

  // --- POINTS & ROUTES ---
  public getPoints(): PatrolPoint[] {
    return this.getStorageItem<PatrolPoint[]>(STORAGE_KEYS.POINTS, SEED_POINTS);
  }

  public getPointById(id: string): PatrolPoint | undefined {
    return this.getPoints().find((p) => p.id === id);
  }

  public getPointByToken(token: string): PatrolPoint | undefined {
    const clean = (token || '').trim();
    return this.getPoints().find((p) => p.qrSecretToken === clean || p.id === clean);
  }

  public async syncPointsFromFirestore(): Promise<PatrolPoint[]> {
    if (!db) return this.getPoints();
    try {
      const snap = await getDocs(collection(db, 'patrolPoints'));
      const list: PatrolPoint[] = [];
      snap.forEach((d) => list.push(d.data() as PatrolPoint));
      if (list.length > 0 || !snap.metadata.fromCache) {
        this.setStorageItem(STORAGE_KEYS.POINTS, list);
      }
      return list;
    } catch (err: any) {
      console.warn('[Firestore] Không tải được danh sách điểm:', err?.code || err?.message);
      return this.getPoints();
    }
  }

  public async savePointAsync(point: PatrolPoint): Promise<{ ok: boolean; error?: string }> {
    const list = this.getPoints();
    const idx = list.findIndex((p) => p.id === point.id);
    if (idx >= 0) {
      list[idx] = point;
    } else {
      list.push(point);
    }
    this.setStorageItem(STORAGE_KEYS.POINTS, list);

    if (db) {
      try {
        await setDoc(doc(db, 'patrolPoints', point.id), point, { merge: true });
        return { ok: true };
      } catch (err: any) {
        console.error('[Firestore] Lỗi lưu điểm tuần tra:', err);
        return {
          ok: false,
          error:
            err?.code === 'permission-denied'
              ? 'Firestore từ chối quyền ghi (permission-denied). Hãy kiểm tra Firestore Rules trên Firebase Console!'
              : err?.message || 'Lỗi lưu lên Firestore.',
        };
      }
    }
    return { ok: true };
  }

  public savePoint(point: PatrolPoint): void {
    void this.savePointAsync(point);
  }

  public deletePoint(pointId: string): void {
    const list = this.getPoints().filter((p) => p.id !== pointId);
    this.setStorageItem(STORAGE_KEYS.POINTS, list);

    if (db) {
      deleteDoc(doc(db, 'patrolPoints', pointId)).catch(() => {});
    }
  }

  public getRoutes(): PatrolRoute[] {
    return this.getStorageItem<PatrolRoute[]>(STORAGE_KEYS.ROUTES, SEED_ROUTES);
  }

  public saveRoute(route: PatrolRoute): void {
    const list = this.getRoutes();
    const idx = list.findIndex((r) => r.id === route.id);
    if (idx >= 0) {
      list[idx] = route;
    } else {
      list.push(route);
    }
    this.setStorageItem(STORAGE_KEYS.ROUTES, list);

    if (db) {
      setDoc(doc(db, 'patrolRoutes', route.id), route, { merge: true }).catch(() => {});
    }
  }

  public getSchedules(): PatrolSchedule[] {
    return this.getStorageItem<PatrolSchedule[]>(STORAGE_KEYS.SCHEDULES, SEED_SCHEDULES);
  }

  // --- PATROL LOGS ---
  public getLogs(): PatrolLog[] {
    return this.getStorageItem<PatrolLog[]>(STORAGE_KEYS.LOGS, SEED_LOGS);
  }

  public recordLog(log: PatrolLog): void {
    const list = [log, ...this.getLogs()];
    this.setStorageItem(STORAGE_KEYS.LOGS, list);

    // Lưu vào Firestore patrolLogs (bất biến)
    if (db) {
      setDoc(doc(db, 'patrolLogs', log.id), log).catch((err) => {
        console.warn('Firestore log save:', err);
      });
    }

    // Cập nhật trạng thái điểm
    const points = this.getPoints();
    const point = points.find((p) => p.id === log.pointId);
    if (point && log.verificationStatus === 'verified') {
      point.lastScannedAt = log.serverTimestamp;
      point.lastScannedBy = log.guardName;
      this.savePoint(point);
    }

    // Cập nhật chỉ số bảo vệ
    const guards = this.getGuards();
    const guard = guards.find((g) => g.id === log.guardId);
    if (guard) {
      if (log.verificationStatus === 'verified') {
        guard.metrics.totalCompleted += 1;
      }
      this.saveGuard(guard);
    }
  }

  // --- INCIDENTS ---
  public getIncidents(): Incident[] {
    return this.getStorageItem<Incident[]>(STORAGE_KEYS.INCIDENTS, SEED_INCIDENTS);
  }

  public createIncident(data: {
    title: string;
    description: string;
    pointId: string;
    guardId: string;
    guardName: string;
    severity: IncidentSeverity;
    photoUrls?: string[];
  }): Incident {
    const point = this.getPointById(data.pointId);
    const newIncident: Incident = {
      id: `INC-${new Date().getFullYear()}-${String(this.getIncidents().length + 1).padStart(3, '0')}`,
      title: data.title,
      description: data.description,
      pointId: data.pointId,
      pointName: point?.name || data.pointId,
      area: point?.area || 'Khuôn viên Nam Sài Gòn',
      guardId: data.guardId,
      guardName: data.guardName,
      severity: data.severity,
      status: 'open',
      photoUrls: data.photoUrls || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const list = [newIncident, ...this.getIncidents()];
    this.setStorageItem(STORAGE_KEYS.INCIDENTS, list);

    if (db) {
      setDoc(doc(db, 'incidents', newIncident.id), newIncident).catch(() => {});
    }

    // Cảnh báo tự động
    this.createAlert({
      type: 'emergency_incident',
      title: `Sự cố: ${newIncident.title}`,
      message: `Bảo vệ ${newIncident.guardName} báo cáo sự cố tại ${newIncident.pointName}. Mức độ: ${newIncident.severity.toUpperCase()}`,
      severity: newIncident.severity === 'critical' ? 'critical' : 'warning',
      referenceId: newIncident.id,
      referenceType: 'incident',
    });

    return newIncident;
  }

  public updateIncident(incident: Incident): void {
    const list = this.getIncidents();
    const idx = list.findIndex((i) => i.id === incident.id);
    if (idx >= 0) {
      list[idx] = { ...incident, updatedAt: new Date().toISOString() };
      this.setStorageItem(STORAGE_KEYS.INCIDENTS, list);

      if (db) {
        setDoc(doc(db, 'incidents', incident.id), list[idx], { merge: true }).catch(() => {});
      }
    }
  }

  // --- ALERTS ---
  public getAlerts(): Alert[] {
    return this.getStorageItem<Alert[]>(STORAGE_KEYS.ALERTS, SEED_ALERTS);
  }

  public createAlert(alertData: Omit<Alert, 'id' | 'acknowledged' | 'createdAt'>): Alert {
    const newAlert: Alert = {
      ...alertData,
      id: `ALT-${Date.now().toString().slice(-4)}`,
      acknowledged: false,
      createdAt: new Date().toISOString(),
    };
    const list = [newAlert, ...this.getAlerts()];
    this.setStorageItem(STORAGE_KEYS.ALERTS, list);

    if (db) {
      setDoc(doc(db, 'alerts', newAlert.id), newAlert).catch(() => {});
    }

    return newAlert;
  }

  public acknowledgeAlert(alertId: string, actorName: string): void {
    const list = this.getAlerts();
    const target = list.find((a) => a.id === alertId);
    if (target) {
      target.acknowledged = true;
      target.acknowledgedBy = actorName;
      target.acknowledgedAt = new Date().toISOString();
      this.setStorageItem(STORAGE_KEYS.ALERTS, list);

      if (db) {
        setDoc(doc(db, 'alerts', target.id), target, { merge: true }).catch(() => {});
      }
    }
  }

  // --- SETTINGS ---
  public getSettings(): SystemSettings {
    return this.getStorageItem<SystemSettings>(STORAGE_KEYS.SETTINGS, SEED_SETTINGS);
  }

  public updateSettings(settings: SystemSettings): void {
    this.setStorageItem(STORAGE_KEYS.SETTINGS, settings);

    if (db) {
      setDoc(doc(db, 'systemSettings', 'default'), settings, { merge: true }).catch(() => {});
    }
  }

  public resetToDefault(): void {
    this.clearAllDemoData();
  }

  // Xóa sạch toàn bộ dữ liệu mẫu cũ để bắt đầu dữ liệu thật
  public clearAllDemoData(): void {
    if (typeof window === 'undefined') return;
    localStorage.clear();
    this.setStorageItem(STORAGE_KEYS.USERS, []);
    this.setStorageItem(STORAGE_KEYS.GUARDS, []);
    this.setStorageItem(STORAGE_KEYS.LOGS, []);
    this.setStorageItem(STORAGE_KEYS.INCIDENTS, []);
    this.setStorageItem(STORAGE_KEYS.ALERTS, []);
    this.setStorageItem(STORAGE_KEYS.POINTS, SEED_POINTS);
    this.setStorageItem(STORAGE_KEYS.ROUTES, SEED_ROUTES);
    this.setStorageItem(STORAGE_KEYS.SHIFTS, SEED_SHIFTS);
    this.setStorageItem(STORAGE_KEYS.SETTINGS, SEED_SETTINGS);
    window.location.reload();
  }

  public verifyPatrolScan(params: {
    qrRawData: string;
    userCoordinates: { latitude: number; longitude: number; accuracy: number };
    guardId: string;
    guardName: string;
    shiftAssignmentId?: string;
  }): {
    success: boolean;
    status: VerificationStatus;
    point?: PatrolPoint;
    distanceMeters: number;
    accuracy: number;
    message: string;
  } {
    const { qrRawData, userCoordinates, guardId } = params;

    let point = this.getPointByToken(qrRawData);
    if (!point) {
      try {
        const parsed = JSON.parse(qrRawData);
        if (parsed.pointId) {
          point = this.getPointById(parsed.pointId);
        } else if (parsed.token) {
          point = this.getPointByToken(parsed.token);
        }
      } catch {}
    }

    if (!point || point.status === 'locked') {
      return {
        success: false,
        status: 'rejected_invalid_qr',
        distanceMeters: -1,
        accuracy: userCoordinates.accuracy,
        message: 'Mã QR không hợp lệ hoặc điểm tuần tra đã bị tạm khóa.',
      };
    }

    const settings = this.getSettings();
    const cooldownMs = (settings.antiReplayCooldownMinutes || 5) * 60 * 1000;
    const recentLogs = this.getLogs().filter(
      (l) => l.pointId === point!.id && l.guardId === guardId && l.verificationStatus === 'verified'
    );
    if (recentLogs.length > 0) {
      const lastTime = new Date(recentLogs[0].serverTimestamp).getTime();
      const elapsed = Date.now() - lastTime;
      if (elapsed < cooldownMs) {
        const remainingMinutes = Math.ceil((cooldownMs - elapsed) / 60000);
        return {
          success: false,
          status: 'rejected_replay',
          point,
          distanceMeters: -1,
          accuracy: userCoordinates.accuracy,
          message: `Điểm này vừa được quét cách đây ít phút. Vui lòng chờ ${remainingMinutes} phút nữa để tránh quét trùng.`,
        };
      }
    }

    const gpsCheck = verifyGpsCheckpoint({
      userCoords: userCoordinates,
      targetCoords: {
        latitude: point.latitude,
        longitude: point.longitude,
      },
      allowedRadiusMeters: point.allowedRadiusMeters,
      maxGpsAccuracyMeters: point.maxGpsAccuracyMeters,
    });

    if (!gpsCheck.isValid) {
      const statusMap: Record<string, VerificationStatus> = {
        out_of_range: 'rejected_distance',
        low_accuracy: 'rejected_accuracy',
        no_coords: 'rejected_accuracy',
      };
      return {
        success: false,
        status: statusMap[gpsCheck.rejectionReason || 'out_of_range'],
        point,
        distanceMeters: gpsCheck.distanceMeters,
        accuracy: gpsCheck.accuracy,
        message: gpsCheck.rejectionMessage || 'Vị trí GPS không hợp lệ.',
      };
    }

    return {
      success: true,
      status: 'verified',
      point,
      distanceMeters: gpsCheck.distanceMeters,
      accuracy: gpsCheck.accuracy,
      message: 'Xác minh tọa độ GPS Trường Cao Đẳng Bách Khoa Nam Sài Gòn thành công!',
    };
  }
}

export const dataService = new DataService();
