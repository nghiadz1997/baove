'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { dataService } from '@/lib/services/dataService';
import { calculateHaversineDistanceMeters, formatDistance } from '@/lib/geo/haversine';
import { PatrolPoint, PatrolLog, Incident, PatrolPointStatus } from '@/types';
import {
  MapPin,
  Clock,
  Filter,
  Layers,
  Compass,
  LocateFixed,
  ExternalLink,
  Map as MapIcon,
  Satellite,
  Copy,
  CheckCircle2,
  Crosshair,
} from 'lucide-react';

const GooglePatrolMap = dynamic(() => import('@/components/map/GooglePatrolMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[420px] sm:h-[520px] rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-xs text-slate-400">
      Đang tải bản đồ Google Maps & Định vị GPS...
    </div>
  ),
});

export default function PatrolMapPage() {
  const [points, setPoints] = useState<PatrolPoint[]>([]);
  const [logs, setLogs] = useState<PatrolLog[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);

  // Filter & Map States
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPoint, setSelectedPoint] = useState<PatrolPoint | null>(null);
  const [mapLayer, setMapLayer] = useState<'roadmap' | 'satellite'>('satellite');
  const [focusCoords, setFocusCoords] = useState<{ latitude: number; longitude: number; zoom?: number } | null>(null);

  // Live GPS State
  const [userGps, setUserGps] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Pick coordinate mode
  const [pickMode, setPickMode] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);

  useEffect(() => {
    const unsubPoints = dataService.subscribe<PatrolPoint[]>('patrol_points_v2', setPoints);
    const unsubLogs = dataService.subscribe<PatrolLog[]>('patrol_logs_v2', setLogs);
    const unsubIncidents = dataService.subscribe<Incident[]>('patrol_incidents_v2', setIncidents);

    locateMe(false);

    return () => {
      unsubPoints();
      unsubLogs();
      unsubIncidents();
    };
  }, []);

  const locateMe = (flyTo = true) => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsError('Trình duyệt không hỗ trợ GPS.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setUserGps(coords);
        setGpsError(null);
        setIsLocating(false);
        if (flyTo) {
          setFocusCoords({ latitude: coords.latitude, longitude: coords.longitude, zoom: 19 });
        }
      },
      (err) => {
        setGpsError(`Chưa lấy được GPS thiết bị (${err.message}). Hãy bật quyền Vị trí.`);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const getPointStatus = useCallback(
    (point: PatrolPoint): {
      status: PatrolPointStatus;
      label: string;
      color: string;
      bg: string;
      border: string;
    } => {
      const hasActiveIncident = incidents.some(
        (i) => i.pointId === point.id && i.status !== 'resolved' && i.status !== 'closed'
      );
      if (hasActiveIncident) {
        return {
          status: 'incident',
          label: 'Đang có sự cố',
          color: 'text-rose-400',
          bg: 'bg-rose-500',
          border: 'border-rose-400',
        };
      }

      const verifiedLog = logs.find(
        (l) => l.pointId === point.id && l.verificationStatus === 'verified'
      );
      if (verifiedLog) {
        return {
          status: 'completed',
          label: 'Đã hoàn thành',
          color: 'text-emerald-400',
          bg: 'bg-emerald-500',
          border: 'border-emerald-400',
        };
      }

      return {
        status: 'upcoming',
        label: 'Chưa quét',
        color: 'text-slate-300',
        bg: 'bg-slate-500',
        border: 'border-slate-500',
      };
    },
    [incidents, logs]
  );

  const areas = useMemo(() => ['all', ...Array.from(new Set(points.map((p) => p.area)))], [points]);

  const filteredPointsWithStatus = useMemo(() => {
    return points
      .filter((p) => {
        if (selectedArea !== 'all' && p.area !== selectedArea) return false;
        if (selectedStatus !== 'all') {
          const { status } = getPointStatus(p);
          if (status !== selectedStatus) return false;
        }
        return true;
      })
      .map((p) => {
        const info = getPointStatus(p);
        return {
          point: p,
          status: info.status,
          label: info.label,
        };
      });
  }, [points, selectedArea, selectedStatus, getPointStatus]);

  const handleSelectPoint = useCallback((point: PatrolPoint) => {
    setSelectedPoint(point);
    setFocusCoords({ latitude: point.latitude, longitude: point.longitude, zoom: 19 });
  }, []);

  const handlePickCoordinate = useCallback(
    (lat: number, lng: number) => {
      if (!pickMode) return;
      setPickedCoords({ lat, lng });
    },
    [pickMode]
  );

  const handleCopyCoords = (lat: number, lng: number) => {
    navigator.clipboard?.writeText(`${lat}, ${lng}`);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Top Header & Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <MapPin className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-white">
              Bản Đồ Tuần Tra Google Maps & GPS Thực Tế
            </h1>
            <p className="text-xs text-slate-400">
              Hiển thị tọa độ vệ tinh/đường phố WGS-84, bán kính GPS cho phép và vị trí hiện tại
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs w-full lg:w-auto">
          <div className="flex items-center gap-1.5 bg-slate-800 px-3 py-2 rounded-xl border border-slate-700">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-hidden text-xs"
            >
              <option value="all" className="bg-slate-900">Tất cả khu vực</option>
              {areas.filter((a) => a !== 'all').map((a) => (
                <option key={a} value={a} className="bg-slate-900">{a}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-800 px-3 py-2 rounded-xl border border-slate-700">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-hidden text-xs"
            >
              <option value="all" className="bg-slate-900">Tất cả trạng thái</option>
              <option value="completed" className="bg-slate-900">Đã hoàn thành</option>
              <option value="incident" className="bg-slate-900">Đang có sự cố</option>
              <option value="upcoming" className="bg-slate-900">Chưa quét</option>
            </select>
          </div>

          <button
            onClick={() => locateMe(true)}
            disabled={isLocating}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold shadow-md transition-colors disabled:opacity-60"
          >
            <LocateFixed className="w-4 h-4" />
            <span>{isLocating ? 'Đang định vị...' : 'Định vị GPS của tôi'}</span>
          </button>
        </div>
      </div>

      {/* Main Map View + Details Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Google Maps Container */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
          {/* Toolbar trên bản đồ */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500" /> Đã hoàn thành
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500" /> Có sự cố
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-500" /> Chưa quét
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-sky-400" /> Vị trí của bạn
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setMapLayer('roadmap')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-semibold border transition-colors ${
                  mapLayer === 'roadmap'
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Đường phố</span>
              </button>
              <button
                onClick={() => setMapLayer('satellite')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-semibold border transition-colors ${
                  mapLayer === 'satellite'
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Satellite className="w-3.5 h-3.5" />
                <span>Vệ tinh</span>
              </button>
              <button
                onClick={() => setPickMode((v) => !v)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-semibold border transition-colors ${
                  pickMode
                    ? 'bg-amber-600 text-white border-amber-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
                title="Bấm lên bản đồ để lấy tọa độ GPS"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Chấm tọa độ</span>
              </button>
            </div>
          </div>

          {pickMode && (
            <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                Chế độ lấy tọa độ đang bật: <strong>Chạm lên bất kỳ vị trí nào trên bản đồ</strong> để lấy GPS chính xác.
              </span>
              {pickedCoords && (
                <button
                  onClick={() => handleCopyCoords(pickedCoords.lat, pickedCoords.lng)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-emerald-400 font-mono font-bold border border-slate-700"
                >
                  {copiedToast ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {pickedCoords.lat}, {pickedCoords.lng}
                  </span>
                </button>
              )}
            </div>
          )}

          <GooglePatrolMap
            items={filteredPointsWithStatus}
            selectedPointId={selectedPoint?.id}
            onSelectPoint={handleSelectPoint}
            userGps={userGps}
            mapLayer={mapLayer}
            focusCoords={focusCoords}
            onPickCoordinate={handlePickCoordinate}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
            <span className="flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-emerald-400" />
              {userGps ? (
                <span>
                  GPS của bạn:{' '}
                  <strong className="font-mono text-sky-400">
                    {userGps.latitude.toFixed(6)}, {userGps.longitude.toFixed(6)}
                  </strong>{' '}
                  (±{Math.round(userGps.accuracy)}m)
                </span>
              ) : (
                <span>{gpsError || 'Đang chờ tín hiệu GPS thiết bị...'}</span>
              )}
            </span>
            <span>Hiển thị {filteredPointsWithStatus.length} / {points.length} điểm</span>
          </div>
        </div>

        {/* Right Panel: Selected Point Details & Quick List */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col justify-between space-y-4">
          {selectedPoint ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between pb-3 border-b border-slate-800">
                <div>
                  <span className="text-xs font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded-md border border-emerald-800/80">
                    {selectedPoint.id}
                  </span>
                  <h3 className="text-base font-bold text-white mt-1.5">{selectedPoint.name}</h3>
                  <p className="text-xs text-slate-400">
                    {selectedPoint.area} • {selectedPoint.floor || 'Mặt đất'}
                  </p>
                </div>
                {(() => {
                  const info = getPointStatus(selectedPoint);
                  return (
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase border ${info.color} ${info.border} bg-slate-950`}>
                      {info.label}
                    </span>
                  );
                })()}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-800/50">
                  <span className="text-slate-400">Tọa độ GPS:</span>
                  <button
                    onClick={() => handleCopyCoords(selectedPoint.latitude, selectedPoint.longitude)}
                    className="font-mono text-slate-200 hover:text-emerald-400 flex items-center gap-1"
                    title="Sao chép tọa độ"
                  >
                    <span>{selectedPoint.latitude}, {selectedPoint.longitude}</span>
                    <Copy className="w-3 h-3" />
                  </button>
                </div>

                {userGps && (
                  <div className="flex justify-between py-1 border-b border-slate-800/50">
                    <span className="text-slate-400">Cách vị trí của bạn:</span>
                    <span className="font-mono font-bold text-sky-400">
                      {formatDistance(
                        calculateHaversineDistanceMeters(
                          userGps.latitude,
                          userGps.longitude,
                          selectedPoint.latitude,
                          selectedPoint.longitude
                        )
                      )}
                    </span>
                  </div>
                )}

                <div className="flex justify-between py-1 border-b border-slate-800/50">
                  <span className="text-slate-400">Bán kính cho phép:</span>
                  <span className="font-semibold text-emerald-400">
                    {selectedPoint.allowedRadiusMeters} mét
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/50">
                  <span className="text-slate-400">Sai số GPS tối đa:</span>
                  <span className="font-mono text-slate-200">
                    &lt; {selectedPoint.maxGpsAccuracyMeters} mét
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">Lần quét gần nhất:</span>
                  <span className="text-slate-300">
                    {selectedPoint.lastScannedAt
                      ? new Date(selectedPoint.lastScannedAt).toLocaleTimeString('vi-VN')
                      : 'Chưa có'}
                  </span>
                </div>
              </div>

              {/* Open Google Maps Directions */}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPoint.latitude},${selectedPoint.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Mở Google Maps Chỉ Đường</span>
              </a>

              {/* Recent Logs */}
              <div className="pt-2">
                <h4 className="text-xs font-bold text-white mb-2 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  Nhật ký quét gần đây:
                </h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {logs.filter((l) => l.pointId === selectedPoint.id).length === 0 ? (
                    <p className="text-[11px] text-slate-500">Chưa có lượt quét nào tại điểm này.</p>
                  ) : (
                    logs
                      .filter((l) => l.pointId === selectedPoint.id)
                      .slice(0, 3)
                      .map((log) => (
                        <div
                          key={log.id}
                          className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-[11px] flex items-center justify-between"
                        >
                          <div>
                            <span className="font-semibold text-slate-200 block">{log.guardName}</span>
                            <span className="text-slate-400 text-[10px]">
                              {new Date(log.serverTimestamp).toLocaleTimeString('vi-VN')} • Cự ly {log.distanceMeters}m
                            </span>
                          </div>
                          <span className="text-emerald-400 font-bold text-[10px]">✓ HỢP LỆ</span>
                        </div>
                      ))
                  )}
                </div>
              </div>

              <button
                onClick={() => setSelectedPoint(null)}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
              >
                Xem danh sách tất cả điểm
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                Danh sách điểm tuần tra ({filteredPointsWithStatus.length})
              </h3>
              <p className="text-xs text-slate-400">
                Chọn một điểm bên dưới hoặc chạm vào marker trên bản đồ Google Maps để xem chi tiết.
              </p>

              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {filteredPointsWithStatus.map(({ point, label }) => {
                  const dist = userGps
                    ? calculateHaversineDistanceMeters(
                        userGps.latitude,
                        userGps.longitude,
                        point.latitude,
                        point.longitude
                      )
                    : null;
                  return (
                    <button
                      key={point.id}
                      onClick={() => handleSelectPoint(point)}
                      className="w-full text-left p-3 rounded-2xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-emerald-400">{point.id}</span>
                        <span className="text-[10px] text-slate-400">
                          {dist !== null ? `Cách ${formatDistance(dist)}` : label}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white line-clamp-1">{point.name}</p>
                      <p className="text-[11px] text-slate-400">{point.area}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
