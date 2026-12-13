const prisma = require('../utils/prisma');
const catchAsync = require('../utils/catchAsync');

// GET /api/admin/reports/dashboard
exports.getDashboardStats = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date(startOfDay);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    totalRooms,
    occupiedRooms,
    totalTables,
    activeTables,
    todayOrders,
    weekOrders,
    topOrderItems,
    activeServiceRequests,
    roomStatusCounts,
  ] = await Promise.all([
    prisma.room.count({ where: { hotelId, isActive: true } }),
    prisma.room.count({ where: { hotelId, isActive: true, status: 'OCCUPIED' } }),
    prisma.table.count({ where: { hotelId } }),
    prisma.table.count({ where: { hotelId, isActive: true } }),
    prisma.order.findMany({
      where: { hotelId, paymentStatus: 'COMPLETED', createdAt: { gte: startOfDay } },
      select: { status: true, total: true, acceptedAt: true, readyAt: true },
    }),
    prisma.order.findMany({
      where: {
        hotelId,
        paymentStatus: 'COMPLETED',
        status: { not: 'CANCELLED' },
        createdAt: { gte: sevenDaysAgo },
      },
      select: { total: true, createdAt: true },
    }),
    prisma.orderItem.groupBy({
      by: ['menuItemId'],
      where: {
        order: { hotelId, paymentStatus: 'COMPLETED', status: { not: 'CANCELLED' } },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    }),
    prisma.serviceRequest.count({
      where: { hotelId, status: { in: ['PENDING', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'] } },
    }),
    prisma.room.groupBy({
      by: ['status'],
      where: { hotelId, isActive: true },
      _count: { id: true },
    }),
  ]);

  const totalOrderRevenue = todayOrders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + Number(o.total), 0);

  // Average prep time in minutes (real difference between acceptedAt and readyAt)
  const timedOrders = todayOrders.filter((o) => o.acceptedAt && o.readyAt);
  const avgPrepMinutes =
    timedOrders.length > 0
      ? Math.round(
          (timedOrders.reduce(
            (sum, o) => sum + Math.max(0, (new Date(o.readyAt) - new Date(o.acceptedAt)) / 60000),
            0
          ) /
            timedOrders.length) *
            10
        ) / 10
      : null;

  const onTimeOrders = timedOrders.filter(
    (o) => (new Date(o.readyAt) - new Date(o.acceptedAt)) / 60000 <= 15
  ).length;
  const onTimeRate =
    timedOrders.length > 0 ? Math.round((onTimeOrders / timedOrders.length) * 1000) / 10 : null;

  // Build 7-day series
  const dailyMap = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    dailyMap[key] = {
      date: key,
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      count: 0,
      revenue: 0,
    };
  }
  for (const o of weekOrders) {
    const key = new Date(o.createdAt).toISOString().slice(0, 10);
    if (dailyMap[key]) {
      dailyMap[key].count += 1;
      dailyMap[key].revenue = Math.round((dailyMap[key].revenue + Number(o.total)) * 100) / 100;
    }
  }
  const dailySeries = Object.values(dailyMap);

  // Enrich top selling items
  const topIds = topOrderItems.map((t) => t.menuItemId);
  const menuMeta = topIds.length
    ? await prisma.menuItem.findMany({
        where: { id: { in: topIds } },
        select: {
          id: true,
          name: true,
          price: true,
          imageUrl: true,
          category: { select: { name: true } },
        },
      })
    : [];
  const metaMap = new Map(menuMeta.map((m) => [m.id, m]));
  const topItems = topOrderItems
    .map((t) => {
      const m = metaMap.get(t.menuItemId);
      if (!m) return null;
      const qty = t._sum.quantity || 0;
      const price = Number(m.price) || 0;
      return {
        id: m.id,
        name: m.name,
        category: m.category?.name || 'Menu',
        price,
        image: m.imageUrl || null,
        ordersCount: qty,
        revenue: Math.round(qty * price * 100) / 100,
      };
    })
    .filter(Boolean);

  const roomStatusSummary = {};
  for (const r of roomStatusCounts) {
    roomStatusSummary[r.status] = r._count.id;
  }

  res.json({
    success: true,
    data: {
      occupancy: {
        totalRooms,
        occupiedRooms,
        occupancyRate: totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0,
      },
      tables: {
        total: totalTables,
        active: activeTables,
      },
      todayOrders: {
        total: todayOrders.length,
        revenue: Math.round(totalOrderRevenue * 100) / 100,
        active: todayOrders.filter((o) => ['PENDING', 'ACCEPTED', 'READY'].includes(o.status)).length,
      },
      avgPrepMinutes,
      onTimeRate,
      dailySeries,
      topItems,
      activeServiceRequests,
      roomStatusSummary,
    },
  });
});

// GET /api/admin/reports/occupancy
exports.getOccupancyReport = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;

  const rooms = await prisma.room.findMany({
    where: { hotelId, isActive: true },
    select: { id: true, status: true, roomType: { select: { id: true, name: true } } },
  });

  const total = rooms.length;
  const occupied = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const available = rooms.filter((r) => r.status === 'READY').length;
  const outOfOrder = rooms.filter((r) => ['OUT_OF_ORDER', 'MAINTENANCE'].includes(r.status)).length;
  const dirty = rooms.filter((r) => ['DIRTY', 'CLEANING', 'INSPECTED'].includes(r.status)).length;

  const byRoomType = {};
  for (const r of rooms) {
    const typeName = r.roomType.name;
    if (!byRoomType[typeName]) {
      byRoomType[typeName] = { total: 0, occupied: 0, available: 0 };
    }
    byRoomType[typeName].total++;
    if (r.status === 'OCCUPIED') byRoomType[typeName].occupied++;
    if (r.status === 'READY') byRoomType[typeName].available++;
  }

  res.json({
    success: true,
    data: {
      total,
      occupied,
      available,
      outOfOrder,
      dirty,
      occupancyRate: total > 0 ? Math.round((occupied / total) * 100) : 0,
      byRoomType,
    },
  });
});

// GET /api/admin/reports/orders?from=&to=
exports.getOrderStats = catchAsync(async (req, res) => {
  const hotelId = req.staff.hotelId;
  const { from, to } = req.query;

  const where = { hotelId, paymentStatus: 'COMPLETED' };
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to);
  }

  const orders = await prisma.order.findMany({
    where,
    select: { status: true, total: true, createdAt: true },
  });

  const byStatus = {};
  let totalRevenue = 0;
  for (const o of orders) {
    if (!byStatus[o.status]) byStatus[o.status] = { count: 0, revenue: 0 };
    byStatus[o.status].count++;
    if (o.status !== 'CANCELLED') totalRevenue += Number(o.total);
  }

  const statusSummary = Object.entries(byStatus).map(([status, data]) => ({
    status,
    count: data.count,
    revenue: data.revenue,
  }));

  res.json({
    success: true,
    data: {
      totalOrders: orders.length,
      totalRevenue,
      statusSummary,
    },
  });
});
