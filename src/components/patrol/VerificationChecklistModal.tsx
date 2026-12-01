'use client';

import React, { useState } from 'react';
import { 
  PatrolPoint, 
  GuardProfile, 
  ShiftAssignment, 
  VerificationStatus,
  IncidentSeverity 
} from '@/types';
import { DEFAULT_CHECKLISTS, CHECKLIST_TITLES } from '@/lib/services/checklists';
import { 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  MapPin, 
  Clock, 
  Shield, 
  Camera, 
  Send,
  X,
  UserCheck
} from 'lucide-react';

interface VerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  point: PatrolPoint | null;
  guard: GuardProfile | null;
  assignment: ShiftAssignment | null;
  verificationStatus: VerificationStatus;
  rejectionMessage?: string;
  distanceMeters: number;
  accuracy: number;
  clientCoords: { latitude: number; longitude: number; accuracy: number };
  onConfirmSubmit: (data: {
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
  }) => void;
}

export function VerificationChecklistModal({
  isOpen,
  onClose,
  point,
  guard,
  assignment,
  verificationStatus,
  rejectionMessage,
  distanceMeters,
  accuracy,
  clientCoords,
  onConfirmSubmit,
}: VerificationModalProps) {
  const isVerified = verificationStatus === 'verified';
  const defaultItems = point ? DEFAULT_CHECKLISTS[point.checklistType] || [] : [];

  const [checklistState, setChecklistState] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    defaultItems.forEach((item) => {
      init[item.id] = true;
    });
    return init;
  });

  const [serverTimeStr, setServerTimeStr] = useState('');

  React.useEffect(() => {
    setServerTimeStr(new Date().toLocaleTimeString('vi-VN'));
  }, [isOpen]);

  const [notes, setNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [isAbnormal, setIsAbnormal] = useState(false);
  const [incidentTitle, setIncidentTitle] = useState('');
  const [incidentSeverity, setIncidentSeverity] = useState<IncidentSeverity>('medium');

  if (!isOpen) return null;

  const toggleCheck = (itemId: string) => {
    setChecklistState((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      const hasAbnormal = Object.values(next).some((v) => v === false);
      setIsAbnormal(hasAbnormal);
      return next;
    });
  };

  const handleSimulatePhoto = () => {
    // Demo photos from Unsplash for realistic experience
    const samplePhotos = [
      'https://images.unsplash.com/photo-1541888946425-d0fbb186f5f8?w=600',
      'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=600',
      'https://images.unsplash.com/photo-1584467735871-8e85353a8413?w=600',
    ];
    const random = samplePhotos[Math.floor(Math.random() * samplePhotos.length)];
    setPhotoUrl(random);
  };

  const handleSubmit = () => {
    if (!point) return;
    const checklistResults = defaultItems.map((item) => ({
      itemLabel: item.label,
      isOk: checklistState[item.id] !== false,
      note: checklistState[item.id] === false ? 'Phát hiện bất thường' : undefined,
    }));

    onConfirmSubmit({
      checklistResults,
      overallStatus: isAbnormal ? 'abnormal' : 'normal',
      notes,
      photoUrls: photoUrl ? [photoUrl] : [],
      createIncident: isAbnormal,
      incidentDetails: isAbnormal
        ? {
            title: incidentTitle || `Sự cố an ninh tại ${point.name}`,
            description: notes || 'Phát hiện hạng mục kiểm tra không đạt tiêu chuẩn.',
            severity: incidentSeverity,
          }
        : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl my-auto text-slate-200">
        
        {/* Header */}
        <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isVerified ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            ) : (
              <XCircle className="w-5 h-5 text-rose-400" />
            )}
            <h3 className="font-bold text-white text-sm sm:text-base">
              {isVerified ? 'Xác Minh Điểm Tuần Tra Hợp Lệ' : 'Xác Minh Không Thành Công'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          
          {/* Rejection Alert if Not Verified */}
          {!isVerified && (
            <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs sm:text-sm space-y-2">
              <div className="flex items-center gap-2 font-bold text-rose-400">
                <AlertTriangle className="w-5 h-5" />
                <span>Lý do từ chối:</span>
              </div>
              <p className="leading-relaxed">
                {rejectionMessage || 'Vị trí hiện tại không khớp với tọa độ điểm tuần tra hoặc vượt quá bán kính quy định.'}
              </p>
            </div>
          )}

          {/* Verification Specs Box */}
          <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-700/50">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Nhân viên bảo vệ:</span>
                <span className="font-semibold text-white text-xs sm:text-sm">
                  {guard?.fullName || 'Bảo vệ ca trực'}
                </span>
                <span className="text-[10px] text-emerald-400 block font-mono">
                  Mã: {guard?.id || 'BV-001'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Ca trực hiện tại:</span>
                <span className="font-semibold text-white text-xs sm:text-sm">
                  {assignment?.shiftName || 'Ca Sáng (06:00 - 14:00)'}
                </span>
                <span className="text-[10px] text-slate-400 block">
                  Giám sát: {assignment?.supervisorName || 'Lê Hoàng Nam'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Điểm tuần tra:</span>
                <span className="font-semibold text-white">{point?.name || 'Không xác định'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Khu vực / Tầng:</span>
                <span className="text-slate-200">{point ? `${point.area} • ${point.floor || 'Mặt đất'}` : 'N/A'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Khoảng cách GPS ước tính:</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {distanceMeters >= 0 ? `${distanceMeters} mét` : 'Ngoài phạm vi'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Sai số GPS thiết bị:</span>
                <span className="font-mono text-slate-300">±{Math.round(accuracy)} mét</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Thời gian ghi nhận máy chủ:</span>
                <span className="font-mono text-slate-300">
                  {serverTimeStr || '--:--:--'}
                </span>
              </div>
            </div>
          </div>

          {/* Checklist Form (Only when Verified and point exists) */}
          {isVerified && point && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-white text-xs sm:text-sm flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  {CHECKLIST_TITLES[point.checklistType]}
                </h4>
                <span className="text-[10px] text-slate-400">Chạm để đổi trạng thái</span>
              </div>

              <div className="space-y-2">
                {defaultItems.map((item) => {
                  const isOk = checklistState[item.id] !== false;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleCheck(item.id)}
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all ${
                        isOk
                          ? 'bg-slate-800/40 border-slate-700 hover:border-slate-600 text-slate-200'
                          : 'bg-rose-950/40 border-rose-800 text-rose-300'
                      }`}
                    >
                      <span className="text-xs font-medium pr-2">{item.label}</span>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isOk
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                            : 'bg-rose-900 text-white'
                        }`}
                      >
                        {isOk ? 'Bình thường' : 'BẤT THƯỜNG'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* If Abnormal: Incident fields */}
              {isAbnormal && (
                <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-800/50 space-y-3 text-xs">
                  <div className="flex items-center gap-2 text-amber-400 font-bold">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Lập Phiếu Báo Cáo Sự Cố Tự Động</span>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">
                      Tiêu đề sự cố:
                    </label>
                    <input
                      type="text"
                      value={incidentTitle}
                      onChange={(e) => setIncidentTitle(e.target.value)}
                      placeholder={`Ví dụ: Cửa hỏng hoặc phát hiện mùi lạ tại ${point.name}`}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-hidden focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">
                      Mức độ nghiêm trọng:
                    </label>
                    <select
                      value={incidentSeverity}
                      onChange={(e) => setIncidentSeverity(e.target.value as IncidentSeverity)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-hidden focus:border-amber-500"
                    >
                      <option value="low">Thấp (Nhắc nhở, khắc phục dần)</option>
                      <option value="medium">Trung bình (Cần kỹ thuật xử lý trong ca)</option>
                      <option value="high">Cao (Nguy cơ an ninh / PCCC cần xử lý ngay)</option>
                      <option value="critical">Khẩn cấp (Báo động ban chỉ huy)</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Photos & Notes */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-300">
                  Ghi chú hiện trường:
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi nhận thêm chi tiết tình trạng khu vực tuần tra..."
                  rows={2}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-hidden focus:border-emerald-500"
                />

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleSimulatePhoto}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{photoUrl ? 'Đã chụp ảnh minh chứng' : 'Chụp ảnh hiện trường'}</span>
                  </button>

                  {photoUrl && (
                    <span className="text-[10px] text-emerald-400 font-medium">
                      ✓ Đã đính kèm ảnh
                    </span>
                  )}
                </div>

                {photoUrl && (
                  <div className="mt-2 relative w-24 h-24 rounded-xl overflow-hidden border border-slate-700">
                    <img src={photoUrl} alt="Hiện trường" className="w-full h-full object-cover" />
                    <button
                      onClick={() => setPhotoUrl('')}
                      className="absolute top-1 right-1 p-0.5 bg-black/70 rounded-full text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-800/90 border-t border-slate-700 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
          >
            Đóng
          </button>

          {isVerified ? (
            <button
              onClick={handleSubmit}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/40 transition-all"
            >
              <Send className="w-4 h-4" />
              <span>Xác Nhận & Lưu Nhật Ký</span>
            </button>
          ) : (
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors"
            >
              Đã hiểu & Thử lại
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
