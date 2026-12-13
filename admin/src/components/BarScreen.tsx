import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Wine,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Search,
  Flame,
  Timer,
  Bell,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getSocket } from '../lib/socket';
import {
  useDisplayKioskLock,
  DisplayKioskLockControls,
  DisplayKioskLockModals,
} from './DisplayKioskLock';

interface BarOrder {
  id: string;
  orderNumber: string | number;
  locationName?: string | null;
  table?: { number?: string; zone?: string } | null;
  status: string;
  createdAt: string;
  items: BarOrderItem[];
  notes?: string | null;
}

interface BarOrderItem {
  id: string;
  quantity: number;
  nameSnapshot?: string;
  menuItem?: { name: string; price: number | string };
  itemNotes?: string | null;
}

const getBarOrderSpot = (order: BarOrder) => {
  if (order.locationName) return order.locationName;
  const n = String(order.table?.number || '').trim();
  if (!n) return 'Unassigned';
  return /^\d+$/.test(n) ? `Table ${n}` : n;
};

interface BarStats {
  total: number;
  waiting: number;
  avgTime: number;
}

const BAR_LOCK_STORAGE_KEY = 'hotel_bar_kds_locked';

export const BarScreen: React.FC = () => {
  const [orders, setOrders] = useState<BarOrder[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  const kioskLock = useDisplayKioskLock(BAR_LOCK_STORAGE_KEY);
  const { isLocked } = kioskLock;

  const fetchOrders = useCallback(async () => {
    try {
      const data = await apiRequest<BarOrder[]>('/api/admin/orders');
      setOrders(data.filter((o) => ['PENDING', 'ACCEPTED', 'READY'].includes(o.status)));
    } catch { /* handle */ }
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchOrders();
    } finally {
      setTimeout(() => setIsRefreshing(false), 400);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 8000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Socket.IO
  useEffect(() => {
    const sock = getSocket();
    const handleNew = (order: BarOrder) => {
      setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
    };
    const handleUpdate = (updated: BarOrder) => {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === updated.id);
        const next = exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
        return next.filter((o) => ['PENDING', 'ACCEPTED', 'READY'].includes(o.status));
      });
    };
    sock.on('order:new', handleNew);
    sock.on('order:updated', handleUpdate);
    return () => { sock.off('order:new', handleNew); sock.off('order:updated', handleUpdate); };
  }, []);

  const stats: BarStats = useMemo(() => {
    const now = new Date();
    const waiting = orders.filter((o) => o.status === 'PENDING').length;
    const totalMins = orders.reduce((s, o) => s + (now.getTime() - new Date(o.createdAt).getTime()) / 60000, 0);
    return {
      total: orders.length,
      waiting,
      avgTime: orders.length > 0 ? Math.round(totalMins / orders.length) : 0,
    };
  }, [orders, currentTime]);

  const getTimeSince = (createdAt: string) => {
    const mins = Math.floor((currentTime.getTime() - new Date(createdAt).getTime()) / 60000);
    if (mins >= 15) return { text: `${mins}m`, urgency: 'overdue' as const };
    if (mins >= 10) return { text: `${mins}m`, urgency: 'warning' as const };
    return { text: `${mins}m`, urgency: 'normal' as const };
  };

  const handleAccept = async (id: string) => {
    try { await apiRequest(`/api/admin/orders/${id}/status`, { method: 'PATCH', body: { status: 'ACCEPTED' } }); fetchOrders(); } catch {}
  };
  const handleReady = async (id: string) => {
    try { await apiRequest(`/api/admin/orders/${id}/status`, { method: 'PATCH', body: { status: 'READY' } }); fetchOrders(); } catch {}
  };
  const handleComplete = async (id: string) => {
    try { await apiRequest(`/api/admin/orders/${id}/status`, { method: 'PATCH', body: { status: 'SERVED' } }); fetchOrders(); } catch {}
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        String(o.orderNumber).toLowerCase().includes(q) ||
        getBarOrderSpot(o).toLowerCase().includes(q) ||
        o.items.some((it) => (it.nameSnapshot || it.menuItem?.name || '').toLowerCase().includes(q))
    );
  }, [orders, searchQuery]);

  const newOrders = filteredOrders.filter((o) => o.status === 'PENDING');
  const preparingOrders = filteredOrders.filter((o) => o.status === 'ACCEPTED');
  const readyOrders = filteredOrders.filter((o) => o.status === 'READY');

  return (
    <div
      className={`${
        isLocked
          ? 'fixed inset-0 z-50 w-screen h-screen'
          : 'flex-1 h-full'
      } flex flex-col overflow-hidden bg-[#0F1114] text-slate-100 p-4 sm:p-6`}
    >
      {/* Header matching Kitchen Display controls (uses TopNavbar universal sound toggle) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 text-xs">
            <Wine className="w-3.5 h-3.5 text-purple-400" />
            <span className="font-semibold text-slate-200">Bar Display</span>
          </div>

          {isLocked && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>PIN LOCKED DISPLAY</span>
            </div>
          )}

          <div className="hidden sm:flex items-center gap-3 text-xs px-3 py-1.5 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <span className="text-slate-400">
              Active: <span className="font-bold text-white font-mono">{stats.total}</span>
            </span>
            <span className="text-slate-400">
              Waiting: <span className="font-bold text-purple-400 font-mono">{stats.waiting}</span>
            </span>
            <span className="text-slate-400">
              Avg Wait: <span className="font-bold text-purple-400 font-mono">{stats.avgTime}m</span>
            </span>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search drink ticket, spot..."
              className="pl-8 pr-3 py-1.5 w-44 sm:w-52 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title="Refresh bar tickets"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-purple-400' : ''}`} />
          </button>

          <DisplayKioskLockControls lock={kioskLock} idPrefix="bar" />
        </div>
      </div>

      {/* Kanban */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 mt-5 overflow-hidden min-h-0">
        {/* New */}
        <div className="flex flex-col rounded-xl bg-[#16191F]/90 border border-slate-800/90 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/80 bg-purple-500/5">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-purple-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-purple-300">Incoming</h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-xs font-bold border border-purple-500/30 font-mono">{newOrders.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {newOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <Wine className="w-8 h-8 mb-2 stroke-[1.5] text-slate-600" />
                <p className="text-xs text-slate-500">No drink orders</p>
              </div>
            ) : newOrders.map((order) => {
              const time = getTimeSince(order.createdAt);
              return (
                <div key={order.id} className={`rounded-xl border p-3.5 shadow-lg transition-all ${
                  time.urgency === 'overdue' ? 'border-red-500/60 bg-red-500/5' :
                  time.urgency === 'warning' ? 'border-amber-500/40 bg-amber-500/5' :
                  'border-slate-700/70 bg-[#1A1E26]'
                }`}>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white font-mono">#{order.orderNumber}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px] font-semibold">{getBarOrderSpot(order)}</span>
                    </div>
                    <div className={`flex items-center gap-1 text-xs font-mono font-bold ${
                      time.urgency === 'overdue' ? 'text-red-400' : time.urgency === 'warning' ? 'text-amber-400' : 'text-slate-400'
                    }`}>
                      <Timer className="w-3 h-3" />
                      {time.text}
                    </div>
                  </div>
                  <div className="py-2 space-y-1.5">
                    {order.items.map((item) => (
                      <div key={item.id} className="text-xs">
                        <span className="font-medium text-slate-200">
                          <span className="text-purple-400 font-bold mr-1">{item.quantity}x</span>
                          {item.nameSnapshot || item.menuItem?.name || 'Item'}
                        </span>
                        {item.itemNotes && (
                          <div className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 text-[10px] font-semibold">
                            <AlertCircle className="w-2.5 h-2.5" />{item.itemNotes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <button onClick={() => handleAccept(order.id)} className="w-full mt-1 py-2.5 bg-gradient-to-r from-purple-400 to-purple-500 hover:from-purple-300 hover:to-purple-400 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-[0.98]">
                    <span>Accept</span><ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Preparing */}
        <div className="flex flex-col rounded-xl bg-[#16191F]/90 border border-blue-500/20 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-blue-500/20 bg-blue-500/5">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-blue-400 animate-pulse" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-blue-300">Preparing</h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-bold border border-blue-500/30 font-mono">{preparingOrders.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {preparingOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <Flame className="w-8 h-8 mb-2 stroke-[1.5] text-slate-600" />
                <p className="text-xs text-slate-500">All clear</p>
              </div>
            ) : preparingOrders.map((order) => {
              const time = getTimeSince(order.createdAt);
              return (
                <div key={order.id} className={`rounded-xl border p-3.5 shadow-lg transition-all ${
                  time.urgency === 'overdue' ? 'border-red-500/60 bg-red-500/5' :
                  time.urgency === 'warning' ? 'border-amber-500/40 bg-amber-500/5' :
                  'border-blue-500/30 bg-[#1A1E26]'
                }`}>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white font-mono">#{order.orderNumber}</span>
                      <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[11px] font-semibold">{getBarOrderSpot(order)}</span>
                    </div>
                    <div className={`flex items-center gap-1 text-xs font-mono font-bold ${time.urgency === 'overdue' ? 'text-red-400' : 'text-blue-400'}`}>
                      <Timer className="w-3 h-3" />{time.text}
                    </div>
                  </div>
                  <div className="py-2 space-y-1.5">
                    {order.items.map((item) => (
                      <div key={item.id} className="text-xs">
                        <span className="font-medium text-slate-200">
                          <span className="text-blue-400 font-bold mr-1">{item.quantity}x</span>{item.nameSnapshot || item.menuItem?.name || 'Item'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button onClick={() => handleReady(order.id)} className="w-full mt-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-[0.98]">
                    <CheckCircle className="w-3.5 h-3.5" /><span>Ready</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ready */}
        <div className="flex flex-col rounded-xl bg-[#16191F]/90 border border-emerald-500/20 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-emerald-500/20 bg-emerald-500/5">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-300">Ready</h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30 font-mono">{readyOrders.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {readyOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <CheckCircle className="w-8 h-8 mb-2 stroke-[1.5] text-slate-600" />
                <p className="text-xs text-slate-500">No ready drinks</p>
              </div>
            ) : readyOrders.map((order) => (
              <div key={order.id} className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 shadow-lg relative overflow-hidden">
                <span className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full blur-xl" />
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white font-mono">#{order.orderNumber}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold">{getBarOrderSpot(order)}</span>
                  </div>
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold animate-pulse">
                    <Bell className="w-2.5 h-2.5" />Runner
                  </span>
                </div>
                <div className="py-2 space-y-1.5">
                  {order.items.map((item) => (
                    <div key={item.id} className="text-xs flex items-center justify-between">
                      <span className="text-slate-200 font-medium">
                        <span className="text-emerald-400 font-bold mr-1">{item.quantity}x</span>{item.nameSnapshot || item.menuItem?.name || 'Item'}
                      </span>
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                  ))}
                </div>
                <button onClick={() => handleComplete(order.id)} className="w-full mt-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 border border-slate-700 transition-all active:scale-[0.98]">
                  <span>Confirm Delivered</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <DisplayKioskLockModals lock={kioskLock} displayLabel="Bar Display" />
    </div>
  );
};
