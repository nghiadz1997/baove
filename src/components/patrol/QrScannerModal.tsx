'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { PatrolPoint } from '@/types';
import { Camera, X, RefreshCw, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (decodedText: string) => void;
  points: PatrolPoint[];
}

export function QrScannerModal({ isOpen, onClose, onScanSuccess, points }: QrScannerModalProps) {
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const scannerContainerId = 'qr-reader-viewport';

  useEffect(() => {
    if (!isOpen) {
      stopScanner();
      return;
    }

    handledRef.current = false;
    const timer = setTimeout(() => {
      startScanner();
    }, 250);

    return () => {
      clearTimeout(timer);
      stopScanner();
    };
  }, [isOpen]);

  const startScanner = async () => {
    try {
      setCameraError(null);
      setIsScanning(true);

      const html5QrCode = new Html5Qrcode(scannerContainerId);
      scannerRef.current = html5QrCode;

      const config = {
        fps: 12,
        qrbox: (viewW: number, viewH: number) => {
          const minEdge = Math.min(viewW, viewH);
          const size = Math.max(180, Math.floor(minEdge * 0.72));
          return { width: size, height: size };
        },
      };

      await html5QrCode.start(
        { facingMode: 'environment' },
        config,
        async (decodedText) => {
          if (handledRef.current) return;
          handledRef.current = true;
          await stopScanner();
          onScanSuccess(decodedText.trim());
        },
        () => {
          // ignore frame misses
        }
      );
    } catch (err: any) {
      console.warn('Lỗi bật camera:', err);
      setCameraError(
        'Không thể mở camera thiết bị (cần HTTPS hoặc cấp quyền Camera). Bạn có thể chọn điểm tuần tra trực tiếp bên dưới.'
      );
      setIsScanning(false);
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch (e) {
        // ignore
      }
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 bg-slate-800/80 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-white text-sm">Quét Mã QR Tuần Tra</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="p-4 flex flex-col items-center justify-center">
          <div className="relative w-full aspect-square max-w-[280px] rounded-2xl overflow-hidden bg-black border-2 border-emerald-500/50 shadow-inner flex items-center justify-center">
            <div id={scannerContainerId} className="w-full h-full" />
            
            {/* Overlay scan frame */}
            <div className="absolute inset-4 pointer-events-none border-2 border-dashed border-emerald-400/80 rounded-xl flex items-center justify-center">
              <span className="text-[11px] text-white/70 bg-black/60 px-2 py-1 rounded-md backdrop-blur-xs">
                Căn chỉnh mã QR vào ô vuông
              </span>
            </div>
          </div>

          {cameraError && (
            <div className="mt-3 p-3 bg-amber-950/40 border border-amber-800/60 rounded-xl text-amber-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}
        </div>

        {/* Điểm tuần tra hiện có */}
        <div className="p-4 bg-slate-950/60 border-t border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mb-2 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>Chọn điểm tuần tra (nếu thiết bị không mở được camera):</span>
          </div>
          {points.length === 0 ? (
            <p className="text-[11px] text-amber-400 py-2">
              Chưa có điểm tuần tra nào. Super Admin cần tạo điểm mới tại mục &quot;Điểm tuần tra &amp; QR&quot;.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 max-h-36 overflow-y-auto pr-1">
            {points.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  stopScanner();
                  onScanSuccess(p.qrSecretToken);
                }}
                className="w-full text-left p-2 rounded-xl bg-slate-800 hover:bg-emerald-950 hover:border-emerald-700 border border-slate-700/60 flex items-center justify-between text-slate-200 transition-colors"
              >
                <div>
                  <span className="font-semibold block text-emerald-300">{p.id}</span>
                  <span className="text-[11px] text-slate-400">{p.name}</span>
                </div>
                <span className="text-[10px] text-slate-400 bg-slate-900 px-2 py-0.5 rounded-md">
                  {p.area}
                </span>
              </button>
            ))}
          </div>
          )}
        </div>

      </div>
    </div>
  );
}
