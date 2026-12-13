import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Search,
  Download,
  Plus,
  RefreshCw,
  ExternalLink,
  Smartphone,
  Check,
  X,
  Copy,
  Power,
  Trash2,
  QrCode,
  Printer,
  Building2,
  Globe,
  Settings,
} from 'lucide-react';
import { LocationQR, TableQR } from '../types';
import { HotelLogo } from './HotelLogo';

interface QrCodeScreenProps {
  tables: TableQR[];
  locations?: LocationQR[];
  hotelName?: string;
  menuBaseUrl?: string;
  onOpenSettings?: () => void;
  onAddTable: (
    tableNumber: string,
    zone: TableQR['zone'],
    details?: { locationType?: string; floor?: number | null; capacity?: number | null }
  ) => void;
  onToggleTableStatus: (tableId: string) => void;
  onRegenerateQR: (tableId: string) => void;
  onDeleteTable?: (tableId: string) => void;
}

function getEffectiveFallbackBase(): string {
  return `${window.location.protocol}//${window.location.hostname}:3001`;
}

function getTargetMenuUrl(table: TableQR, configuredBaseUrl?: string): string {
  const cleanBase = configuredBaseUrl?.trim().replace(/\/+$/, '');
  if (cleanBase && table.qrToken) {
    return `${cleanBase}/t/${table.qrToken}`;
  }
  if (table.qrUrl) return table.qrUrl;
  if (table.qrToken) {
    return `${getEffectiveFallbackBase()}/t/${table.qrToken}`;
  }
  return `${cleanBase || window.location.origin}?table=${encodeURIComponent(table.tableNumber)}`;
}

function getTargetLocationUrl(loc: LocationQR, configuredBaseUrl?: string): string {
  const cleanBase = configuredBaseUrl?.trim().replace(/\/+$/, '');
  if (cleanBase && loc.qrToken) {
    return `${cleanBase}/t/${loc.qrToken}`;
  }
  return loc.menuUrl || `${getEffectiveFallbackBase()}/t/${loc.qrToken}`;
}

/**
 * Render a printable high-resolution table stand placard PNG onto an offscreen canvas.
 */
async function buildStandCardPng(
  qrDataUrl: string,
  tableNumber: string,
  hotelName: string
): Promise<string> {
  const width = 720;
  const height = 960;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Outer luxury border
  ctx.strokeStyle = '#C9A24B';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Inner thin accent border
  ctx.strokeStyle = '#E5D3A3';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, width - 80, height - 80);

  // Hotel title
  ctx.fillStyle = '#78571A';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(hotelName.toUpperCase(), width / 2, 118);

  ctx.fillStyle = '#475569';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('SCAN TO VIEW DIGITAL MENU & ORDER', width / 2, 158);

  // Divider
  ctx.strokeStyle = '#E2C98A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(140, 185);
  ctx.lineTo(width - 140, 185);
  ctx.stroke();

  // Draw QR image
  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, (width - 480) / 2, 220, 480, 480);
      resolve();
    };
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  // Footer divider
  ctx.beginPath();
  ctx.moveTo(140, 740);
  ctx.lineTo(width - 140, 740);
  ctx.stroke();

  // Table identifier
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(tableNumber.toUpperCase(), width / 2, 810);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px sans-serif';
  ctx.fillText('Pay Securely in ETB via Chapa', width / 2, 855);

  return canvas.toDataURL('image/png');
}

