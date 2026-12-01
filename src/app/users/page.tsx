'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { useAuth } from '@/lib/auth/AuthContext';
import { dataService } from '@/lib/services/dataService';
import { User, GuardProfile, UserRole } from '@/types';
import {
  Users,
  UserPlus,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
  Edit2,
  Trash2,
  X,
  KeyRound,
  Mail,
  Search,
  AlertTriangle,
} from 'lucide-react';

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  security_manager: 'Quản Lý An Ninh',
  shift_supervisor: 'Giám Sát Ca Trực',
  guard: 'Nhân Viên Bảo Vệ',
  executive: 'Ban Giám Hiệu',
};

const ROLE_BADGE_COLORS: Record<UserRole, string> = {
  super_admin: 'bg-purple-950 text-purple-300 border-purple-800',
  security_manager: 'bg-blue-950 text-blue-300 border-blue-800',
  shift_supervisor: 'bg-amber-950 text-amber-300 border-amber-800',
  guard: 'bg-emerald-950 text-emerald-300 border-emerald-800',
  executive: 'bg-indigo-950 text-indigo-300 border-indigo-800',
};

export default function UsersManagementPage() {
  const { provisionUser, currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [guards, setGuards] = useState<GuardProfile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Create Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('123456');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('guard');
  const [unit, setUnit] = useState('Tổ 1 - Đội Bảo Vệ Cao Lỗ');
  const [position, setPosition] = useState('Nhân viên bảo vệ tuần tra');
  const [guardBadgeId, setGuardBadgeId] = useState('BV-001');

  // Edit Modal
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('guard');
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');
  const [editGuardId, setEditGuardId] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editPosition, setEditPosition] = useState('');

  // Reset Password Modal
  const [resetUser, setResetUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubUsers = dataService.subscribe<User[]>('patrol_users_v3', setUsers);
    const unsubGuards = dataService.subscribe<GuardProfile[]>('patrol_guards_v3', setGuards);

    return () => {
      unsubUsers();
      unsubGuards();
    };
  }, []);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const guard = guards.find((g) => g.userId === u.id);
        const hit =
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone && u.phone.includes(q)) ||
          (guard && guard.id.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [users, guards, searchTerm, roleFilter]);

  const openProvisionModal = () => {
    const nextNum = guards.length + 1;
    setGuardBadgeId(`BV-${String(nextNum).padStart(3, '0')}`);
    setEmail(`bv${nextNum}@nsg.edu.vn`);
    setPassword('123456');
    setFullName('');
    setPhone('');
    setSelectedRole('guard');
    setUnit('Tổ 1 - Đội Bảo Vệ Cao Lỗ');
    setPosition('Nhân viên bảo vệ tuần tra');
    setFormError(null);
    setModalOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFormError(null);

    const res = await provisionUser({
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      phone: phone.trim(),
      role: selectedRole,
      unit,
      position,
      guardId: selectedRole === 'guard' ? guardBadgeId.trim() : undefined,
    });

    if (res.success) {
      showToast(`Đã cấp tài khoản thành công cho: ${fullName}!`);
      setModalOpen(false);
    } else {
      setFormError(res.error || 'Lỗi cấp tài khoản.');
    }
    setLoading(false);
  };

  const openEditModal = (u: User) => {
    const guard = guards.find((g) => g.userId === u.id || g.fullName === u.fullName);
    setEditUser(u);
    setEditFullName(u.fullName);
    setEditPhone(u.phone || '');
    setEditRole(u.role);
    setEditStatus(u.status);
    setEditGuardId(guard?.id || `BV-${u.id.slice(0, 4).toUpperCase()}`);
    setEditUnit(guard?.unit || 'Tổ 1 - Đội Bảo Vệ Cao Lỗ');
    setEditPosition(guard?.position || 'Nhân viên bảo vệ tuần tra');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setLoading(true);

    const updatedUser: User = {
      ...editUser,
      fullName: editFullName.trim(),
      phone: editPhone.trim(),
      role: editRole,
      status: editStatus,
    };
    dataService.saveUser(updatedUser);

    if (editRole === 'guard') {
      const existingGuard = guards.find((g) => g.userId === editUser.id);
      const updatedGuard: GuardProfile = {
        id: editGuardId.trim() || existingGuard?.id || `BV-${editUser.id.slice(0, 4).toUpperCase()}`,
        userId: editUser.id,
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        unit: editUnit.trim(),
        position: editPosition.trim(),
        status: editStatus === 'suspended' ? 'suspended' : (existingGuard?.status || 'on_duty'),
        metrics: existingGuard?.metrics || { totalCompleted: 0, totalLate: 0, totalMissed: 0 },
      };
      dataService.saveGuard(updatedGuard);
    }

    // Đồng bộ tên lên Firebase Auth nếu Server Admin SDK sẵn sàng
    fetch('/api/users/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_user',
        uid: editUser.id,
        displayName: editFullName.trim(),
      }),
    }).catch(() => {});

    setLoading(false);
    setEditUser(null);
    showToast(`Đã cập nhật thông tin tài khoản ${updatedUser.fullName}!`);
  };

  const handleToggleStatus = (u: User) => {
    const newStatus = u.status === 'active' ? 'suspended' : 'active';
    const updated: User = { ...u, status: newStatus };
    dataService.saveUser(updated);
    showToast(newStatus === 'suspended' ? `Đã khóa tài khoản ${u.fullName}` : `Đã mở khóa ${u.fullName}`);
  };

  const handleDeleteUser = async (u: User) => {
    if (currentUser && u.id === currentUser.id) {
      alert('Không thể tự xóa tài khoản đang đăng nhập.');
      return;
    }
    if (!confirm(`Xác nhận xóa vĩnh viễn tài khoản ${u.fullName} (${u.email})?`)) {
      return;
    }

    dataService.deleteUser(u.id);
    try {
      await fetch('/api/users/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_user', uid: u.id }),
      });
    } catch {}

    showToast(`Đã xóa tài khoản ${u.fullName}!`);
  };

  const handleDirectPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    if (newPassword.length < 6) {
      setResetNotice('Mật khẩu mới phải từ 6 ký tự trở lên.');
      return;
    }

    setLoading(true);
    setResetNotice(null);
    try {
      const res = await fetch('/api/users/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset_password',
          uid: resetUser.id,
          newPassword,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setResetUser(null);
        setNewPassword('');
        showToast(`Đã đổi mật khẩu mới cho ${resetUser.email}!`);
      } else {
        setResetNotice(data.message);
      }
    } catch (err: any) {
      setResetNotice(err?.message || 'Lỗi kết nối máy chủ.');
    }
    setLoading(false);
  };

  const handleSendResetEmail = async () => {
    if (!resetUser) return;
    setLoading(true);
    setResetNotice(null);
    try {
      await sendPasswordResetEmail(auth, resetUser.email);
      setResetUser(null);
      showToast(`Đã gửi email đặt lại mật khẩu tới ${resetUser.email}!`);
    } catch (err: any) {
      setResetNotice(`Không gửi được email: ${err?.message || 'Vui lòng kiểm tra cấu hình Firebase Auth.'}`);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      {successToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-3 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-2xl shadow-2xl flex items-center gap-2 border border-emerald-400">
          <CheckCircle2 className="w-5 h-5" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            Quản Lý, Sửa, Xóa & Đặt Lại Mật Khẩu Nhân Sự
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Trường Cao Đẳng Bách Khoa Nam Sài Gòn • Đồng bộ Firebase Authentication &amp; Cloud Firestore
          </p>
        </div>

        <button
          onClick={openProvisionModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-900/40 transition-all"
        >
          <UserPlus className="w-4 h-4" />
          <span>Cấp Tài Khoản Mới</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên, email, SĐT, mã BV..."
            className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white focus:outline-hidden focus:border-emerald-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="w-full sm:w-auto bg-slate-800 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl"
        >
          <option value="all">Tất cả vai trò</option>
          <option value="guard">Nhân Viên Bảo Vệ</option>
          <option value="shift_supervisor">Giám Sát Ca Trực</option>
          <option value="security_manager">Quản Lý An Ninh</option>
          <option value="executive">Ban Giám Hiệu</option>
          <option value="super_admin">Super Admin</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Nhân Sự</th>
                <th className="py-3 px-4">Email Đăng Nhập</th>
                <th className="py-3 px-4">Số Điện Thoại</th>
                <th className="py-3 px-4">Vai Trò</th>
                <th className="py-3 px-4">Đơn Vị / Phân Đội</th>
                <th className="py-3 px-4">Trạng Thái</th>
                <th className="py-3 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-slate-400">
                    Chưa có tài khoản nhân sự nào phù hợp. Hãy bấm <strong>Cấp Tài Khoản Mới</strong>.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const guard = guards.find((g) => g.userId === u.id || g.fullName === u.fullName);

                  return (
                    <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-emerald-600/30 text-emerald-300 font-bold flex items-center justify-center text-xs border border-emerald-500/40">
                            {u.fullName.split(' ').pop()?.[0] || 'U'}
                          </div>
                          <div>
                            <span className="font-bold text-white block text-sm">{u.fullName}</span>
                            {guard && (
                              <span className="text-[10px] font-mono text-emerald-400 font-semibold">
                                Mã: {guard.id}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">{u.email}</td>
                      <td className="py-3 px-4">{u.phone || 'Chưa cập nhật'}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${ROLE_BADGE_COLORS[u.role]}`}>
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        {guard?.unit || 'Phòng Quản Trị / Ban Giám Hiệu'}
                      </td>
                      <td className="py-3 px-4">
                        {u.status === 'active' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-800">
                            <CheckCircle2 className="w-3 h-3" /> Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-400 bg-rose-950 px-2 py-0.5 rounded-full border border-rose-800">
                            <XCircle className="w-3 h-3" /> Đang khóa
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditModal(u)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-blue-950 hover:text-blue-400 text-slate-300 transition-colors"
                            title="Sửa thông tin & phân quyền"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => {
                              setResetUser(u);
                              setNewPassword('');
                              setResetNotice(null);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-amber-950 hover:text-amber-400 text-slate-300 transition-colors"
                            title="Đặt lại mật khẩu"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleToggleStatus(u)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              u.status === 'active'
                                ? 'bg-slate-800 hover:bg-amber-950 hover:text-amber-400 text-slate-300'
                                : 'bg-emerald-950 text-emerald-300 hover:bg-emerald-900'
                            }`}
                            title={u.status === 'active' ? 'Tạm khóa tài khoản' : 'Kích hoạt lại'}
                          >
                            {u.status === 'active' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                          </button>

                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 hover:text-rose-400 text-slate-400 transition-colors"
                            title="Xóa tài khoản"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-slate-900 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          <span>Tổng số tài khoản: <strong>{filteredUsers.length}</strong></span>
          <span>Xác thực Firebase Authentication &amp; Firestore RBAC</span>
        </div>
      </div>

      {/* Create User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-white text-sm">Cấp Tài Khoản Mới Trên Hệ Thống</h3>
              </div>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mx-5 mt-4 p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-xs text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Email đăng nhập:</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="bv01@nsg.edu.vn"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Mật khẩu khởi tạo:</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Họ và tên nhân sự:</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn Bảo"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Số điện thoại:</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0987654321"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Vai trò &amp; Quyền hạn:</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="guard">Nhân Viên Bảo Vệ (Đi tuần &amp; Quét QR)</option>
                  <option value="shift_supervisor">Giám Sát Ca Trực (Theo dõi ca &amp; xử lý sự cố)</option>
                  <option value="security_manager">Quản Lý An Ninh (Phân ca &amp; Tạo điểm QR)</option>
                  <option value="executive">Ban Giám Hiệu (Xem Dashboard &amp; Báo cáo)</option>
                  <option value="super_admin">Super Admin (Toàn quyền quản trị)</option>
                </select>
              </div>

              {selectedRole === 'guard' && (
                <div className="p-3.5 bg-slate-800/60 rounded-2xl border border-slate-700 space-y-3">
                  <span className="font-semibold text-emerald-400 block text-[11px]">
                    Thông tin thẻ Bảo Vệ:
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Mã nhân viên:</label>
                      <input
                        type="text"
                        value={guardBadgeId}
                        onChange={(e) => setGuardBadgeId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-mono"
                        required
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-1">Tổ / Phân đội:</label>
                      <input
                        type="text"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Chức danh / Vị trí:</label>
                    <input
                      type="text"
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-50"
                >
                  {loading ? 'Đang tạo trên Firebase...' : 'Xác Nhận Cấp Tài Khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-blue-400" />
                <h3 className="font-bold text-white text-sm">Sửa Tài Khoản: {editUser.email}</h3>
              </div>
              <button onClick={() => setEditUser(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Họ và tên:</label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Số điện thoại:</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Vai trò:</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="guard">Nhân Viên Bảo Vệ</option>
                    <option value="shift_supervisor">Giám Sát Ca Trực</option>
                    <option value="security_manager">Quản Lý An Ninh</option>
                    <option value="executive">Ban Giám Hiệu</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Trạng thái:</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'active' | 'suspended')}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="active">Đang hoạt động</option>
                    <option value="suspended">Tạm khóa</option>
                  </select>
                </div>
              </div>

              {editRole === 'guard' && (
                <div className="p-3.5 bg-slate-800/60 rounded-2xl border border-slate-700 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Mã thẻ BV:</label>
                      <input
                        type="text"
                        value={editGuardId}
                        onChange={(e) => setEditGuardId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-mono"
                        required
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-1">Đơn vị / Tổ:</label>
                      <input
                        type="text"
                        value={editUnit}
                        onChange={(e) => setEditUnit(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Chức danh:</label>
                    <input
                      type="text"
                      value={editPosition}
                      onChange={(e) => setEditPosition(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setEditUser(null)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  Lưu Thay Đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-white text-sm">Đặt Lại Mật Khẩu</h3>
              </div>
              <button onClick={() => setResetUser(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700">
                <p className="font-bold text-white">{resetUser.fullName}</p>
                <p className="font-mono text-emerald-400">{resetUser.email}</p>
              </div>

              {resetNotice && (
                <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-800 text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>{resetNotice}</span>
                </div>
              )}

              {/* Option 1: Direct Password Reset via Admin API */}
              <form onSubmit={handleDirectPasswordReset} className="space-y-2.5 pb-4 border-b border-slate-800">
                <label className="block text-slate-300 font-semibold">
                  Cách 1: Đặt mật khẩu mới trực tiếp (yêu cầu Firebase Admin Key):
                </label>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu mới (ít nhất 6 ký tự)"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold"
                >
                  Cập Nhật Mật Khẩu Trực Tiếp
                </button>
              </form>

              {/* Option 2: Send Firebase Password Reset Email */}
              <div className="space-y-2">
                <label className="block text-slate-300 font-semibold">
                  Cách 2: Gửi liên kết đặt lại mật khẩu về Email nhân sự:
                </label>
                <button
                  type="button"
                  onClick={handleSendResetEmail}
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  <span>Gửi Email Đặt Lại Mật Khẩu</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
