'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PatrolPoint, PatrolPointStatus } from '@/types';

export interface MapPointWithStatus {
  point: PatrolPoint;
  status: PatrolPointStatus;
  label: string;
}

interface GooglePatrolMapProps {
  items: MapPointWithStatus[];
  selectedPointId?: string | null;
  onSelectPoint: (point: PatrolPoint) => void;
  userGps?: { latitude: number; longitude: number; accuracy: number } | null;
  mapLayer: 'roadmap' | 'satellite';
  focusCoords?: { latitude: number; longitude: number; zoom?: number } | null;
  onPickCoordinate?: (lat: number, lng: number) => void;
}

const STATUS_HEX: Record<PatrolPointStatus, string> = {
  completed: '#10b981',
  due_soon: '#3b82f6',
  overdue: '#f59e0b',
  incident: '#ef4444',
  rejected: '#a855f7',
  upcoming: '#64748b',
};

export default function GooglePatrolMap({
  items,
  selectedPointId,
  onSelectPoint,
  userGps,
  mapLayer,
  focusCoords,
  onPickCoordinate,
}: GooglePatrolMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  // Khởi tạo bản đồ Leaflet với Google Maps Tile
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const defaultCenter: [number, number] =
      items[0]?.point
        ? [items[0].point.latitude, items[0].point.longitude]
        : [10.74115, 106.67885]; // Trường CĐ Bách Khoa Nam Sài Gòn (47 Cao Lỗ)

    const map = L.map(containerRef.current, {
      center: defaultCenter,
      zoom: 18,
      maxZoom: 21,
      zoomControl: true,
    });

    const tileUrl =
      mapLayer === 'satellite'
        ? 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'
        : 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';

    const tile = L.tileLayer(tileUrl, {
      maxZoom: 21,
      attribution: 'Google Maps',
    }).addTo(map);

    const markersGroup = L.layerGroup().addTo(map);
    const userGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tile;
    markersLayerRef.current = markersGroup;
    userLayerRef.current = userGroup;

    // Fit bounds theo các điểm tuần tra nếu có nhiều hơn 1 điểm
    if (items.length > 1) {
      const bounds = L.latLngBounds(items.map((it) => [it.point.latitude, it.point.longitude]));
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 19 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // Chuyển lớp Google Maps (Đường phố / Vệ tinh)
  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;
    const tileUrl =
      mapLayer === 'satellite'
        ? 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}'
        : 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';
    tileLayerRef.current.setUrl(tileUrl);
  }, [mapLayer]);

  // Sự kiện click chọn tọa độ trên bản đồ (nếu có)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPickCoordinate) return;

    const handler = (e: L.LeafletMouseEvent) => {
      onPickCoordinate(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    };

    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [onPickCoordinate]);

  // Focus vào tọa độ khi người dùng chọn điểm hoặc bấm Định vị GPS
  useEffect(() => {
    if (!mapRef.current || !focusCoords) return;
    mapRef.current.flyTo(
      [focusCoords.latitude, focusCoords.longitude],
      focusCoords.zoom || 19,
      { duration: 0.7 }
    );
  }, [focusCoords]);

  // Vẽ các điểm tuần tra và vòng tròn bán kính cho phép
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    items.forEach(({ point, status, label }) => {
      const color = STATUS_HEX[status] || '#64748b';
      const isSelected = selectedPointId === point.id;

      // Vòng tròn bán kính GPS cho phép
      L.circle([point.latitude, point.longitude], {
        radius: point.allowedRadiusMeters,
        color,
        fillColor: color,
        fillOpacity: isSelected ? 0.25 : 0.12,
        weight: isSelected ? 2.5 : 1.2,
        dashArray: isSelected ? undefined : '4 4',
      }).addTo(group);

      // Marker HTML tùy chỉnh sắc nét
      const icon = L.divIcon({
        className: 'custom-patrol-marker',
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
            <div style="
              width:${isSelected ? '34px' : '28px'};
              height:${isSelected ? '34px' : '28px'};
              border-radius:12px;
              background:${color};
              border:${isSelected ? '3px solid #ffffff' : '2px solid #0f172a'};
              box-shadow:0 4px 12px rgba(0,0,0,0.45);
              display:flex;
              align-items:center;
              justify-content:center;
              color:#fff;
              font-weight:800;
              font-size:11px;
              font-family:monospace;
            ">QR</div>
            <div style="
              margin-top:3px;
              padding:1px 6px;
              border-radius:6px;
              background:rgba(15,23,42,0.92);
              color:#f8fafc;
              border:1px solid rgba(255,255,255,0.18);
              font-size:10px;
              font-weight:700;
              font-family:monospace;
              white-space:nowrap;
              box-shadow:0 2px 6px rgba(0,0,0,0.4);
            ">${point.id}</div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([point.latitude, point.longitude], { icon }).addTo(group);
      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>${point.name}</strong><br/>Trạng thái: ${label}<br/>Bán kính GPS: ${point.allowedRadiusMeters}m</div>`,
        { direction: 'top', offset: [0, -34] }
      );
      marker.on('click', () => {
        onSelectPoint(point);
      });
    });
  }, [items, selectedPointId, onSelectPoint]);

  // Vẽ vị trí GPS hiện tại của thiết bị người dùng
  useEffect(() => {
    const group = userLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (!userGps) return;

    // Vòng tròn sai số GPS thực tế
    L.circle([userGps.latitude, userGps.longitude], {
      radius: Math.min(userGps.accuracy, 200),
      color: '#38bdf8',
      fillColor: '#38bdf8',
      fillOpacity: 0.15,
      weight: 1.5,
    }).addTo(group);

    const userIcon = L.divIcon({
      className: 'user-gps-marker',
      html: `
        <div style="position:relative;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;">
          <div style="
            width:18px;
            height:18px;
            border-radius:9999px;
            background:#0284c7;
            border:3px solid #ffffff;
            box-shadow:0 0 0 6px rgba(56,189,248,0.35);
          "></div>
          <span style="
            margin-top:4px;
            padding:1px 6px;
            border-radius:6px;
            background:#0284c7;
            color:#ffffff;
            font-size:10px;
            font-weight:700;
            white-space:nowrap;
          ">Vị trí của bạn (±${Math.round(userGps.accuracy)}m)</span>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    L.marker([userGps.latitude, userGps.longitude], { icon: userIcon }).addTo(group);
  }, [userGps]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[420px] sm:h-[520px] rounded-2xl overflow-hidden border border-slate-800 z-10"
    />
  );
}
