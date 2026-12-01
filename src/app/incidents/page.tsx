'use client';

import React, { useState, useEffect } from 'react';
import { dataService } from '@/lib/services/dataService';
import { Incident, IncidentSeverity, IncidentStatus, PatrolPoint } from '@/types';
import {
  AlertTriangle,
  Plus,
  Clock,
  UserCheck,
  CheckCircle2,
  X,
  Camera,
  Filter,
  Flame,
  ShieldAlert,
} from 'lucide-react';

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [points, setPoints] = useState<PatrolPoint[]>([]);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Resolution form state
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [assignedToName, setAssignedToName] = useState('');
  const [newStatus, setNewStatus] = useState<IncidentStatus>('investigating');

  useEffect(() => {
    const unsubInc = dataService.subscribe<Incident[]>('patrol_incidents_v1', setIncidents);
    const unsubPoints = dataService.subscribe<PatrolPoint[]>('patrol_points_v1', setPoints);

    return () => {
      unsubInc();
      unsubPoints();
    };
  }, []);

  const openDetailModal = (inc: Incident) => {
    setSelectedIncident(inc);
    setResolutionNotes(inc.resolutionNotes || '');
    setAssignedToName(inc.assignedToName || 'Lê Hoàng Nam (Đội trưởng ca)');
    setNewStatus(inc.status);
  };

  const handleUpdateIncident = () => {
    if (!selectedIncident) return;

    const updated: Incident = {
      ...selectedIncident,
      status: newStatus,
      assignedToName,
      resolutionNotes,
      updatedAt: new Date().toISOString(),
    };

    dataService.updateIncident(updated);
    setSelectedIncident(null);
  };

  const filteredIncidents = incidents.filter((i) => {
    if (filterSeverity !== 'all' && i.severity !== filterSeverity) return false;
    if (filterStatus !== 'all' && i.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            Quản Lý & Xử Lý Sự Cố An Ninh
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Tiếp nhận báo cáo sự cố hiện trường từ bảo vệ, phân công xử lý và lưu trữ hồ sơ
          </p>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl focus:outline-hidden"
          >
            <option value="all">Tất cả mức độ</option>
            <option value="critical">Khẩn cấp (Critical)</option>
            <option value="high">Mức độ Cao (High)</option>
            <option value="medium">Mức độ Vừa (Medium)</option>
            <option value="low">Mức độ Thấp (Low)</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl focus:outline-hidden"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="open">Đang mở (Mới)</option>
            <option value="investigating">Đang xử lý / Kiểm tra</option>
            <option value="resolved">Đã khắc phục xong</option>
            <option value="closed">Đã đóng hồ sơ</option>
          </select>
        </div>
      </div>

      {/* Incidents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredIncidents.map((inc) => {
          const isResolved = inc.status === 'resolved' || inc.status === 'closed';

          return (
            <div
              key={inc.id}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg space-y-4 hover:border-slate-700 transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
                    {inc.id}
                  </span>
                  
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                      inc.severity === 'critical'
                        ? 'bg-rose-950 text-rose-300 border-rose-800 animate-pulse'
                        : inc.severity === 'high'
                        ? 'bg-amber-950 text-amber-300 border-amber-800'
                        : 'bg-blue-950 text-blue-300 border-blue-800'
                    }`}
                  >
                    {inc.severity}
                  </span>
                </div>

                <h3 className="text-base font-bold text-white leading-snug">
                  {inc.title}
                </h3>

                <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                  {inc.description}
                </p>

                {/* Photo Thumbnails if any */}
                {inc.photoUrls && inc.photoUrls.length > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    {inc.photoUrls.slice(0, 2).map((url, idx) => (
                      <div
                        key={idx}
                        className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700 bg-slate-950 shrink-0"
                      >
                        <img src={url} alt="Hiện trường" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1 pt-2 text-[11px] text-slate-400 border-t border-slate-800/80">
                  <div className="flex justify-between">
                    <span>Vị trí:</span>
                    <span className="text-slate-200 font-medium">{inc.pointName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Báo cáo bởi:</span>
                    <span className="text-slate-200">{inc.guardName} ({inc.guardId})</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Thời gian:</span>
                    <span className="font-mono">
                      {new Date(inc.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status & Action */}
              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                <span
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase ${
                    isResolved
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-amber-950 text-amber-400 border border-amber-800'
                  }`}
                >
                  {inc.status === 'open'
                    ? 'Chờ tiếp nhận'
                    : inc.status === 'investigating'
                    ? 'Đang kiểm tra'
                    : 'Đã khắc phục'}
                </span>

                <button
                  onClick={() => openDetailModal(inc)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-colors"
                >
                  Xử lý phiếu
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail & Resolution Modal */}
      {selectedIncident && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
                <h3 className="font-bold text-white text-sm">
                  Xử Lý Phiếu Sự Cố: {selectedIncident.id}
                </h3>
              </div>
              <button onClick={() => setSelectedIncident(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-1">
                <h4 className="font-bold text-white text-sm">{selectedIncident.title}</h4>
                <p className="text-slate-300 leading-relaxed">{selectedIncident.description}</p>
                <p className="text-[11px] text-slate-400 pt-1">
                  Vị trí: <strong>{selectedIncident.pointName}</strong> ({selectedIncident.area})
                </p>
              </div>

              {selectedIncident.photoUrls && selectedIncident.photoUrls.length > 0 && (
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Ảnh chụp minh chứng:</label>
                  <div className="flex gap-2">
                    {selectedIncident.photoUrls.map((url, i) => (
                      <img
                        key={i}
                        src={url}
                        alt="Hiện trường"
                        className="w-24 h-24 rounded-xl object-cover border border-slate-700"
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Cập nhật trạng thái xử lý:
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as IncidentStatus)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="open">Đang mở (Mới tiếp nhận)</option>
                  <option value="investigating">Đang xử lý / Kỹ thuật kiểm tra</option>
                  <option value="resolved">Đã khắc phục hoàn toàn</option>
                  <option value="closed">Đóng hồ sơ sự cố</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Người phụ trách xử lý:
                </label>
                <input
                  type="text"
                  value={assignedToName}
                  onChange={(e) => setAssignedToName(e.target.value)}
                  placeholder="Họ tên người phụ trách hoặc bộ phận kỹ thuật"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Biện pháp khắc phục / Kết luận:
                </label>
                <textarea
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Ghi nhận chi tiết kết quả xử lý (ví dụ: đã thay bóng đèn, đã thu dọn vật cản...)"
                  rows={3}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white"
                />
              </div>
            </div>

            <div className="p-4 bg-slate-800/90 border-t border-slate-700 flex justify-end gap-2">
              <button
                onClick={() => setSelectedIncident(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateIncident}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
              >
                Cập Nhật Phiếu Sự Cố
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
