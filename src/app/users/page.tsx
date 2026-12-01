'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/AuthContext';
import { dataService } from '@/lib/services/dataService';
import { User, GuardProfile, UserRole } from '@/types';
import {
  Users,
  UserPlus,
  Shield,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
  Edit2,
  Trash2,
  X,
  Mail,
  Phone,
  KeyRound,
  ShieldCheck,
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
  const { provisionUser, role } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [guards, setGuards] = useState<GuardProfile[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('123456');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('guard');
  const [unit, setUnit] = useState('Tổ 1 - Đội Bảo Vệ Cao Lỗ');
  const [position, setPosition] = useState('Nhân viên bảo vệ tuần tra');
  const [guardBadgeId, setGuardBadgeId] = useState('BV-001');

  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubUsers = dataService.subscribe<User[]>('patrol_users_v2', setUsers);
    const unsubGuards = dataService.subscribe<GuardProfile[]>('patrol_guards_v2', setGuards);

    return () => {
      unsubUsers();
      unsubGuards();
    };
  }, []);

  const openProvisionModal = () => {
    const nextNum = guards.length + 1;
    setGuardBadgeId(`BV-${String(nextNum).padStart(3, '0')}`);
    setEmail(`bv${nextNum}@namsaigon.edu.vn`);
    setPassword('123456');
    setFullName('');
    setPhone('');
    setSelectedRole('guard');
    setFormError(null);
    setModalOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFormError(null);

    const res = await provisionUser({
      email,
      password,
      fullName,
      phone,
      role: selectedRole,
      unit,
      position,
      guardId: selectedRole === 'guard' ? guardBadgeId : undefined,
    });

    if (res.success) {
      setSuccessToast(`Đã cấp tài khoản thành công cho: ${fullName}!`);
      setModalOpen(false);
      setTimeout(() => setSuccessToast(null), 4000);
    } else {
      setFormError(res.error || 'Lỗi cấp tài khoản.');
    }
    setLoading(false);
  };

  const handleToggleStatus = (u: User) => {
    const newStatus = u.status === 'active' ? 'suspended' : 'active';
    const updated: User = { ...u, status: newStatus };
    dataService.saveUser(updated);
  };

  return (
    <div className="space-y-6">
      
      {/* Toast */}
      {successToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-3 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-2xl shadow-2xl flex items-center gap-2 border border-emerald-400 animate-bounce">
          <CheckCircle2 className="w-5 h-5" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            Quản Lý & Cấp Quyền Tài Khoản Nhân Sự
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Trường Cao Đẳng Bách Khoa Nam Sài Gòn • Cấp tài khoản trực tiếp qua Firebase Authentication & Firestore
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

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Nhân Sự</th>
                <th className="py-3 px-4">Email Đăng Nhập</th>
                <th className="py-3 px-4">Số Điện Thoại</th>
                <th className="py-3 px-4">Vai Trò Hệ Thống</th>
                <th className="py-3 px-4">Đơn Vị / Phân Đội</th>
                <th className="py-3 px-4">Trạng Thái</th>
                <th className="py-3 px-4 text-right">Khóa / Mở Khóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {users.map((u) => {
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
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {u.email}
                    </td>
                    <td className="py-3 px-4">
                      {u.phone || 'Chưa cập nhật'}
                    </td>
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
                      <button
                        onClick={() => handleToggleStatus(u)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          u.status === 'active'
                            ? 'bg-slate-800 hover:bg-rose-950 hover:text-rose-400 text-slate-300'
                            : 'bg-emerald-950 text-emerald-300 hover:bg-emerald-900'
                        }`}
                        title={u.status === 'active' ? 'Tạm khóa tài khoản' : 'Kích hoạt lại'}
                      >
                        {u.status === 'active' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-slate-900 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          <span>Tổng số tài khoản đã cấp: <strong>{users.length}</strong></span>
          <span>Xác thực bởi Firebase Authentication & Firestore RBAC</span>
        </div>
      </div>

      {/* Provision Modal */}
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
                    placeholder="bv01@namsaigon.edu.vn"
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
                <label className="block text-slate-300 font-semibold mb-1">Vai trò & Quyền hạn:</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="guard">Nhân Viên Bảo Vệ (Đi tuần & Quét QR)</option>
                  <option value="shift_supervisor">Giám Sát Ca Trực (Theo dõi ca & xử lý sự cố)</option>
                  <option value="security_manager">Quản Lý An Ninh (Phân ca & Tạo điểm QR)</option>
                  <option value="executive">Ban Giám Hiệu (Xem Dashboard & Báo cáo)</option>
                  <option value="super_admin">Super Admin (Toàn quyền quản trị)</option>
                </select>
              </div>

              {/* Guard Specific Fields */}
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
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                >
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

    </div>
  );
}
