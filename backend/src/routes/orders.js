const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorizeRole } = require('../middleware/auth');
const { canTransition, assignNearestRider } = require('../services/dispatchService');

const router = express.Router();
const prisma = new PrismaClient();

// GET /api/orders - Admin sees all; Rider sees only their assigned orders
router.get('/', authenticate, async (req, res) => {
  try {
    const whereClause =
      req.user.role === 'RIDER' ? { riderId: req.user.riderId } : {};

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        store: true,
        rider: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(orders);
  } catch (err) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// GET /api/orders/:id - View single order (with role ownership check)
router.get('/:id', authenticate, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        store: true,
        rider: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (req.user.role === 'RIDER' && order.riderId !== req.user.riderId) {
      return res.status(403).json({ error: 'Forbidden: Not your order' });
    }

    res.json(order);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

// POST /api/orders - Admin creates a new order with strict input validation
router.post('/', authenticate, authorizeRole('ADMIN'), async (req, res) => {
  try {
    const { storeId, customerLat, customerLng, amount } = req.body;

    if (!storeId || typeof storeId !== 'string') {
      return res.status(400).json({ error: 'Valid storeId is required' });
    }

    const lat = Number(customerLat);
    const lng = Number(customerLng);
    const orderAmount = Number(amount);

    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      return res.status(400).json({ error: 'customerLat must be between -90 and 90' });
    }
    if (Number.isNaN(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'customerLng must be between -180 and 180' });
    }
    if (Number.isNaN(orderAmount) || orderAmount <= 0) {
      return res.status(400).json({ error: 'amount must be a positive number' });
    }

    const store = await prisma.store.findUnique({ where: { id: storeId } });
    if (!store) {
      return res.status(404).json({ error: 'Selected store does not exist' });
    }

    const order = await prisma.order.create({
      data: {
        storeId,
        customerLat: lat,
        customerLng: lng,
        amount: orderAmount,
        status: 'placed',
      },
      include: { store: true },
    });

    const io = req.app.get('io');
    if (io) io.emit('order:created', order);

    res.status(201).json(order);
  } catch (err) {
    console.error('Error creating order:', err);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// PATCH /api/orders/:id/status - Admin transitions order status (accept or cancel)
router.patch('/:id/status', authenticate, authorizeRole('ADMIN'), async (req, res) => {
  try {
    const { status: nextStatus } = req.body;
    if (!nextStatus) {
      return res.status(400).json({ error: 'Target status is required' });
    }

    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { store: true },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (!canTransition(order.status, nextStatus)) {
      return res.status(400).json({
        error: `Invalid status transition from '${order.status}' to '${nextStatus}'`,
      });
    }

    const updateData = {
      status: nextStatus,
      ...(nextStatus === 'accepted' ? { acceptedAt: new Date() } : {}),
    };

    let updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: updateData,
      include: {
        store: true,
        rider: { include: { user: { select: { name: true, email: true } } } },
      },
    });

    const io = req.app.get('io');
    if (io) io.emit('order:updated', updatedOrder);

    // Trigger Auto-Assign immediately when order becomes 'accepted'
    if (nextStatus === 'accepted') {
      updatedOrder = await assignNearestRider(updatedOrder.id, io);
    }

    res.json(updatedOrder);
  } catch (err) {
    console.error('Error updating status:', err);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

module.exports = router;