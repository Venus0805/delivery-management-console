const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorizeRole } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// GET /api/operations/stores - List all stores
router.get('/stores', authenticate, async (req, res) => {
  try {
    const stores = await prisma.store.findMany({ orderBy: { name: 'asc' } });
    res.json(stores);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stores' });
  }
});

// GET /api/operations/riders - List all riders with their active orders (Admin only)
router.get('/riders', authenticate, authorizeRole('ADMIN'), async (req, res) => {
  try {
    const riders = await prisma.rider.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        orders: {
          where: { status: { in: ['rider_assigned', 'picked_up'] } },
          include: { store: true },
        },
      },
      orderBy: { user: { name: 'asc' } },
    });
    res.json(riders);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch riders' });
  }
});

// GET /api/operations/metrics - Bonus operational metrics (Admin only)
router.get('/metrics', authenticate, authorizeRole('ADMIN'), async (req, res) => {
  try {
    const allOrders = await prisma.order.findMany();
    const totalOrders = allOrders.length;
    const cancelledOrders = allOrders.filter((o) => o.status === 'cancelled').length;
    const deliveredOrders = allOrders.filter(
      (o) => o.status === 'delivered' && o.acceptedAt && o.deliveredAt
    );

    const avgDeliverySeconds =
      deliveredOrders.length > 0
        ? deliveredOrders.reduce(
            (sum, o) => sum + (new Date(o.deliveredAt) - new Date(o.acceptedAt)) / 1000,
            0
          ) / deliveredOrders.length
        : 0;

    const riderCount = await prisma.rider.count();

    res.json({
      totalOrders,
      activeOrders: allOrders.filter((o) =>
        ['placed', 'accepted', 'rider_assigned', 'picked_up'].includes(o.status)
      ).length,
      deliveredCount: deliveredOrders.length,
      cancelRate: totalOrders > 0 ? ((cancelledOrders / totalOrders) * 100).toFixed(1) : '0.0',
      avgDeliveryMinutes: (avgDeliverySeconds / 60).toFixed(1),
      avgOrdersPerRider: riderCount > 0 ? (totalOrders / riderCount).toFixed(1) : '0.0',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to compute metrics' });
  }
});

module.exports = router;