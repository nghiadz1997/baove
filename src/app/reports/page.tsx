'use client';

import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { dataService } from '@/lib/services/dataService';
import { PatrolLog, VerificationStatus } from '@/types';
import {
  FileSpreadsheet,
  Download,
  Printer,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Calendar,
  Shield,
  Eye,
  X,
} from 'lucide-react';

export default function ReportsPage() {
  const [logs, setLogs] = useState<PatrolLog[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterShift, setFilterShift] = useState<string>('all');
  const [selectedLogForDetail, setSelectedLogForDetail] = useState<PatrolLog | null>(null);

  useEffect(() => {
    return dataService.subscribe<PatrolLog[]>('patrol_logs_v1', setLogs);
  }, []);

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    if (filterStatus !== 'all' && log.verificationStatus !== filterStatus) return false;
    if (filterShift !== 'all' && log.shiftName && !log.shiftName.includes(filterShift)) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchName = log.guardName.toLowerCase().includes(term);
      const matchPoint = log.pointName.toLowerCase().includes(term);
      const matchId = log.pointId.toLowerCase().includes(term);
      const matchEvent = log.eventId.toLowerCase().includes(term);
      if (!matchName && !matchPoint && !matchId && !matchEvent) return false;
    }
    return true;
  });

  // Xuất file Excel thực tế
  const handleExportExcel = () => {
    const exportData = filteredLogs.map((l, index) => ({
      'STT': index + 1,
      'Mã Sự Kiện': l.eventId,
      'Thời Gian Máy Chủ': new Date(l.serverTimestamp).toLocaleString('vi-VN'),
      'Mã Nhân Viên': l.guardId,
      'Họ Và Tên Bảo Vệ': l.guardName,
      'Ca Trực': l.shiftName || 'Ca Sáng',
      'Mã Điểm': l.pointId,
      'Tên Điểm Tuần Tra': l.pointName,
      'Khu Vực': l.area,
      'Khoảng Cách GPS (m)': l.distanceMeters,
      'Sai Số GPS (m)': Math.round(l.clientCoordinates?.accuracy || 0),
      'Trạng Thái Xác Minh': l.verificationStatus === 'verified' ? 'Hợp lệ' : 'Bị từ chối',
      'Đánh Giá Hiện Trường': l.overallStatus === 'normal' ? 'Bình thường' : 'Bất thường',
      'Ghi Chú': l.notes || '',
      'Có Sự Cố': l.hasIncidentCreated ? 'Có (Phiếu ' + l.incidentId + ')' : 'Không',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'NhatKyTuanTra');

    // Auto-fit column widths
    const maxProps = Object.keys(exportData[0] || {});
    worksheet['!cols'] = maxProps.map(() => ({ wch: 18 }));

    XLSX.writeFile(workbook, `BaoCao_TuanTra_AnNinh_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            Nhật Ký & Báo Cáo Tuần Tra Bất Biến
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Dữ liệu ghi nhận tự động từ máy chủ, không thể can thiệp chỉnh sửa thủ công
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <button
            onClick={handleExportExcel}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/40 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Xuất Excel (.xlsx)</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">In Báo Cáo</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        
        {/* Search input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo bảo vệ, điểm, mã sự kiện..."
            className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
          />
        </div>

        {/* Dropdown filters */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl focus:outline-hidden"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="verified">Hợp lệ (Đạt GPS)</option>
            <option value="rejected_distance">Bị từ chối GPS</option>
            <option value="rejected_replay">Bị từ chối Quét trùng</option>
          </select>

          <select
            value={filterShift}
            onChange={(e) => setFilterShift(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl focus:outline-hidden"
          >
            <option value="all">Tất cả ca trực</option>
            <option value="Sáng">Ca Sáng</option>
            <option value="Chiều">Ca Chiều</option>
            <option value="Đêm">Ca Đêm</option>
          </select>
        </div>

      </div>

      {/* Logs Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Mã Sự Kiện</th>
                <th className="py-3 px-4">Thời Gian Máy Chủ</th>
                <th className="py-3 px-4">Bảo Vệ</th>
                <th className="py-3 px-4">Điểm Tuần Tra</th>
                <th className="py-3 px-4">Khoảng Cách</th>
                <th className="py-3 px-4">Hiện Trường</th>
                <th className="py-3 px-4">Trạng Thái</th>
                <th className="py-3 px-4 text-right">Chi Tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredLogs.map((log) => {
                const isVerified = log.verificationStatus === 'verified';
                return (
                  <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-emerald-400">
                      {log.eventId}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                      {new Date(log.serverTimestamp).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-white block">{log.guardName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{log.guardId}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-200 block">{log.pointName}</span>
                      <span className="text-[10px] text-slate-400">{log.area}</span>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <span className="text-white font-bold">{log.distanceMeters}m</span>
                      <span className="text-[10px] text-slate-500 block">
                        ±{Math.round(log.clientCoordinates?.accuracy || 0)}m
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {log.overallStatus === 'normal' ? (
                        <span className="text-emerald-400 font-medium">Bình thường</span>
                      ) : (
                        <span className="text-rose-400 font-bold">Bất thường / Có sự cố</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Hợp lệ
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-400 border border-rose-800">
                          <XCircle className="w-3 h-3" /> Từ chối
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedLogForDetail(log)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                        title="Xem chi tiết"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Tổng số lượt ghi nhận: <strong>{filteredLogs.length}</strong></span>
          <span>Hệ thống lưu trữ chuẩn ISO/IEC 27001</span>
        </div>
      </div>

      {/* Log Detail Modal */}
      {selectedLogForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-emerald-400">
                  {selectedLogForDetail.eventId}
                </span>
                <h3 className="font-bold text-white text-sm">Chi Tiết Nhật Ký Tuần Tra</h3>
              </div>
              <button onClick={() => setSelectedLogForDetail(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase">Nhân viên:</span>
                    <p className="font-bold text-white">{selectedLogForDetail.guardName}</p>
                    <p className="font-mono text-[10px] text-emerald-400">{selectedLogForDetail.guardId}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase">Điểm tuần tra:</span>
                    <p className="font-bold text-white">{selectedLogForDetail.pointName}</p>
                    <p className="text-[10px] text-slate-400">{selectedLogForDetail.area}</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-700/60 grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase">Cự ly GPS:</span>
                    <p className="font-bold text-white">{selectedLogForDetail.distanceMeters}m</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase">Thời gian máy chủ:</span>
                    <p className="font-mono text-[11px] text-slate-300">
                      {new Date(selectedLogForDetail.serverTimestamp).toLocaleString('vi-VN')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Checklist items breakdown */}
              {selectedLogForDetail.checklistResults && selectedLogForDetail.checklistResults.length > 0 && (
                <div>
                  <h4 className="font-bold text-white mb-2">Hạng mục kiểm tra tại chỗ:</h4>
                  <div className="space-y-1.5">
                    {selectedLogForDetail.checklistResults.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded-xl bg-slate-800/40 border border-slate-700/60 flex items-center justify-between text-[11px]"
                      >
                        <span className="text-slate-300">{item.itemLabel}</span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-full text-[9px] ${
                            item.isOk
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : 'bg-rose-950 text-rose-400 border border-rose-800'
                          }`}
                        >
                          {item.isOk ? 'ĐẠT' : 'KHÔNG ĐẠT'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              {selectedLogForDetail.notes && (
                <div>
                  <h4 className="font-bold text-white mb-1">Ghi chú của bảo vệ:</h4>
                  <p className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 text-slate-300">
                    {selectedLogForDetail.notes}
                  </p>
                </div>
              )}

              {/* Photos */}
              {selectedLogForDetail.photoUrls && selectedLogForDetail.photoUrls.length > 0 && (
                <div>
                  <h4 className="font-bold text-white mb-1">Ảnh đính kèm:</h4>
                  <div className="flex gap-2">
                    {selectedLogForDetail.photoUrls.map((url, i) => (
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
            </div>

            <div className="p-4 bg-slate-800/90 border-t border-slate-700 flex justify-end">
              <button
                onClick={() => setSelectedLogForDetail(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
