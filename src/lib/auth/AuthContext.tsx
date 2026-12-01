'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser,
  getAuth,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { initializeApp, deleteApp } from 'firebase/app';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, firebaseConfig } from '@/lib/firebase/config';
import { User, GuardProfile, UserRole, ShiftAssignment } from '@/types';
import { dataService } from '@/lib/services/dataService';

const SUPER_ADMIN_EMAIL = 'trongnghia@nsg.edu.vn';

interface AuthContextType {
  currentUser: User | null;
  guardProfile: GuardProfile | null;
  activeAssignment: ShiftAssignment | null;
  role: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginWithFirebase: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  provisionUser: (data: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    role: UserRole;
    unit?: string;
    position?: string;
    guardId?: string;
  }) => Promise<{ success: boolean; error?: string; userId?: string }>;
  updateCurrentUserProfile: (data: { fullName: string; phone: string }) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  switchUserByRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [guardProfile, setGuardProfile] = useState<GuardProfile | null>(null);
  const [activeAssignment, setActiveAssignment] = useState<ShiftAssignment | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Khởi tạo người dùng an toàn
  const buildUserObject = (fbUser: FirebaseUser, roleOverride?: UserRole): User => {
    const isSuperAdminEmail = fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
    const role: UserRole = isSuperAdminEmail ? 'super_admin' : (roleOverride || 'guard');

    return {
      id: fbUser.uid,
      email: fbUser.email || '',
      fullName: isSuperAdminEmail
        ? 'Nguyễn Trọng Nghĩa (Super Admin)'
        : (fbUser.displayName || fbUser.email?.split('@')[0] || 'Nhân viên'),
      phone: '',
      role,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
  };

  useEffect(() => {
    let resolved = false;
    // Safety timeout: không bao giờ để điện thoại bị treo màn hình kiểm tra đăng nhập
    const safetyTimer = setTimeout(() => {
      if (!resolved) {
        setIsLoading(false);
      }
    }, 1000);

    const unsubscribe = onAuthStateChanged(auth, (fbUser: FirebaseUser | null) => {
      resolved = true;
      clearTimeout(safetyTimer);

      if (fbUser) {
        // 1. Khởi tạo ngay từ cache local (0ms, không chờ mạng)
        const localUsers = dataService.getUsers();
        const cachedUser = localUsers.find((u) => u.id === fbUser.uid || u.email === fbUser.email);
        const immediateUser = cachedUser || buildUserObject(fbUser);
        if (fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
          immediateUser.role = 'super_admin';
        }
        applyUser(immediateUser);
        setIsLoading(false);

        // 2. Đồng bộ Firestore chạy nền (non-blocking)
        if (db) {
          const userDocRef = doc(db, 'users', fbUser.uid);
          getDoc(userDocRef)
            .then((snap) => {
              if (snap.exists()) {
                const userData = snap.data() as User;
                if (fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
                  userData.role = 'super_admin';
                }
                dataService.saveUser(userData);
                applyUser(userData);
              } else {
                setDoc(userDocRef, immediateUser, { merge: true }).catch(() => {});
              }
            })
            .catch(() => {});
        }
      } else {
        setCurrentUser(null);
        setGuardProfile(null);
        setActiveAssignment(null);
        setIsLoading(false);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  const applyUser = (user: User) => {
    setCurrentUser(user);

    if (user.role === 'guard') {
      let guard = dataService.getGuardByUserId(user.id);
      if (!guard) {
        const guardId = `BV-${user.id.slice(0, 4).toUpperCase()}`;
        guard = {
          id: guardId,
          userId: user.id,
          fullName: user.fullName,
          phone: user.phone,
          unit: 'Tổ 1 - Đội Bảo Vệ Cao Lỗ',
          position: 'Nhân viên bảo vệ tuần tra',
          status: 'on_duty',
          metrics: { totalCompleted: 0, totalLate: 0, totalMissed: 0 },
        };
        dataService.saveGuard(guard);
      }
      setGuardProfile(guard);

      let assignment = dataService.getActiveAssignmentForGuard(guard.id);
      if (!assignment) {
        const today = new Date().toISOString().split('T')[0];
        assignment = {
          id: `assign_${today}_nsg_${guard.id}`,
          shiftId: 'shift_morning',
          shiftName: 'Ca Sáng (06:00 - 14:00)',
          date: today,
          guardIds: [guard.id],
          guardNames: [guard.fullName],
          supervisorId: 'admin_nsg',
          supervisorName: 'Đội Trưởng Ca Trực',
          status: 'in_progress',
        };
        dataService.saveAssignment(assignment);
      }
      setActiveAssignment(assignment);
    } else {
      setGuardProfile(null);
      setActiveAssignment(null);
    }
  };

  const loginWithFirebase = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      setIsLoading(true);
      const res = await signInWithEmailAndPassword(auth, email, password);
      const fbUser = res.user;

      let userToApply: User = buildUserObject(fbUser);

      // Tra cứu tài khoản trong Firestore
      try {
        if (db) {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const snap = await Promise.race([
            getDoc(userDocRef),
            new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
          ]);

          if (snap && (snap as any).exists()) {
            const userData = (snap as any).data() as User;
            if (userData.status === 'suspended') {
              await signOut(auth);
              setIsLoading(false);
              return { success: false, error: 'Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ Ban quản lý.' };
            }

            if (fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
              userData.role = 'super_admin';
            }
            userToApply = userData;
          } else {
            // Tự động ghi nhận thông tin user
            setDoc(userDocRef, userToApply, { merge: true }).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('[Firebase] Firestore offline khi đăng nhập, dùng cấu hình fallback:', e);
      }

      dataService.saveUser(userToApply);
      applyUser(userToApply);

      setIsLoading(false);
      return { success: true };
    } catch (err: any) {
      setIsLoading(false);
      let message = 'Đăng nhập không thành công.';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        message = 'Email hoặc mật khẩu không chính xác.';
      } else if (err.code === 'auth/too-many-requests') {
        message = 'Đăng nhập thất bại quá nhiều lần. Vui lòng thử lại sau ít phút.';
      } else if (err.message) {
        message = err.message;
      }
      return { success: false, error: message };
    }
  };

  // Cấp tài khoản mới trực tiếp vào Firebase Authentication mà KHÔNG làm đăng xuất Admin hiện tại
  const provisionUser = async (data: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    role: UserRole;
    unit?: string;
    position?: string;
    guardId?: string;
  }): Promise<{ success: boolean; error?: string; userId?: string }> => {
    const secondaryAppName = `SecondaryApp_${Date.now()}`;
    let secondaryApp: any;

    try {
      // 1. Tạo Firebase App phụ để đăng ký Auth mà không ảnh hưởng session của Super Admin
      secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
      const secondaryAuth = getAuth(secondaryApp);

      const userCredential = await createUserWithEmailAndPassword(secondaryAuth, data.email, data.password);
      const newUid = userCredential.user.uid;

      await updateProfile(userCredential.user, { displayName: data.fullName });
      await signOut(secondaryAuth);
      await deleteApp(secondaryApp);

      // 2. Tạo bản ghi User trong Firestore
      const newUser: User = {
        id: newUid,
        email: data.email,
        fullName: data.fullName,
        phone: data.phone,
        role: data.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ? 'super_admin' : data.role,
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      if (db) {
        setDoc(doc(db, 'users', newUid), newUser, { merge: true }).catch(() => {});
      }
      dataService.saveUser(newUser);

      // 3. Nếu là Bảo vệ -> Tạo bản ghi Guard
      if (data.role === 'guard') {
        const gid = data.guardId || `BV-${newUid.slice(0, 4).toUpperCase()}`;
        const newGuard: GuardProfile = {
          id: gid,
          userId: newUid,
          fullName: data.fullName,
          phone: data.phone,
          unit: data.unit || 'Tổ 1 - Đội Bảo Vệ Cao Lỗ',
          position: data.position || 'Nhân viên bảo vệ tuần tra',
          status: 'on_duty',
          metrics: { totalCompleted: 0, totalLate: 0, totalMissed: 0 },
        };

        if (db) {
          setDoc(doc(db, 'guards', gid), newGuard, { merge: true }).catch(() => {});
        }
        dataService.saveGuard(newGuard);
      }

      return { success: true, userId: newUid };
    } catch (err: any) {
      if (secondaryApp) {
        try { await deleteApp(secondaryApp); } catch (e) {}
      }

      let message = 'Không thể cấp tài khoản.';
      if (err.code === 'auth/email-already-in-use') {
        message = 'Email này đã tồn tại trên Firebase Authentication.';
      } else if (err.code === 'auth/weak-password') {
        message = 'Mật khẩu phải từ 6 ký tự trở lên.';
      } else if (err.message) {
        message = err.message;
      }
      return { success: false, error: message };
    }
  };

  const updateCurrentUserProfile = async (data: { fullName: string; phone: string }): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'Chưa đăng nhập' };

    try {
      const updated: User = {
        ...currentUser,
        fullName: data.fullName,
        phone: data.phone,
      };

      if (db) {
        updateDoc(doc(db, 'users', currentUser.id), {
          fullName: data.fullName,
          phone: data.phone,
        }).catch(() => {});
      }

      dataService.saveUser(updated);
      setCurrentUser(updated);

      if (guardProfile) {
        const updatedGuard: GuardProfile = {
          ...guardProfile,
          fullName: data.fullName,
          phone: data.phone,
        };
        if (db) {
          setDoc(doc(db, 'guards', guardProfile.id), updatedGuard, { merge: true }).catch(() => {});
        }
        dataService.saveGuard(updatedGuard);
        setGuardProfile(updatedGuard);
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Cập nhật thất bại' };
    }
  };

  const logout = async () => {
    await signOut(auth);
    setCurrentUser(null);
    setGuardProfile(null);
    setActiveAssignment(null);
  };

  const switchUserByRole = (targetRole: UserRole) => {
    if (currentUser) {
      const updated: User = { ...currentUser, role: targetRole };
      applyUser(updated);
      dataService.saveUser(updated);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        guardProfile,
        activeAssignment,
        role: currentUser?.role || 'guard',
        isAuthenticated: !!currentUser,
        isLoading,
        loginWithFirebase,
        provisionUser,
        updateCurrentUserProfile,
        logout,
        switchUserByRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
