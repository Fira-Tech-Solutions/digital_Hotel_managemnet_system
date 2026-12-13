import React, { useState, useEffect } from 'react';
import {
  Banknote,
  Clock,
  TrendingUp,
  Receipt,
  Users,
  Download,
  ChevronRight,
  Crown,
  CheckCircle2,
} from 'lucide-react';
import { Order, MenuItem } from '../types';
import { apiRequest } from '../lib/api';

interface DashboardScreenProps {
  orders: Order[];
  menuItems: MenuItem[];
  onNavigateToMenu: () => void;
}

interface DailyPoint {
  date: string;
  day: string;
  count: number;
  revenue: number;
}

interface TopDishStat {
  id: string;
  name: string;
  category: string;
  price: number;
  image?: string | null;
  ordersCount: number;
  revenue: number;
}

interface DashboardStats {
  occupancy: {
    totalRooms: number;
    occupiedRooms: number;
    occupancyRate: number;
  };
  tables?: {
    total: number;
    active: number;
  };
  todayOrders: {
    total: number;
    revenue: number;
    active: number;
  };
  avgPrepMinutes: number | null;
  onTimeRate: number | null;
  dailySeries: DailyPoint[];
  topItems: TopDishStat[];
  activeServiceRequests: number;
  roomStatusSummary: Record<string, number>;
}

