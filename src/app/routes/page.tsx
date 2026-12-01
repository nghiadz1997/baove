'use client';

import React, { useState, useEffect } from 'react';
import { dataService } from '@/lib/services/dataService';
import { PatrolRoute, PatrolPoint } from '@/types';
import { Compass, Plus, MapPin, Clock, ArrowRight, X, Check } from 'lucide-react';

export default function RoutesPage() {
  const [routes, setRoutes] = useState<PatrolRoute[]>([]);
  const [points, setPoints] = useState<PatrolPoint[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [routeForm, setRouteForm] = useState({
    name: '',
    description: '',
    estimatedDurationMinutes: 40,
    pointIds: [] as string[],
    allowFlexibleOrder: false,
  });

  useEffect(() => {
    const unsubRoutes = dataService.subscribe<PatrolRoute[]>('patrol_routes_v1', setRoutes);
    const unsubPoints = dataService.subscribe<PatrolPoint[]>('patrol_points_v1', setPoints);

    return () => {
      unsubRoutes();
      unsubPoints();
    };
  }, []);

  const handleTogglePointSelection = (pointId: string) => {
    setRouteForm((prev) => {
      const exists = prev.pointIds.includes(pointId);
      if (exists) {
        return { ...prev, pointIds: prev.pointIds.filter((id) => id !== pointId) };
      } else {
        return { ...prev, pointIds: [...prev.pointIds, pointId] };
      }
    });
  };

  const handleSaveRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeForm.name || routeForm.pointIds.length === 0) {
      alert('Vui lòng nhập tên lộ trình và chọn ít nhất 1 điểm tuần tra.');
      return;
    }

    const newRoute: PatrolRoute = {
      id: `ROUTE-0${routes.length + 1}`,
      name: routeForm.name,
      description: routeForm.description,
      pointIds: routeForm.pointIds,
      estimatedDurationMinutes: routeForm.estimatedDurationMinutes,
      allowFlexibleOrder: routeForm.allowFlexibleOrder,
    };

    dataService.saveRoute(newRoute);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-emerald-400" />
            Lộ Trình & Tuyến Tuần Tra An Ninh
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Thiết lập danh sách điểm tuần tra, thứ tự bắt buộc và thời gian dự kiến cho từng ca
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-900/40 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo Lộ Trình Mới</span>
        </button>
      </div>

      {/* Routes List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {routes.map((route) => {
          return (
            <div
              key={route.id}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-lg space-y-4 hover:border-slate-700 transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950 px-2.5 py-0.5 rounded-md border border-emerald-800">
                    {route.id}
                  </span>
                  <span className="text-xs text-slate-400 flex items-center gap-1 font-mono">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    Dự kiến: {route.estimatedDurationMinutes} phút
                  </span>
                </div>

                <h3 className="text-base font-bold text-white">{route.name}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {route.description || 'Tuyến kiểm tra đảm bảo an toàn an ninh cơ sở.'}
                </p>

                {/* Point Sequencing Badge flow */}
                <div className="space-y-2 pt-2">
                  <span className="text-[11px] font-semibold text-slate-300 block">
                    Thứ tự các điểm tuần tra ({route.pointIds.length} điểm):
                  </span>

                  <div className="space-y-2">
                    {route.pointIds.map((pid, idx) => {
                      const point = points.find((p) => p.id === pid);
                      return (
                        <div
                          key={pid}
                          className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs"
                        >
                          <span className="w-5 h-5 rounded-md bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-mono text-emerald-300 font-semibold text-[11px]">
                            {pid}
                          </span>
                          <span className="text-slate-300 truncate font-medium">
                            {point?.name || pid}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>
                  {route.allowFlexibleOrder ? 'Linh hoạt thứ tự' : 'Thứ tự nghiêm ngặt (Bắt buộc)'}
                </span>
                <span className="text-emerald-400 font-semibold">Đang kích hoạt</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Route Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-200">
            <div className="p-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">Tạo Tuyến Lộ Trình Mới</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoute} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Tên lộ trình:</label>
                <input
                  type="text"
                  value={routeForm.name}
                  onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
                  placeholder="Ví dụ: Tuyến Tuần Tra Ban Đêm - Tòa Nhà A & Hầm Xe"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Mô tả mục tiêu:</label>
                <textarea
                  value={routeForm.description}
                  onChange={(e) => setRouteForm({ ...routeForm, description: e.target.value })}
                  rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Thời gian hoàn thành dự kiến (phút):
                </label>
                <input
                  type="number"
                  value={routeForm.estimatedDurationMinutes}
                  onChange={(e) => setRouteForm({ ...routeForm, estimatedDurationMinutes: parseInt(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                  min="10"
                  max="180"
                  required
                />
              </div>

              {/* Point selector */}
              <div>
                <label className="block text-slate-300 font-semibold mb-2">
                  Chọn các điểm thuộc lộ trình (Chạm để chọn/bỏ chọn):
                </label>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {points.map((p) => {
                    const isSelected = routeForm.pointIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleTogglePointSelection(p.id)}
                        className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                          isSelected
                            ? 'bg-emerald-950/60 border-emerald-600 text-white'
                            : 'bg-slate-800/40 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <div>
                          <span className="font-mono font-bold mr-2 text-emerald-400">{p.id}</span>
                          <span className="font-medium">{p.name}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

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
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Lưu Lộ Trình
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
