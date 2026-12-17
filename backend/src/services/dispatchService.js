const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Strict server-side state machine rules
const ALLOWED_TRANSITIONS = {
  placed: ['accepted', 'cancelled'],
  accepted: ['rider_assigned', 'cancelled'],
  rider_assigned: ['picked_up'],
  picked_up: ['delivered'],
  delivered: [],
  cancelled: [],
};

function canTransition(currentStatus, nextStatus) {
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

// Haversine distance in meters between two GPS coordinates
function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Automatically assigns the nearest eligible rider (< 2 active orders)
 * when an order is accepted. Runs inside a transaction to prevent race conditions.
 */
async function assignNearestRider(orderId, io) {
  return await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { store: true },
    });

    if (!order || order.status !== 'accepted') {
      return order;
    }

    const riders = await tx.rider.findMany({
      include: {
        user: { select: { name: true, email: true } },
        orders: {
          where: {
            status: { in: ['rider_assigned', 'picked_up'] },
          },
        },
      },
    });

    // Strictly enforce the 2-order limit
    const availableRiders = riders.filter((r) => r.orders.length < 2);

    if (availableRiders.length === 0) {
      return order;
    }

    // Find the nearest rider to the pickup store
    let nearestRider = null;
    let minDistance = Infinity;

    for (const rider of availableRiders) {
      const dist = getDistanceMeters(
        rider.lat,
        rider.lng,
        order.store.lat,
        order.store.lng
      );
      if (dist < minDistance) {
        minDistance = dist;
        nearestRider = rider;
      }
    }

    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        riderId: nearestRider.id,
        status: 'rider_assigned',
      },
      include: {
        store: true,
        rider: { include: { user: { select: { name: true, email: true } } } },
      },
    });

    if (io) {
      io.emit('order:updated', updatedOrder);
    }

    return updatedOrder;
  });
}

module.exports = {
  ALLOWED_TRANSITIONS,
  canTransition,
  getDistanceMeters,
  assignNearestRider,
};