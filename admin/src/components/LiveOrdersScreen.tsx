import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle,
  ChefHat,
  AlertCircle,
  Pause,
  Play,
  Crown,
  UserCheck,
  CheckSquare,
  Square,
  ArrowRight,
  Flame,
  Timer,
  AlertTriangle,
  Search,
  RefreshCw,
  Lock,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import {
  useDisplayKioskLock,
  DisplayKioskLockControls,
  DisplayKioskLockModals,
} from './DisplayKioskLock';

interface LiveOrdersScreenProps {
  orders: Order[];
  onUpdateOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onToggleItemPrep: (orderId: string, itemId: string) => void;
  isPaused: boolean;
  onTogglePause: () => void;
  onRefreshOrders?: () => Promise<void> | void;
}

const OVERDUE_THRESHOLD_MIN = 15;
const URGENT_THRESHOLD_MIN = 10;
const LOCK_STORAGE_KEY = 'hotel_kds_locked';

const formatSpotLabel = (val: string) => {
  const s = String(val || '').trim();
  if (!s) return 'Unassigned';
  return /^(table|room)\b/i.test(s) ? s : `Table ${s}`;
};

export const LiveOrdersScreen: React.FC<LiveOrdersScreenProps> = ({
  orders,
  onUpdateOrderStatus,
  onToggleItemPrep,
  isPaused,
  onTogglePause,
  onRefreshOrders,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fullscreen & PIN Lock Kiosk state
  const kioskLock = useDisplayKioskLock(LOCK_STORAGE_KEY);
  const { isLocked } = kioskLock;

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRefresh = async () => {
    if (!onRefreshOrders) return;
    setIsRefreshing(true);
    try {
      await onRefreshOrders();
    } finally {
      setTimeout(() => setIsRefreshing(false), 400);
    }
  };

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready'),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeOrders;
    return activeOrders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.tableNumber.toLowerCase().includes(q) ||
        o.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [activeOrders, searchQuery]);

  const newOrders = filteredOrders.filter((o) => o.status === 'new');
  const preparingOrders = filteredOrders.filter((o) => o.status === 'preparing');
  const readyOrders = filteredOrders.filter((o) => o.status === 'ready');

  const stats = useMemo(() => {
    const nowMs = currentTime.getTime();
    const overdue = activeOrders.filter((o) => {
      const mins = Math.floor((nowMs - o.timestamp) / 60000);
      return mins >= OVERDUE_THRESHOLD_MIN && o.status !== 'ready';
    }).length;
    const totalMins = activeOrders.reduce((sum, o) => sum + Math.max(0, (nowMs - o.timestamp) / 60000), 0);
    return {
      total: activeOrders.length,
      overdue,
      avgTime: activeOrders.length > 0 ? Math.round(totalMins / activeOrders.length) : 0,
    };
  }, [activeOrders, currentTime]);

  const getElapsed = (timestamp: number): { text: string; urgency: 'normal' | 'warning' | 'overdue' } => {
    const mins = Math.max(0, Math.floor((currentTime.getTime() - timestamp) / 60000));
    const text = mins < 1 ? 'Just now' : `${mins}m`;
    if (mins >= OVERDUE_THRESHOLD_MIN) return { text, urgency: 'overdue' };
    if (mins >= URGENT_THRESHOLD_MIN) return { text, urgency: 'warning' };
    return { text, urgency: 'normal' };
  };

  const getUrgencyCardStyle = (urgency: 'normal' | 'warning' | 'overdue', defaultBorder: string) => {
    if (urgency === 'overdue') return 'border-red-500/60 bg-red-500/5 shadow-red-500/10';
    if (urgency === 'warning') return 'border-amber-500/50 bg-amber-500/5 shadow-amber-500/10';
    return defaultBorder;
  };

  return (
    <div
      className={`${
        isLocked
          ? 'fixed inset-0 z-50 w-screen h-screen'
          : 'flex-1 h-full'
      } flex flex-col overflow-hidden bg-[#121417] text-slate-100 p-4 sm:p-6`}
    >
      {/* Unified Kitchen Display & Live Orders Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 text-xs">
            <span className={`w-2.5 h-2.5 rounded-full ${isPaused ? 'bg-amber-400' : 'bg-emerald-400'} animate-pulse`} />
            <span className="font-semibold text-slate-200">
              {isPaused ? 'Orders Paused' : 'Kitchen Online'}
            </span>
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
            {stats.overdue > 0 && (
              <span className="text-red-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 animate-pulse" />
                Overdue: <span className="font-bold font-mono">{stats.overdue}</span>
              </span>
            )}
            <span className="text-slate-400">
              Avg Wait: <span className="font-bold text-amber-400 font-mono">{stats.avgTime}m</span>
            </span>
          </div>
        </div>

        {/* Search, Refresh, Pause, Fullscreen & Lock Controls */}
        <div className="flex items-center flex-wrap gap-2.5">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket, spot, dish..."
              className="pl-8 pr-3 py-1.5 w-44 sm:w-52 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          {onRefreshOrders && (
            <button
              type="button"
              onClick={handleRefresh}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              title="Refresh live tickets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
            </button>
          )}

          <button
            id="btn-toggle-pause"
            onClick={onTogglePause}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              isPaused
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
            }`}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? 'Resume Orders' : 'Pause Orders'}</span>
          </button>

          <DisplayKioskLockControls lock={kioskLock} idPrefix="kds" />
        </div>
      </div>

      {/* 3-Column Kanban Board */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 mt-5 overflow-hidden min-h-0">
        {/* COLUMN 1: INCOMING / NEW ORDERS */}
        <div className="flex flex-col rounded-2xl bg-[#16191F]/90 border border-slate-800/90 overflow-hidden shadow-lg">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800/80 bg-amber-500/5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Incoming Orders
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30 font-mono">
              {newOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {newOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
                <ChefHat className="w-10 h-10 mb-2 stroke-[1.5] text-slate-600" />
                <p className="text-xs font-medium text-slate-400">No new tickets</p>
                <p className="text-[11px] text-slate-600">Confirmed paid guest orders appear here in real time</p>
              </div>
            ) : (
              newOrders.map((order) => {
                const elapsed = getElapsed(order.timestamp);
                return (
                  <div
                    key={order.id}
                    id={`order-card-${order.id}`}
                    onClick={() => setSelectedOrder(selectedOrder === order.id ? null : order.id)}
                    className={`rounded-xl border p-4 shadow-md transition-all flex flex-col justify-between cursor-pointer ${getUrgencyCardStyle(
                      elapsed.urgency,
                      'bg-[#1A1E26] border-slate-700/70 hover:border-amber-500/40'
                    )} ${selectedOrder === order.id ? 'ring-2 ring-amber-500/40' : ''}`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-white font-mono">
                            #{order.orderNumber}
                          </span>
                          {order.isVip ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold">
                              <Crown className="w-2.5 h-2.5" />
                              {formatSpotLabel(order.tableNumber)} (VIP)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[11px] font-semibold">
                              {formatSpotLabel(order.tableNumber)}
                            </span>
                          )}
                        </div>

                        <div
                          className={`flex items-center gap-1 text-xs font-mono font-bold ${
                            elapsed.urgency === 'overdue'
                              ? 'text-red-400'
                              : elapsed.urgency === 'warning'
                                ? 'text-amber-400'
                                : 'text-slate-400'
                          }`}
                        >
                          <Timer className="w-3 h-3" />
                          {elapsed.urgency === 'overdue' && <AlertTriangle className="w-3 h-3 animate-pulse" />}
                          <span>{elapsed.text}</span>
                        </div>
                      </div>

                      <div className="py-3 space-y-2">
                        {order.items.map((item) => (
                          <div key={item.id} className="text-xs">
                            <div className="flex items-start justify-between">
                              <span className="font-medium text-slate-200">
                                <span className="text-amber-400 font-bold mr-1.5">{item.qty}x</span>
                                {item.name}
                              </span>
                            </div>
                            {item.specialAlert && (
                              <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/10 border border-red-500/30 text-red-300 text-[10px] font-semibold">
                                <AlertCircle className="w-2.5 h-2.5 text-red-400" />
                                <span>{item.specialAlert}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      id={`btn-accept-${order.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateOrderStatus(order.id, 'preparing');
                      }}
                      className="w-full mt-2 py-2.5 px-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/15 transition-all transform active:scale-95 cursor-pointer"
                    >
                      <span>Accept &amp; Start</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* COLUMN 2: PREPARING (with Plating Checklist + Live Timer) */}
        <div className="flex flex-col rounded-2xl bg-[#16191F]/90 border border-blue-500/20 overflow-hidden shadow-lg">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-blue-500/20 bg-blue-500/5">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-blue-400 animate-pulse" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Preparing
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-bold border border-blue-500/30 font-mono">
              {preparingOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {preparingOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
                <Flame className="w-10 h-10 mb-2 stroke-[1.5] text-slate-600" />
                <p className="text-xs font-medium text-slate-400">All stations clear</p>
                <p className="text-[11px] text-slate-600">Accepted orders will appear here</p>
              </div>
            ) : (
              preparingOrders.map((order) => {
                const elapsed = getElapsed(order.timestamp);
                return (
                  <div
                    key={order.id}
                    id={`order-card-${order.id}`}
                    className={`rounded-xl border p-4 shadow-md transition-all flex flex-col justify-between ${getUrgencyCardStyle(
                      elapsed.urgency,
                      'bg-[#1A1E26] border-blue-500/30'
                    )}`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white font-mono">
                            #{order.orderNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[11px] font-semibold">
                            {formatSpotLabel(order.tableNumber)}
                          </span>
                        </div>

                        <div
                          className={`flex items-center gap-1 text-xs font-mono font-bold ${
                            elapsed.urgency === 'overdue'
                              ? 'text-red-400'
                              : elapsed.urgency === 'warning'
                                ? 'text-amber-400'
                                : 'text-blue-400'
                          }`}
                        >
                          <Timer className="w-3 h-3" />
                          {elapsed.urgency === 'overdue' && <AlertTriangle className="w-3 h-3 animate-pulse" />}
                          <span>{elapsed.text}</span>
                        </div>
                      </div>

                      {/* Interactive Plating Checklist */}
                      <div className="py-3 space-y-2.5">
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            onClick={() => onToggleItemPrep(order.id, item.id)}
                            className="flex items-start gap-2 text-xs cursor-pointer group select-none"
                          >
                            <div className="mt-0.5 text-slate-400 group-hover:text-amber-400 transition-colors">
                              {item.prepChecked ? (
                                <CheckSquare className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-500" />
                              )}
                            </div>

                            <div className="flex-1">
                              <span
                                className={`font-medium ${
                                  item.prepChecked ? 'line-through text-slate-500' : 'text-slate-200'
                                }`}
                              >
                                <span className="text-amber-400 font-bold mr-1.5">{item.qty}x</span>
                                {item.name}
                              </span>

                              {item.specialAlert && (
                                <div className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-300 text-[10px] font-bold">
                                  <AlertCircle className="w-2.5 h-2.5 text-red-400" />
                                  <span>{item.specialAlert}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      id={`btn-ready-${order.id}`}
                      onClick={() => onUpdateOrderStatus(order.id, 'ready')}
                      className="w-full mt-2 py-2.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/15 transition-all transform active:scale-95 cursor-pointer"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Mark Ready for Pickup</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* COLUMN 3: READY FOR SERVICE / RUNNER */}
        <div className="flex flex-col rounded-2xl bg-[#16191F]/90 border border-emerald-500/20 overflow-hidden shadow-lg">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-emerald-500/20 bg-emerald-500/5">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Ready for Service
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30 font-mono">
              {readyOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {readyOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
                <CheckCircle className="w-10 h-10 mb-2 stroke-[1.5] text-slate-600" />
                <p className="text-xs font-medium text-slate-400">No ready dishes</p>
                <p className="text-[11px] text-slate-600">Dishes waiting for runners appear here</p>
              </div>
            ) : (
              readyOrders.map((order) => (
                <div
                  key={order.id}
                  id={`order-card-${order.id}`}
                  className="rounded-xl bg-[#1A1E26] border border-emerald-500/30 p-4 shadow-md transition-all flex flex-col justify-between relative overflow-hidden"
                >
                  <span className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full filter blur-xl pointer-events-none" />

                  <div>
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white font-mono">
                          #{order.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold">
                          {formatSpotLabel(order.tableNumber)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold animate-pulse">
                        <UserCheck className="w-2.5 h-2.5" />
                        <span>Runner Alerted</span>
                      </div>
                    </div>

                    <div className="py-3 space-y-1.5">
                      {order.items.map((item) => (
                        <div key={item.id} className="text-xs flex items-center justify-between">
                          <span className="text-slate-200 font-medium">
                            <span className="text-emerald-400 font-bold mr-1.5">{item.qty}x</span>
                            {item.name}
                          </span>
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    id={`btn-complete-${order.id}`}
                    onClick={() => onUpdateOrderStatus(order.id, 'completed')}
                    className="w-full mt-2 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-slate-700 hover:border-slate-600 transition-all transform active:scale-95 cursor-pointer"
                  >
                    <span>Confirm Delivered</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <DisplayKioskLockModals lock={kioskLock} displayLabel="Kitchen & Live Orders" />
    </div>
  );
};