export const QrCodeScreen: React.FC<QrCodeScreenProps> = ({
  tables,
  locations = [],
  hotelName = 'Hotel',
  menuBaseUrl,
  onOpenSettings,
  onAddTable,
  onToggleTableStatus,
  onRegenerateQR,
  onDeleteTable,
}) => {
  const [activeTab, setActiveTab] = useState<'tables' | 'locations'>('tables');
  const [searchQuery, setSearchQuery] = useState('');
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [locationQrUrls, setLocationQrUrls] = useState<Record<string, string>>({});
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [isAddTableModalOpen, setIsAddTableModalOpen] = useState(false);
  const [newTableNum, setNewTableNum] = useState('');
  const [newTableZone, setNewTableZone] = useState<TableQR['zone']>('MAIN DINING');
  const [newLocationType, setNewLocationType] = useState('RESTAURANT_TABLE');
  const [newFloor, setNewFloor] = useState('1');
  const [newCapacity, setNewCapacity] = useState('4');
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);

  const selectedTableForModal = selectedTableId
    ? tables.find((t) => t.id === selectedTableId) || null
    : null;

  // Generate high-res QR code image data for each table pointing to its live Menu URL
  useEffect(() => {
    let cancelled = false;

    async function generateAll() {
      const entries = await Promise.all(
        tables.map(async (t) => {
          if (!t.codeGenerated) return null;
          try {
            const url = getTargetMenuUrl(t, menuBaseUrl);
            const dataUrl = await QRCode.toDataURL(url, {
              width: 512,
              margin: 2,
              errorCorrectionLevel: 'M',
              color: {
                dark: '#111827',
                light: '#FFFFFF',
              },
            });
            return [t.id, dataUrl] as const;
          } catch (err) {
            console.error('Error generating QR:', err);
            return null;
          }
        })
      );

      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const entry of entries) {
        if (entry) next[entry[0]] = entry[1];
      }
      setQrDataUrls(next);
    }

    generateAll();
    return () => {
      cancelled = true;
    };
  }, [tables, menuBaseUrl]);

  useEffect(() => {
    let cancelled = false;
    async function generateLocations() {
      const entries = await Promise.all(
        locations.map(async (loc) => {
          if (!loc.qrToken && !loc.menuUrl) return null;
          try {
            const url = getTargetLocationUrl(loc, menuBaseUrl);
            const dataUrl = await QRCode.toDataURL(url, {
              width: 512,
              margin: 2,
              errorCorrectionLevel: 'M',
              color: { dark: '#111827', light: '#FFFFFF' },
            });
            return [loc.id, dataUrl] as const;
          } catch {
            return null;
          }
        })
      );
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const entry of entries) {
        if (entry) next[entry[0]] = entry[1];
      }
      setLocationQrUrls(next);
    }
    generateLocations();
    return () => {
      cancelled = true;
    };
  }, [locations, menuBaseUrl]);

  const filteredTables = tables.filter(
    (t) =>
      t.tableNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.zone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.locationType || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.qrToken || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredLocations = locations.filter(
    (l) =>
      l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (l.area || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (l.roomNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (l.qrToken || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDownloadSingle = async (table: TableQR, asStandCard = false) => {
    const dataUrl = qrDataUrls[table.id];
    if (!dataUrl) return;

    const href = asStandCard
      ? await buildStandCardPng(dataUrl, table.tableNumber, hotelName)
      : dataUrl;

    const link = document.createElement('a');
    link.download = asStandCard
      ? `Stand-${table.tableNumber.replace(/\s+/g, '-')}.png`
      : `QR-${table.tableNumber.replace(/\s+/g, '-')}.png`;
    link.href = href;
    link.click();

    setDownloadSuccess(table.id);
    setTimeout(() => setDownloadSuccess(null), 2500);
  };

  const handleDownloadAll = () => {
    tables.forEach((t) => {
      if (t.codeGenerated && qrDataUrls[t.id]) {
        const link = document.createElement('a');
        link.download = `QR-${t.tableNumber.replace(/\s+/g, '-')}.png`;
        link.href = qrDataUrls[t.id];
        link.click();
      }
    });
  };

  const handleCopy = async (text: string, idKey: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(idKey);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRegenerateClick = async (tableId: string) => {
    setRegeneratingId(tableId);
    try {
      await onRegenerateQR(tableId);
    } finally {
      setTimeout(() => setRegeneratingId(null), 500);
    }
  };

  const handleCreateNewTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (newTableNum.trim()) {
      onAddTable(newTableNum.trim(), newTableZone, {
        locationType: newLocationType,
        floor: newFloor.trim() ? Number(newFloor) : null,
        capacity: newCapacity.trim() ? Number(newCapacity) : null,
      });
      setNewTableNum('');
      setNewLocationType('RESTAURANT_TABLE');
      setNewFloor('1');
      setNewCapacity('4');
      setIsAddTableModalOpen(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#121417] text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            id="input-qr-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tables by number, zone, or token..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {locations.length > 0 && (
            <div className="flex items-center p-1 rounded-xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('tables')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'tables'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Tables ({tables.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('locations')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  activeTab === 'locations'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Rooms & Areas ({locations.length})</span>
              </button>
            </div>
          )}

          <button
            id="btn-download-all-qrs"
            onClick={handleDownloadAll}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 hover:border-slate-600 transition-all shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Download All</span>
          </button>

          <button
            id="btn-add-table"
            onClick={() => setIsAddTableModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New QR Spot</span>
          </button>
        </div>
      </div>

      {/* Live Menu Base Domain Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#16191F] border border-slate-800/90">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Live Guest Menu QR Base Domain
            </p>
            <p className="text-xs font-mono text-emerald-400 truncate">
              {menuBaseUrl?.trim()
                ? menuBaseUrl.trim().replace(/\/+$/, '')
                : tables.find((t) => t.qrUrl)?.qrUrl?.replace(/\/t\/[^/]+$/, '') ||
                  getEffectiveFallbackBase()}
            </p>
          </div>
        </div>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 cursor-pointer shrink-0"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span>Configure Domain in Settings</span>
          </button>
        )}
      </div>

      {activeTab === 'locations' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredLocations.map((loc) => {
            const locUrl = getTargetLocationUrl(loc, menuBaseUrl);
            const qrImg = locationQrUrls[loc.id];
            return (
              <div
                key={loc.id}
                className="rounded-2xl bg-[#16191F] border border-slate-800/90 hover:border-amber-500/40 p-5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between pb-3 border-b border-slate-800/80">
                    <div>
                      <h3 className="text-sm font-bold text-white">{loc.name}</h3>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-300">
                          {loc.type.replace(/_/g, ' ')}
                        </span>
                        {loc.floor != null && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                            Floor {loc.floor}
                          </span>
                        )}
                        {loc.area && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                            {loc.area}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        loc.isActive
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {loc.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="my-5 flex flex-col items-center justify-center">
                    {qrImg ? (
                      <div className="p-3.5 bg-white rounded-2xl shadow-xl border-4 border-amber-500/40">
                        <div className="text-center pb-1.5 border-b border-amber-200">
                          <span className="font-['Cinzel',serif] text-[9px] font-bold text-amber-900 tracking-wider uppercase block">
                            {hotelName}
                          </span>
                          <span className="text-[8px] text-slate-600 block">
                            {loc.floor != null ? `Floor ${loc.floor} • ` : ''}Scan to View & Order
                          </span>
                        </div>
                        <img src={qrImg} alt={loc.name} className="w-36 h-36 mx-auto my-1 object-contain" />
                        <div className="text-center pt-1 border-t border-amber-200">
                          <span className="text-[10px] font-bold text-slate-900">{loc.name}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="h-44 w-44 rounded-2xl border-2 border-dashed border-slate-700 flex items-center justify-center text-xs text-slate-500">
                        Generating QR...
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!qrImg) return;
                      const href = await buildStandCardPng(qrImg, loc.name, hotelName);
                      const link = document.createElement('a');
                      link.download = `Stand-${loc.name.replace(/\s+/g, '-')}.png`;
                      link.href = href;
                      link.click();
                    }}
                    className="flex-1 py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    <span>Stand PNG</span>
                  </button>
                  <a
                    href={locUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-1.5 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Grid of Table QR Cards */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTables.map((table) => {
          const isActive = table.status === 'Active' && table.codeGenerated;
          const qrImage = qrDataUrls[table.id];
          const menuUrl = getTargetMenuUrl(table, menuBaseUrl);

          return (
            <div
              key={table.id}
              id={`table-qr-card-${table.id}`}
              className={`rounded-2xl bg-[#16191F] border p-5 transition-all flex flex-col justify-between ${
                isActive
                  ? 'border-slate-800/90 hover:border-amber-500/40 hover:shadow-xl'
                  : 'border-dashed border-slate-800 opacity-75'
              }`}
            >
              {/* Card Top */}
              <div>
                <div className="flex items-start justify-between pb-3 border-b border-slate-800/80">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      {table.tableNumber}
                    </h3>
                    <div className="flex flex-wrap gap-1 mt-1">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-slate-800 text-slate-300">
                        {table.zone}
                      </span>
                      {table.locationType && (
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-300">
                          {table.locationType.replace(/_/g, ' ')}
                        </span>
                      )}
                      {table.floor != null && (
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-400">
                          Fl {table.floor}
                        </span>
                      )}
                      {table.capacity != null && (
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-400">
                          {table.capacity} seats
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {table.status}
                    </span>
                    <button
                      onClick={() => onToggleTableStatus(table.id)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        isActive
                          ? 'text-emerald-400 hover:bg-slate-800'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                      title={isActive ? 'Deactivate Table QR' : 'Activate Table QR'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    {onDeleteTable && (
                      <button
                        onClick={() => onDeleteTable(table.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-colors"
                        title="Delete Table"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* QR Code Stand Visual Frame */}
                <div className="my-5 flex flex-col items-center justify-center">
                  {isActive && qrImage ? (
                    <div
                      onClick={() => setSelectedTableId(table.id)}
                      className="relative p-3.5 bg-white rounded-2xl shadow-xl border-4 border-amber-500/40 cursor-pointer group transition-transform hover:scale-105"
                    >
                      <div className="text-center pb-1.5 border-b border-amber-200">
                        <span className="font-['Cinzel',serif] text-[9px] font-bold text-amber-900 tracking-wider uppercase block">
                          {hotelName}
                        </span>
                        <span className="text-[8px] text-slate-600 block">
                          Scan to View Digital Menu
                        </span>
                      </div>

                      <img
                        src={qrImage}
                        alt={`QR Code for ${table.tableNumber}`}
                        className="w-36 h-36 mx-auto my-1 object-contain"
                      />

                      <div className="text-center pt-1 border-t border-amber-200">
                        <span className="text-[10px] font-bold text-slate-900">
                          {table.tableNumber}
                        </span>
                      </div>

                      <div className="opacity-0 group-hover:opacity-100 absolute inset-0 bg-slate-950/75 rounded-xl flex items-center justify-center transition-opacity text-white text-xs font-semibold">
                        Click to Enlarge / Print
                      </div>
                    </div>
                  ) : (
                    <div className="h-44 w-44 rounded-2xl border-2 border-dashed border-slate-700 flex flex-col items-center justify-center p-4 text-center">
                      <Smartphone className="w-8 h-8 text-slate-600 mb-2" />
                      <span className="text-xs text-slate-400 font-medium">
                        {table.status === 'Inactive' ? 'Table QR Disabled' : 'QR Code Inactive'}
                      </span>
                      <button
                        onClick={() =>
                          table.status === 'Inactive'
                            ? onToggleTableStatus(table.id)
                            : handleRegenerateClick(table.id)
                        }
                        className="mt-3 px-3 py-1 bg-amber-500 text-slate-950 text-xs font-bold rounded-lg hover:bg-amber-400"
                      >
                        {table.status === 'Inactive' ? 'Reactivate' : '+ Generate Code'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Menu URL & Copy Token strip */}
                {isActive && (
                  <div className="mb-3 px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                        Deep Link
                      </p>
                      <p className="text-[11px] font-mono text-slate-300 truncate">{menuUrl}</p>
                    </div>
                    <button
                      onClick={() => handleCopy(menuUrl, `url-${table.id}`)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-400 shrink-0"
                      title="Copy Menu Link"
                    >
                      {copiedId === `url-${table.id}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              {isActive && (
                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleDownloadSingle(table, false)}
                    className="flex-1 py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {downloadSuccess === table.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Saved!</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5 text-amber-400" />
                        <span>PNG</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => handleRegenerateClick(table.id)}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-400 transition-colors"
                    title="Regenerate QR Token"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${regeneratingId === table.id ? 'animate-spin text-amber-400' : ''}`}
                    />
                  </button>

                  <a
                    href={menuUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-1.5 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                    title="Open Guest Menu in New Tab"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </a>
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}

      {/* Enlarged QR Stand Modal with Printable Template */}
      {selectedTableForModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-md bg-[#161920] border border-slate-700 rounded-3xl p-6 shadow-2xl text-slate-100 flex flex-col items-center text-center relative">
            <button
              onClick={() => setSelectedTableId(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">
              {selectedTableForModal.tableNumber} Stand Template
            </h3>
            <p className="text-xs text-slate-400 mb-2">
              High-resolution QR placard linked directly to {hotelName} Guest Menu
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 mb-4">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-semibold text-slate-300 uppercase">
                {selectedTableForModal.zone}
              </span>
              {selectedTableForModal.floor != null && (
                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-semibold text-slate-300">
                  Floor {selectedTableForModal.floor}
                </span>
              )}
              {selectedTableForModal.capacity != null && (
                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-semibold text-slate-300">
                  {selectedTableForModal.capacity} Guests
                </span>
              )}
            </div>

            {/* Printable Frame */}
            <div className="w-64 p-6 bg-white rounded-2xl shadow-2xl border-4 border-amber-600/30 text-slate-900 mb-4">
              <HotelLogo variant="badge" size="sm" className="mb-2" />

              {qrDataUrls[selectedTableForModal.id] && (
                <img
                  src={qrDataUrls[selectedTableForModal.id]}
                  alt="QR Code"
                  className="w-44 h-44 mx-auto rounded-lg"
                />
              )}

              <div className="mt-3 pt-2 border-t border-amber-200">
                <span className="text-xs font-extrabold uppercase tracking-widest text-amber-900 block">
                  {selectedTableForModal.tableNumber}
                </span>
                <span className="text-[10px] text-slate-600 font-medium block">
                  Scan for Food & Beverage Service
                </span>
              </div>
            </div>

            {/* Token & URL copy strip */}
            {selectedTableForModal.qrToken && (
              <div className="w-full mb-4 p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-left">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] text-slate-500 uppercase font-semibold">QR Token</p>
                  <p className="text-[11px] font-mono text-amber-300 truncate">
                    {selectedTableForModal.qrToken}
                  </p>
                </div>
                <button
                  onClick={() =>
                    handleCopy(selectedTableForModal.qrToken!, `tok-${selectedTableForModal.id}`)
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1"
                >
                  {copiedId === `tok-${selectedTableForModal.id}` ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <QrCode className="w-3 h-3 text-amber-400" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Actions */}
            <div className="grid grid-cols-2 gap-2.5 w-full">
              <button
                onClick={() => handleDownloadSingle(selectedTableForModal, true)}
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 border border-slate-700"
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>Stand Card PNG</span>
              </button>

              <button
                onClick={() => handleDownloadSingle(selectedTableForModal, false)}
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 border border-slate-700"
              >
                <Download className="w-4 h-4 text-amber-400" />
                <span>Raw QR PNG</span>
              </button>

              <a
                href={getTargetMenuUrl(selectedTableForModal)}
                target="_blank"
                rel="noreferrer"
                className="col-span-2 py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open Live Menu</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Add New Table Modal */}
      {isAddTableModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-[#151921] border border-slate-700 rounded-2xl p-6 text-slate-200">
            <h3 className="text-base font-bold text-white mb-3">Add Dining Table or Room QR Spot</h3>
            <form onSubmit={handleCreateNewTable} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Table / Room Identifier
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 9, Suite 305, or Cabana 01"
                  value={newTableNum}
                  onChange={(e) => setNewTableNum(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Location Type
                  </label>
                  <select
                    value={newLocationType}
                    onChange={(e) => setNewLocationType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="RESTAURANT_TABLE">Restaurant Table</option>
                    <option value="ROOM">Hotel Room / Suite</option>
                    <option value="BAR_TABLE">Bar Table</option>
                    <option value="TERRACE">Terrace Spot</option>
                    <option value="POOL">Poolside Lounge</option>
                    <option value="LOBBY">Lobby Area</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Dining Zone
                  </label>
                  <select
                    value={newTableZone}
                    onChange={(e) => setNewTableZone(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="MAIN DINING">MAIN DINING</option>
                    <option value="TERRACE">TERRACE</option>
                    <option value="BAR AREA">BAR AREA</option>
                    <option value="VIP LOUNGE">VIP LOUNGE</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Floor Number
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={newFloor}
                    onChange={(e) => setNewFloor(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Seat Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newCapacity}
                    onChange={(e) => setNewCapacity(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddTableModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold text-xs rounded-xl"
                >
                  Create QR Spot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
