import { useState, useEffect, useRef, ChangeEvent } from 'react';
import {
  X,
  MapPin,
  Loader2,
  Camera,
  QrCode,
  ImageUp,
  VideoOff,
  Building2,
  Layers,
  Users,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import jsQR from 'jsqr';
import { resolveTable } from '../lib/api';
import { decodeQrFromImageFile, extractQrToken } from '../lib/qr';
import { ScannedLocation } from '../types';

interface TableModalProps {
  isOpen: boolean;
  onClose: () => void;
  scannedLocation: ScannedLocation | null;
  onLocationResolved: (location: ScannedLocation) => void;
}

function formatLocationType(type?: string): string {
  switch (type) {
    case 'ROOM':
      return 'Hotel Room';
    case 'RESTAURANT_TABLE':
      return 'Dining Table';
    case 'BAR_TABLE':
      return 'Bar & Lounge Table';
    case 'TERRACE':
      return 'Terrace Seating';
    case 'POOL':
      return 'Poolside Area';
    case 'LOBBY':
      return 'Lobby Lounge';
    default:
      return type ? type.replace(/_/g, ' ') : 'Dining Location';
  }
}

export function TableModal({
  isOpen,
  onClose,
  scannedLocation,
  onLocationResolved,
}: TableModalProps) {
  const [mode, setMode] = useState<'scan' | 'details'>(scannedLocation ? 'details' : 'scan');
  const [isResolving, setIsResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scannerStatus, setScannerStatus] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsScanning(false);
  };

  const resolveTokenValue = async (rawValue: string) => {
    const token = extractQrToken(rawValue);
    if (!token) {
      setResolveError('No valid QR code found.');
      return;
    }
    setIsResolving(true);
    setResolveError(null);
    try {
      const res = await resolveTable(token);
      if (res.success && res.data) {
        const d = res.data;
        const resolved: ScannedLocation = {
          tableId: d.tableId,
          locationId: d.locationId,
          qrToken: token,
          tableNumber: d.tableNumber,
          label: d.label || `Table ${d.tableNumber}`,
          locationType: d.locationType,
          floor: d.floor ?? null,
          roomNumber: d.roomNumber ?? null,
          zone: d.zone ?? null,
          area: d.area ?? null,
          capacity: d.capacity ?? null,
          hotelName: d.hotel?.name || 'Adama Hotel',
        };
        stopCamera();
        setScannerStatus(null);
        onLocationResolved(resolved);
        setMode('details');
      }
    } catch (err: any) {
      setResolveError(err.message || 'Invalid or inactive hotel QR code.');
    } finally {
      setIsResolving(false);
    }
  };

  const startCameraScanner = async () => {
    setResolveError(null);
    setScannerStatus('Requesting camera permission...');

    if (!navigator.mediaDevices?.getUserMedia) {
      setScannerStatus(null);
      setResolveError(
        'Live camera access requires HTTPS or localhost. Use "Scan QR Photo" below to snap the table/room QR code.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsScanning(true);
      setScannerStatus('Point your camera at the table or room QR code...');

      requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.play().catch(() => {});

        const scanFrame = () => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || !streamRef.current) return;

          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (code?.data) {
                stopCamera();
                resolveTokenValue(code.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      });
    } catch (err: any) {
      stopCamera();
      setScannerStatus(null);
      const message =
        err?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera access or tap "Scan QR Photo" below.'
          : 'Camera unavailable on this connection. Tap "Scan QR Photo" below to scan with your camera.';
      setResolveError(message);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setResolveError(null);
      setScannerStatus(null);
      return;
    }
    if (scannedLocation) {
      setMode('details');
    } else {
      setMode('scan');
      startCameraScanner();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setResolveError(null);
    setScannerStatus('Decoding QR code from photo...');
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setScannerStatus(null);
        setResolveError('No QR code detected in that photo. Please try again closer to the QR placard.');
        return;
      }
      setScannerStatus(null);
      await resolveTokenValue(decoded);
    } catch (err: any) {
      setScannerStatus(null);
      setResolveError(err.message || 'Could not read QR image.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overscroll-none touch-none">
      <div
        className="absolute inset-0"
        onClick={() => {
          stopCamera();
          onClose();
        }}
      />

      <div className="relative z-10 w-full max-w-sm bg-[#14110e] border border-[#382d20] rounded-2xl p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-[#29221a] pb-3">
          <div className="flex items-center gap-2">
            {mode === 'details' ? (
              <MapPin className="w-4 h-4 text-emerald-400" />
            ) : (
              <QrCode className="w-4 h-4 text-[#e5be52]" />
            )}
            <h3 className="font-serif-luxury text-xl font-bold text-[#f5ebd6]">
              {mode === 'details' ? 'Verified Table / Room' : 'Scan Table or Room QR'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-7 h-7 rounded-full bg-[#1e1914] text-[#a89884] hover:text-white flex items-center justify-center border border-[#332b21]"
            aria-label="Close scanner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {mode === 'scan' ? (
          <div className="space-y-3">
            <p className="text-xs text-[#b5a590] leading-relaxed">
              Scan the QR code at your dining table or hotel room so we know where to serve your food and unlock menu pricing.
            </p>

            {/* Camera & Photo Capture Controls */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                id="btn-start-qr-camera"
                onClick={isScanning ? stopCamera : startCameraScanner}
                disabled={isResolving}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                  isScanning
                    ? 'bg-red-950/60 border-red-500/50 text-red-200 hover:bg-red-950'
                    : 'bg-[#e5be52] border-[#e5be52] text-[#0e0d0b] hover:bg-[#f3cc5e]'
                }`}
              >
                {isScanning ? (
                  <>
                    <VideoOff className="w-3.5 h-3.5" />
                    <span>Stop Camera</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5" />
                    <span>Allow & Scan</span>
                  </>
                )}
              </button>

              <button
                type="button"
                id="btn-upload-qr-image"
                onClick={() => fileInputRef.current?.click()}
                disabled={isResolving}
                className="py-2.5 px-3 rounded-xl text-xs font-semibold border border-[#3a3023] bg-[#1b1611] hover:bg-[#251f17] text-[#e8d5b5] flex items-center justify-center gap-1.5 transition-all"
              >
                <ImageUp className="w-3.5 h-3.5 text-[#e5be52]" />
                <span>Scan QR Photo</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            {/* Live Camera Viewfinder */}
            {isScanning && (
              <div className="relative rounded-2xl overflow-hidden bg-black border border-[#e5be52]/50 aspect-square shadow-inner">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />

                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-48 h-48 relative">
                    <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#e5be52] rounded-tl-lg" />
                    <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#e5be52] rounded-tr-lg" />
                    <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#e5be52] rounded-bl-lg" />
                    <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#e5be52] rounded-br-lg" />
                  </div>
                </div>
              </div>
            )}

            {isResolving && (
              <div className="flex items-center justify-center gap-2 py-2 text-xs text-[#e5be52]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying hotel location...</span>
              </div>
            )}

            {scannerStatus && !isResolving && (
              <p className="text-[11px] text-[#e5c365] text-center">{scannerStatus}</p>
            )}

            {resolveError && (
              <p className="text-[11px] text-red-400 bg-red-950/40 border border-red-500/30 rounded-xl p-2.5">
                {resolveError}
              </p>
            )}

            {scannedLocation && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode('details');
                }}
                className="w-full py-2.5 rounded-xl bg-[#1d1813] text-[#d9c3a3] text-xs font-semibold border border-[#362c20]"
              >
                Keep Current ({scannedLocation.label})
              </button>
            )}
          </div>
        ) : (
          scannedLocation && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#181410] border border-emerald-500/35 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Location Verified
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#292015] border border-[#e5be52]/40 text-[#f7e096]">
                    {formatLocationType(scannedLocation.locationType)}
                  </span>
                </div>

                <div>
                  <h4 className="font-serif-luxury text-2xl font-bold text-[#f7eedc]">
                    {scannedLocation.label}
                  </h4>
                  <p className="text-xs text-[#9c8e7b] mt-0.5">
                    {scannedLocation.hotelName || 'Adama Hotel'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#29221a] text-xs">
                  {scannedLocation.floor !== null && scannedLocation.floor !== undefined && (
                    <div className="flex items-center gap-2 text-[#d9cebe]">
                      <Layers className="w-3.5 h-3.5 text-[#e5be52] shrink-0" />
                      <span>Floor {scannedLocation.floor}</span>
                    </div>
                  )}
                  {(scannedLocation.zone || scannedLocation.area) && (
                    <div className="flex items-center gap-2 text-[#d9cebe]">
                      <Building2 className="w-3.5 h-3.5 text-[#e5be52] shrink-0" />
                      <span className="truncate">
                        {scannedLocation.area || scannedLocation.zone}
                      </span>
                    </div>
                  )}
                  {scannedLocation.capacity && (
                    <div className="flex items-center gap-2 text-[#d9cebe]">
                      <Users className="w-3.5 h-3.5 text-[#e5be52] shrink-0" />
                      <span>{scannedLocation.capacity} Guests</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 rounded-xl bg-[#e5be52] hover:bg-[#f3cc5e] text-[#0e0d0b] text-xs font-bold uppercase tracking-wider transition-all shadow-md active:scale-95"
                >
                  Continue to Menu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('scan');
                    startCameraScanner();
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#1d1813] hover:bg-[#262019] text-[#d9c3a3] text-xs font-semibold border border-[#362c20] flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#e5be52]" />
                  <span>Scan Different Table / Room QR</span>
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
