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
      return 'Garden Lounge';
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
          hotelName: d.hotel?.name || 'Melka Adama Hotel',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2912]/70 backdrop-blur-sm p-4 overscroll-none touch-none">
      <div
        className="absolute inset-0"
        onClick={() => {
          stopCamera();
          onClose();
        }}
      />

      <div className="relative z-10 w-full max-w-sm bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-2xl p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-[#3D4F24]/15 pb-3">
          <div className="flex items-center gap-2">
            {mode === 'details' ? (
              <MapPin className="w-4 h-4 text-[#5D7430]" />
            ) : (
              <QrCode className="w-4 h-4 text-[#E59A1C]" />
            )}
            <h3 className="font-serif-luxury text-xl font-bold text-[#1F2912]">
              {mode === 'details' ? 'Verified Table / Room' : 'Scan Table or Room QR'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-7 h-7 rounded-full bg-white text-[#3D4F24] hover:text-[#1F2912] flex items-center justify-center border border-[#3D4F24]/20 cursor-pointer"
            aria-label="Close scanner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {mode === 'scan' ? (
          <div className="space-y-3">
            <p className="text-xs text-[#5A634A] leading-relaxed">
              Scan the QR code at your dining table or hotel room so we know where to serve your food and unlock menu pricing.
            </p>

            {/* Camera & Photo Capture Controls */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                id="btn-start-qr-camera"
                onClick={isScanning ? stopCamera : startCameraScanner}
                disabled={isResolving}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  isScanning
                    ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                    : 'bg-[#E59A1C] border-[#E59A1C] text-[#1F2912] hover:bg-[#3D4F24] hover:text-white'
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
                    <span>Allow &amp; Scan</span>
                  </>
                )}
              </button>

              <button
                type="button"
                id="btn-upload-qr-image"
                onClick={() => fileInputRef.current?.click()}
                disabled={isResolving}
                className="py-2.5 px-3 rounded-xl text-xs font-semibold border border-[#3D4F24]/20 bg-white hover:bg-[#3D4F24]/5 text-[#3D4F24] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <ImageUp className="w-3.5 h-3.5 text-[#E59A1C]" />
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
              <div className="relative rounded-2xl overflow-hidden bg-black border border-[#E59A1C] aspect-square shadow-inner">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />

                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-48 h-48 relative">
                    <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#E59A1C] rounded-tl-lg" />
                    <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#E59A1C] rounded-tr-lg" />
                    <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#E59A1C] rounded-bl-lg" />
                    <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#E59A1C] rounded-br-lg" />
                  </div>
                </div>
              </div>
            )}

            {isResolving && (
              <div className="flex items-center justify-center gap-2 py-2 text-xs text-[#3D4F24] font-semibold">
                <Loader2 className="w-4 h-4 animate-spin text-[#E59A1C]" />
                <span>Verifying hotel location...</span>
              </div>
            )}

            {scannerStatus && !isResolving && (
              <p className="text-[11px] text-[#3D4F24] font-medium text-center">{scannerStatus}</p>
            )}

            {resolveError && (
              <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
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
                className="w-full py-2.5 rounded-xl bg-white text-[#3D4F24] text-xs font-semibold border border-[#3D4F24]/20 cursor-pointer"
              >
                Keep Current ({scannedLocation.label})
              </button>
            )}
          </div>
        ) : (
          scannedLocation && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white border border-[#5D7430]/40 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#5D7430]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Location Verified
                  </span>
                  <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#3D4F24]/10 border border-[#3D4F24]/20 text-[#3D4F24]">
                    {formatLocationType(scannedLocation.locationType)}
                  </span>
                </div>

                <div>
                  <h4 className="font-serif-luxury text-2xl font-bold text-[#1F2912]">
                    {scannedLocation.label}
                  </h4>
                  <p className="text-xs text-[#5A634A] mt-0.5">
                    {scannedLocation.hotelName || 'Melka Adama Hotel'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#3D4F24]/15 text-xs">
                  {scannedLocation.floor !== null && scannedLocation.floor !== undefined && (
                    <div className="flex items-center gap-2 text-[#1F2912]">
                      <Layers className="w-3.5 h-3.5 text-[#E59A1C] shrink-0" />
                      <span>Floor {scannedLocation.floor}</span>
                    </div>
                  )}
                  {(scannedLocation.zone || scannedLocation.area) && (
                    <div className="flex items-center gap-2 text-[#1F2912]">
                      <Building2 className="w-3.5 h-3.5 text-[#E59A1C] shrink-0" />
                      <span className="truncate">
                        {scannedLocation.area || scannedLocation.zone}
                      </span>
                    </div>
                  )}
                  {scannedLocation.capacity && (
                    <div className="flex items-center gap-2 text-[#1F2912]">
                      <Users className="w-3.5 h-3.5 text-[#E59A1C] shrink-0" />
                      <span>{scannedLocation.capacity} Guests</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 rounded-xl bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] text-xs font-bold uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  Continue to Menu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('scan');
                    startCameraScanner();
                  }}
                  className="w-full py-2.5 rounded-xl bg-white hover:bg-[#3D4F24]/5 text-[#3D4F24] text-xs font-semibold border border-[#3D4F24]/20 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#E59A1C]" />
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
