'use client';

import React, { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { dataService } from '@/lib/services/dataService';
import { NSG_CAMPUS_CATALOG, FLOOR_OPTIONS } from '@/lib/services/campusCatalog';
import { PatrolPoint, ChecklistCategory, Facility } from '@/types';
import {
  Navigation,
  Plus,
  QrCode,
  Printer,
  Lock,
  Unlock,
  MapPin,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  LocateFixed,
  AlertTriangle,
  Download,
} from 'lucide-react';

export default function PatrolPointsPage() {
  const [points, setPoints] = useState<PatrolPoint[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [selectedPointForQr, setSelectedPointForQr] = useState<PatrolPoint | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPoint, setEditingPoint] = useState<PatrolPoint | null>(null);
  const [selectedCampusId, setSelectedCampusId] = useState<string>(NSG_CAMPUS_CATALOG[0].facilityId);
  const [selectedZone, setSelectedZone] = useState<string>(NSG_CAMPUS_CATALOG[0].zones[0]);

  // Form states
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    description: '',
    area: '',
    floor: '',
    latitude: 10.7725,
    longitude: 106.6980,
    allowedRadiusMeters: 30,
    maxGpsAccuracyMeters: 40,
    checklistType: 'gate' as ChecklistCategory,
    status: 'active' as 'active' | 'locked',
  });

  const printAreaRef = useRef<HTMLDivElement>(null);

  const [syncWarning, setSyncWarning] = useState<string | null>(null);

  useEffect(() => {
    const unsub = dataService.subscribe<PatrolPoint[]>('patrol_points_v3', setPoints);
    const unsubFac = dataService.subscribe<Facility[]>('patrol_facilities_v3', setFacilities);
    void dataService.syncPointsFromFirestore();
    return () => {
      unsub();
      unsubFac();
    };
  }, []);

  const campusOptions = React.useMemo(() => {
    const map = new Map<string, { facilityId: string; facilityName: string; zones: string[] }>();
    NSG_CAMPUS_CATALOG.forEach((c) => {
      map.set(c.facilityId, { facilityId: c.facilityId, facilityName: c.facilityName, zones: c.zones });
    });
    facilities.forEach((f) => {
      if (!Array.from(map.values()).some((x) => x.facilityName === f.name)) {
        map.set(f.id, {
          facilityId: f.id,
          facilityName: f.name,
          zones: ['Cổng chính', 'Khu Giảng đường / Văn phòng', 'Bãi giữ xe', 'Khu Kỹ thuật & PCCC'],
        });
      }
    });
    return Array.from(map.values());
  }, [facilities]);

  const activeCampusObj = campusOptions.find((c) => c.facilityId === selectedCampusId) || campusOptions[0];

  const openAddModal = () => {
    setEditingPoint(null);
    const defaultCampus = campusOptions[0];
    const defaultZone = defaultCampus.zones[0] || 'Cổng chính';
    setSelectedCampusId(defaultCampus.facilityId);
    setSelectedZone(defaultZone);
    setFormData({
      id: `NSG-PT-${Math.floor(100 + Math.random() * 900)}`,
      name: '',
      description: '',
      area: `${defaultCampus.facilityName} • ${defaultZone}`.slice(0, 100),
      floor: FLOOR_OPTIONS[0],
      latitude: 10.74115,
      longitude: 106.67885,
      allowedRadiusMeters: 30,
      maxGpsAccuracyMeters: 40,
      checklistType: 'door',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEditModal = (p: PatrolPoint) => {
    setEditingPoint(p);
    setFormData({
      id: p.id,
      name: p.name,
      description: p.description || '',
      area: p.area,
      floor: p.floor || '',
      latitude: p.latitude,
      longitude: p.longitude,
      allowedRadiusMeters: p.allowedRadiusMeters,
      maxGpsAccuracyMeters: p.maxGpsAccuracyMeters,
      checklistType: p.checklistType,
      status: p.status,
    });
    setModalOpen(true);
  };

  const handleFetchCurrentGps = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setFormData((prev) => ({
            ...prev,
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
          }));
        },
        (err) => alert('Không thể lấy tọa độ: ' + err.message),
        { enableHighAccuracy: true }
      );
    }
  };

  const handleSavePoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.id) {
      alert('Vui lòng nhập đầy đủ Mã điểm và Tên điểm.');
      return;
    }

    const pointToSave: PatrolPoint = {
      ...formData,
      qrSecretToken: editingPoint ? editingPoint.qrSecretToken : `sec_${formData.id.toLowerCase()}_${Date.now().toString(36)}`,
    };

    const res = await dataService.savePointAsync(pointToSave);
    if (!res.ok) {
      setSyncWarning(res.error || 'Không thể đồng bộ điểm lên Firestore.');
    } else {
      setSyncWarning(null);
    }
    setModalOpen(false);
  };

  const handleToggleLock = (point: PatrolPoint) => {
    const updated: PatrolPoint = {
      ...point,
      status: point.status === 'active' ? 'locked' : 'active',
    };
    dataService.savePoint(updated);
  };

  const handleDeletePoint = (id: string) => {
    if (confirm(`Bạn có chắc chắn muốn xóa điểm ${id}?`)) {
      dataService.deletePoint(id);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Navigation className="w-5 h-5 text-emerald-400" />
            Quản Lý Điểm Tuần Tra & Thẻ Mã QR
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Thiết lập tọa độ WGS-84, bán kính GPS cho phép, và tạo thẻ QR in ấn tiêu chuẩn
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-900/40 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Điểm Tuần Tra Mới</span>
        </button>
      </div>

      {syncWarning && (
        <div className="p-4 rounded-2xl bg-rose-950/50 border border-rose-800 text-rose-200 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <div>
            <strong className="block text-rose-300">Chưa đồng bộ được lên Firestore Cloud:</strong>
            <span>{syncWarning}</span>
          </div>
        </div>
      )}

      {/* Points Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-400">
            Tổng số điểm tuần tra: <strong className="text-white">{points.length}</strong>
          </span>
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
          >
            <option value="all">Tất cả 7 cơ sở &amp; khu vực</option>
            {campusOptions.map((c) => (
              <option key={c.facilityId} value={c.facilityName}>
                {c.facilityName}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Mã Điểm</th>
                <th className="py-3 px-4">Tên Điểm &amp; Cơ Sở / Khu Vực</th>
                <th className="py-3 px-4">Tọa Độ GPS</th>
                <th className="py-3 px-4">Bán Kính &amp; Sai Số</th>
                <th className="py-3 px-4">Loại Kiểm Tra</th>
                <th className="py-3 px-4">Trạng Thái</th>
                <th className="py-3 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {points.filter((p) => areaFilter === 'all' || p.area.includes(areaFilter)).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-slate-400">
                    <p className="text-sm font-semibold text-white mb-1">Chưa có điểm tuần tra nào</p>
                    <p className="text-xs text-slate-400 mb-3">
                      Hãy bấm <strong>Thêm Điểm Tuần Tra Mới</strong> để tạo điểm GPS &amp; mã QR thật.
                    </p>
                    <button
                      onClick={openAddModal}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                    >
                      + Tạo Điểm Tuần Tra Đầu Tiên
                    </button>
                  </td>
                </tr>
              ) : (
                points
                  .filter((p) => areaFilter === 'all' || p.area.includes(areaFilter))
                  .map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                    {p.id}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-white block text-sm">{p.name}</span>
                    <span className="text-[11px] text-slate-400">{p.area} • {p.floor || 'Mặt đất'}</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px]">
                    {p.latitude}, {p.longitude}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <span className="text-emerald-400 font-bold">{p.allowedRadiusMeters}m</span>
                    <span className="text-slate-500 block text-[10px]">Sai số &lt; {p.maxGpsAccuracyMeters}m</span>
                  </td>
                  <td className="py-3 px-4 uppercase text-[11px] font-semibold text-slate-300">
                    {p.checklistType}
                  </td>
                  <td className="py-3 px-4">
                    {p.status === 'active' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800">
                        Hoạt động
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-950 text-rose-400 border border-rose-800">
                        Tạm khóa
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* View & Print QR */}
                      <button
                        onClick={() => setSelectedPointForQr(p)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-emerald-950 hover:text-emerald-400 text-slate-300 transition-colors"
                        title="Tạo & In thẻ QR"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>

                      {/* Toggle Lock */}
                      <button
                        onClick={() => handleToggleLock(p)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          p.status === 'active'
                            ? 'bg-slate-800 hover:bg-amber-950 hover:text-amber-400 text-slate-300'
                            : 'bg-rose-950 text-rose-300 hover:bg-emerald-950 hover:text-emerald-300'
                        }`}
                        title={p.status === 'active' ? 'Khóa mã QR' : 'Mở khóa'}
                      >
                        {p.status === 'active' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>

                      {/* Edit */}
                      <button
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => handleDeletePoint(p.id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 hover:text-rose-400 text-slate-400 transition-colors"
                        title="Xóa điểm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Point Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl my-auto text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">
                {editingPoint ? 'Chỉnh Sửa Điểm Tuần Tra' : 'Thêm Điểm Tuần Tra Mới'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePoint} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Mã điểm (ID):</label>
                  <input
                    type="text"
                    value={formData.id}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    disabled={!!editingPoint}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Tầng / Vị trí cụ thể:</label>
                  <select
                    value={FLOOR_OPTIONS.includes(formData.floor) ? formData.floor : '__custom'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom') {
                        setFormData({ ...formData, floor: e.target.value });
                      }
                    }}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    {FLOOR_OPTIONS.map((fl) => (
                      <option key={fl} value={fl}>{fl}</option>
                    ))}
                    <option value="__custom">Nhập vị trí khác...</option>
                  </select>
                </div>
              </div>

              {/* Chọn Cơ sở & Khu vực chi tiết */}
              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-3">
                <div>
                  <label className="block text-emerald-400 font-semibold mb-1">
                    Chọn Cơ sở (1 trong 7 cơ sở của Trường):
                  </label>
                  <select
                    value={selectedCampusId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedCampusId(nextId);
                      const found = campusOptions.find((c) => c.facilityId === nextId);
                      if (found) {
                        const firstZone = found.zones[0] || '';
                        setSelectedZone(firstZone);
                        setFormData((prev) => ({
                          ...prev,
                          area: `${found.facilityName} • ${firstZone}`.slice(0, 100),
                        }));
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    {campusOptions.map((c) => (
                      <option key={c.facilityId} value={c.facilityId}>
                        {c.facilityName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Khu vực / Tòa nhà tại cơ sở:
                  </label>
                  <select
                    value={activeCampusObj.zones.includes(selectedZone) ? selectedZone : '__custom'}
                    onChange={(e) => {
                      const z = e.target.value;
                      if (z !== '__custom') {
                        setSelectedZone(z);
                        setFormData((prev) => ({
                          ...prev,
                          area: `${activeCampusObj.facilityName} • ${z}`.slice(0, 100),
                        }));
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white mb-2"
                  >
                    {activeCampusObj.zones.map((z) => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                    <option value="__custom">Nhập tên khu vực tùy chỉnh bên dưới...</option>
                  </select>

                  <input
                    type="text"
                    maxLength={100}
                    value={formData.area}
                    onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                    placeholder="Tên cơ sở & khu vực hiển thị chi tiết"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Tên điểm tuần tra:</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ví dụ: Trạm bơm cứu hỏa & Tủ điều khiển"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Ghi chú vị trí / Hướng dẫn bảo vệ:</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white"
                />
              </div>

              {/* GPS Coordinates with Quick Autofill Button */}
              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-emerald-400" />
                    Tọa độ GPS WGS-84
                  </span>
                  <button
                    type="button"
                    onClick={handleFetchCurrentGps}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    Lấy GPS thực tế của tôi
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Vĩ độ (Latitude):</span>
                    <input
                      type="number"
                      step="0.000001"
                      value={formData.latitude}
                      onChange={(e) => setFormData({ ...formData, latitude: parseFloat(e.target.value) })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                      required
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Kinh độ (Longitude):</span>
                    <input
                      type="number"
                      step="0.000001"
                      value={formData.longitude}
                      onChange={(e) => setFormData({ ...formData, longitude: parseFloat(e.target.value) })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Radius & Accuracy Thresholds */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Bán kính cho phép (mét):
                  </label>
                  <input
                    type="number"
                    value={formData.allowedRadiusMeters}
                    onChange={(e) => setFormData({ ...formData, allowedRadiusMeters: parseInt(e.target.value) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    min="10"
                    max="200"
                    required
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Khuyến nghị: 30 - 50m</span>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Sai số GPS tối đa (mét):
                  </label>
                  <input
                    type="number"
                    value={formData.maxGpsAccuracyMeters}
                    onChange={(e) => setFormData({ ...formData, maxGpsAccuracyMeters: parseInt(e.target.value) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                    min="10"
                    max="100"
                    required
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Ngăn GPS trôi dạt: &lt; 40m</span>
                </div>
              </div>

              {/* Checklist Category */}
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Biểu mẫu Checklist khi quét:
                </label>
                <select
                  value={formData.checklistType}
                  onChange={(e) => setFormData({ ...formData, checklistType: e.target.value as ChecklistCategory })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="gate">Kiểm tra Cổng kiểm soát & Barie</option>
                  <option value="door">Kiểm tra Cửa phòng & Khóa an toàn</option>
                  <option value="parking">Kiểm tra Bãi đỗ xe & Hầm xe</option>
                  <option value="hallway">Kiểm tra Hành lang & Cửa chống cháy</option>
                  <option value="equipment">Kiểm tra Phòng kỹ thuật & Trạm biến áp</option>
                  <option value="fire_safety">Kiểm tra Thiết bị PCCC & Bơm cứu hỏa</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Lưu Điểm Tuần Tra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable QR Code Badge Modal */}
      {selectedPointForQr && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">Thẻ In QR Tuần Tra Chuẩn</h3>
              <button onClick={() => setSelectedPointForQr(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Industrial Printable Badge Box */}
            <div className="p-6 flex flex-col items-center justify-center">
              <div
                ref={printAreaRef}
                className="w-full bg-white text-slate-950 rounded-2xl p-5 border-4 border-slate-900 shadow-2xl flex flex-col items-center text-center space-y-3 print:border-none print:shadow-none"
              >
                <div className="border-b-2 border-slate-900 pb-2 w-full">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-600 block">
                    SMART SECURITY PATROL
                  </span>
                  <h4 className="font-black text-sm text-slate-900 leading-tight">
                    ĐIỂM TUẦN TRA AN NINH
                  </h4>
                </div>

                <div className="p-3 bg-white border-2 border-slate-300 rounded-xl shadow-inner">
                  <QRCodeSVG
                    value={selectedPointForQr.qrSecretToken}
                    size={170}
                    level="H"
                    includeMargin={true}
                  />
                </div>

                <div className="space-y-1 w-full">
                  <span className="font-mono font-black text-base tracking-wider bg-slate-950 text-white px-3 py-1 rounded-md inline-block">
                    {selectedPointForQr.id}
                  </span>
                  <p className="font-bold text-xs text-slate-900 mt-1">
                    {selectedPointForQr.name}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {selectedPointForQr.area} • {selectedPointForQr.floor || 'Mặt đất'}
                  </p>
                </div>

                <div className="w-full pt-2 border-t border-slate-200 text-[9px] text-slate-500 leading-snug">
                  <p>Bảo vệ mở app và quét mã này khi đi tuần.</p>
                  <p>Hệ thống tự động xác minh tọa độ GPS & Chống giả mạo.</p>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-800/90 border-t border-slate-700 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono">
                Bán kính: {selectedPointForQr.allowedRadiusMeters}m
              </span>
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-lg"
              >
                <Printer className="w-4 h-4" />
                <span>In Thẻ Mã QR</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
