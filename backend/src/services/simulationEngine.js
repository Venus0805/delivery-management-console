const { PrismaClient } = require('@prisma/client');
const { getDistanceMeters, assignNearestRider } = require('./dispatchService');

const prisma = new PrismaClient();

// Simulation speed: ~0.00045 deg/sec (~50 meters/sec) so deliveries complete in ~30-60s during demos
const STEP_DEGREES = 0.00045;
const ARRIVAL_THRESHOLD_METERS = 45;
const AUTO_CANCEL_MS = 2 * 60 * 1000; // 2 minutes

function startSimulationEngine(io) {
  console.log('Starting background simulation & auto-cancel engine...');

  // 1. Auto-Cancel unaccepted orders > 2 mins & retry queued 'accepted' orders (every 5s)
  setInterval(async () => {
    try {
      const cutoff = new Date(Date.now() - AUTO_CANCEL_MS);

      const expiredOrders = await prisma.order.findMany({
        where: {
          status: 'placed',
          createdAt: { lt: cutoff },
        },
      });

      for (const order of expiredOrders) {
        const cancelled = await prisma.order.update({
          where: { id: order.id },
          data: { status: 'cancelled' },
          include: { store: true },
        });
        console.log(`Auto-cancelled unaccepted order ${order.id}`);
        if (io) io.emit('order:updated', cancelled);
      }

      // Retry auto-assign for any 'accepted' orders waiting for a free rider
      const unassignedAccepted = await prisma.order.findMany({
        where: { status: 'accepted', riderId: null },
        orderBy: { acceptedAt: 'asc' },
      });

      for (const order of unassignedAccepted) {
        await assignNearestRider(order.id, io);
      }
    } catch (err) {
      console.error('Auto-cancel/dispatch worker error:', err);
    }
  }, 5000);

  // 2. Server-side 1-second Rider Movement Loop
  setInterval(async () => {
    try {
      const activeRiders = await prisma.rider.findMany({
        where: {
          orders: {
            some: { status: { in: ['rider_assigned', 'picked_up'] } },
          },
        },
        include: {
          user: { select: { name: true } },
          orders: {
            where: { status: { in: ['rider_assigned', 'picked_up'] } },
            include: { store: true },
            orderBy: { createdAt: 'asc' }, // Process oldest active order first
          },
        },
      });

      for (const rider of activeRiders) {
        const currentOrder = rider.orders[0];
        if (!currentOrder) continue;

        const isHeadingToStore = currentOrder.status === 'rider_assigned';
        const targetLat = isHeadingToStore
          ? currentOrder.store.lat
          : currentOrder.customerLat;
        const targetLng = isHeadingToStore
          ? currentOrder.store.lng
          : currentOrder.customerLng;

        const distance = getDistanceMeters(
          rider.lat,
          rider.lng,
          targetLat,
          targetLng
        );

        let nextLat = rider.lat;
        let nextLng = rider.lng;

        if (distance <= ARRIVAL_THRESHOLD_METERS) {
          nextLat = targetLat;
          nextLng = targetLng;

          const nextStatus = isHeadingToStore ? 'picked_up' : 'delivered';
          const updatedOrder = await prisma.order.update({
            where: { id: currentOrder.id },
            data: {
              status: nextStatus,
              ...(nextStatus === 'delivered' ? { deliveredAt: new Date() } : {}),
            },
            include: {
              store: true,
              rider: { include: { user: { select: { name: true, email: true } } } },
            },
          });

          if (io) io.emit('order:updated', updatedOrder);
        } else {
          const dLat = targetLat - rider.lat;
          const dLng = targetLng - rider.lng;
          const angle = Math.atan2(dLat, dLng);

          nextLat = rider.lat + Math.sin(angle) * STEP_DEGREES;
          nextLng = rider.lng + Math.cos(angle) * STEP_DEGREES;
        }

        await prisma.rider.update({
          where: { id: rider.id },
          data: { lat: nextLat, lng: nextLng },
        });

        if (io) {
          io.emit('rider:moved', {
            riderId: rider.id,
            lat: nextLat,
            lng: nextLng,
          });
        }
      }
    } catch (err) {
      console.error('Rider simulation tick error:', err);
    }
  }, 1000);
}

module.exports = { startSimulationEngine };