interface TodayStats {
  totalOrders: number;
  revenue: number;
  activeOrders: number;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  orders,
  menuItems,
  onNavigateToMenu,
}) => {
  const [exportNotice, setExportNotice] = useState<boolean>(false);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [todayStats, setTodayStats] = useState<TodayStats | null>(null);

  useEffect(() => {
    apiRequest<DashboardStats>('/api/admin/reports/dashboard')
      .then(setDashboardStats)
      .catch(() => {});
    apiRequest<TodayStats>('/api/admin/orders/stats/today')
      .then(setTodayStats)
      .catch(() => {});
  }, []);

  const completedOrders = orders.filter((o) => o.status === 'completed');
  const totalRevenue =
    dashboardStats?.todayOrders?.revenue ??
    todayStats?.revenue ??
    orders.reduce((sum, o) => sum + (o.totalRevenue || 0), 0);
  const totalOrdersCount =
    dashboardStats?.todayOrders?.total ?? todayStats?.totalOrders ?? orders.length;

  const dailySeries = dashboardStats?.dailySeries || [];
  const maxDayOrders = Math.max(1, ...dailySeries.map((d) => d.count));

  const topDishes: TopDishStat[] =
    dashboardStats?.topItems && dashboardStats.topItems.length > 0
      ? dashboardStats.topItems
      : [];

  const handleExport = () => {
    const header = ['OrderNumber', 'Location', 'TimeCompleted', 'Items', 'RevenueETB', 'Status'];
    const rows = completedOrders.map((o) => [
      o.orderNumber,
      o.tableNumber,
      o.timeCompleted || '',
      `"${o.items.map((i) => `${i.qty}x ${i.name}`).join('; ').replace(/"/g, '""')}"`,
      o.totalRevenue.toFixed(2),
      o.status,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dining-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    setExportNotice(true);
    setTimeout(() => setExportNotice(false), 3000);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#121417] text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Overview Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Dining Room Overview
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live database metrics for completed guest orders and dining service.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {exportNotice && (
            <span className="text-xs text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg animate-fadeIn">
              Report CSV Downloaded
            </span>
          )}
          <button
            id="btn-export-report"
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 hover:border-slate-600 transition-all shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Orders */}
        <div className="p-5 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Today&apos;s Orders
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Receipt className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
              {totalOrdersCount}
            </span>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {dashboardStats?.todayOrders?.active ?? todayStats?.activeOrders ?? 0} currently in kitchen
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Avg Prep Time */}
        <div className="p-5 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Avg Prep Time
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
              {dashboardStats?.avgPrepMinutes != null ? `${dashboardStats.avgPrepMinutes}m` : '—'}
            </span>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
              <span>
                {dashboardStats?.avgPrepMinutes != null
                  ? 'Measured from accepted to ready'
                  : 'No timed tickets today'}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Total Revenue (ETB) */}
        <div className="p-5 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Today&apos;s Revenue (ETB)
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Banknote className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
              ETB {totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
              <span>Verified Chapa dining receipts</span>
            </div>
          </div>
        </div>

        {/* Card 4: Room Occupancy */}
        <div className="p-5 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Room Occupancy
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Users className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono">
                {dashboardStats ? dashboardStats.occupancy.occupiedRooms : 0}
              </span>
              <span className="text-sm text-slate-400 font-medium">
                / {dashboardStats ? dashboardStats.occupancy.totalRooms : 0} rooms
              </span>
            </div>
            <div className="mt-2.5 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-amber-400 to-amber-500 h-1.5 rounded-full"
                style={{
                  width: `${dashboardStats ? dashboardStats.occupancy.occupancyRate : 0}%`,
                }}
              />
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              {dashboardStats ? dashboardStats.occupancy.occupancyRate : 0}% Occupancy •{' '}
              {dashboardStats?.tables?.active ?? 0}/{dashboardStats?.tables?.total ?? 0} QR spots active
            </span>
          </div>
        </div>
      </div>

      {/* Main Visuals Row: 7-Day Chart & Top Selling Items */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders Over 7 Days Chart */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">
                Paid Orders Volume (Last 7 Days)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily verified order volume and ETB revenue
              </p>
            </div>
          </div>

          {dailySeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500">
              Loading real-time 7-day order series...
            </div>
          ) : (
            <div className="relative h-56 w-full flex items-end justify-between gap-2 pt-6 pb-2 px-2">
              {dailySeries.map((item, index) => {
                const heightPercent = item.count > 0 ? Math.max(8, (item.count / maxDayOrders) * 100) : 4;
                const isToday = index === dailySeries.length - 1;

                return (
                  <div key={item.date} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 bg-slate-800 text-white text-[11px] px-2 py-1 rounded shadow-lg border border-slate-700 pointer-events-none z-10 font-mono whitespace-nowrap">
                      {item.count} orders (ETB {item.revenue.toLocaleString()})
                    </div>

                    <div
                      className="w-full max-w-[40px] bg-slate-800/80 rounded-t-lg relative overflow-hidden transition-all duration-300 group-hover:bg-slate-700 flex items-end"
                      style={{ height: `${heightPercent}%` }}
                    >
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${
                          isToday
                            ? 'bg-gradient-to-t from-amber-500 to-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                            : 'bg-gradient-to-t from-amber-500/40 to-amber-500/80'
                        }`}
                        style={{ height: '100%' }}
                      />
                    </div>

                    <span className={`text-xs font-semibold ${isToday ? 'text-amber-400' : 'text-slate-400'}`}>
                      {item.day}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Selling Items */}
        <div className="p-6 rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Top Selling Dishes
              </h3>
              <button
                onClick={onNavigateToMenu}
                className="text-xs text-amber-400 hover:underline flex items-center gap-1 font-semibold"
              >
                <span>View Menu ({menuItems.length})</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            {topDishes.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No completed dish sales recorded yet.
              </div>
            ) : (
              <div className="space-y-3.5">
                {topDishes.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:border-slate-700 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-700 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex-shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-200 truncate">
                          {item.name}
                        </h4>
                        <span className="text-[10px] text-slate-400">
                          {item.category} • ETB {item.price.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className="text-xs font-bold text-amber-400 font-mono">
                        {item.ordersCount} sold
                      </span>
                      <span className="text-[10px] text-slate-500 block">
                        ETB {item.revenue.toFixed(0)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Kitchen on-time rate (≤15m)</span>
            <span className="text-emerald-400 font-bold">
              {dashboardStats?.onTimeRate != null ? `${dashboardStats.onTimeRate}%` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Recent Completed Orders Table */}
      <div className="rounded-2xl bg-[#16191F] border border-slate-800/90 shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">
              Recent Completed Orders
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Service records with table/room routing and ETB billings
            </p>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {completedOrders.length} Completed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
              <tr>
                <th className="py-3 px-6">Order ID</th>
                <th className="py-3 px-6">Location</th>
                <th className="py-3 px-6">Time Completed</th>
                <th className="py-3 px-6">Items Ordered</th>
                <th className="py-3 px-6 text-right">Revenue (ETB)</th>
                <th className="py-3 px-6 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-200">
              {completedOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No completed orders yet.
                  </td>
                </tr>
              ) : (
                completedOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-6 font-mono font-bold text-amber-400">
                      #{order.orderNumber}
                    </td>
                    <td className="py-3.5 px-6 font-medium">
                      <span className="flex items-center gap-1.5">
                        {order.isVip && <Crown className="w-3 h-3 text-amber-400" />}
                        {order.tableNumber}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-slate-400 font-mono">
                      {order.timeCompleted || '—'}
                    </td>
                    <td className="py-3.5 px-6">
                      <span className="text-slate-300">
                        {order.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono font-bold text-white">
                      ETB {order.totalRevenue.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-semibold text-[11px]">
                        <CheckCircle2 className="w-3 h-3" />
                        Served
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
