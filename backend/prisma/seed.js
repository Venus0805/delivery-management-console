const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

// 5 Stores around Bangalore city center (12.9716, 77.5946)
const STORES_DATA = [
  { name: 'FreshMart Indiranagar', address: '100 Feet Rd, Indiranagar', lat: 12.9784, lng: 77.6408 },
  { name: 'SpiceKitchen Koramangala', address: '4th Block, Koramangala', lat: 12.9352, lng: 77.6245 },
  { name: 'DailyNeeds MG Road', address: 'Church Street, MG Road', lat: 12.9756, lng: 77.6060 },
  { name: 'BiryaniHouse Jayanagar', address: '3rd Block, Jayanagar', lat: 12.9299, lng: 77.5824 },
  { name: 'QuickGrocer Whitefield', address: 'ITPL Main Rd, Whitefield', lat: 12.9698, lng: 77.7499 },
];

// ~2km coordinate spread around a store
const randomOffset = () => (Math.random() - 0.5) * 0.04;

async function main() {
  console.log('Clearing existing database records...');
  await prisma.order.deleteMany();
  await prisma.rider.deleteMany();
  await prisma.store.deleteMany();
  await prisma.user.deleteMany();

  const hashedPassword = await bcrypt.hash('password123', 10);

  // 1. Create Demo Admin
  const admin = await prisma.user.create({
    data: {
      name: 'Operations Admin',
      email: 'admin@beram.com',
      password: hashedPassword,
      role: 'ADMIN',
    },
  });
  console.log(`Created Admin: ${admin.email} / password123`);

  // 2. Create 5 Stores
  const stores = [];
  for (const s of STORES_DATA) {
    const store = await prisma.store.create({ data: s });
    stores.push(store);
  }
  console.log(`Created ${stores.length} stores.`);

  // 3. Create 10 Riders (rider1@beram.com is the primary demo rider)
  const riders = [];
  for (let i = 1; i <= 10; i++) {
    const baseStore = stores[i % stores.length];
    const user = await prisma.user.create({
      data: {
        name: `Rider ${i}`,
        email: `rider${i}@beram.com`,
        password: hashedPassword,
        role: 'RIDER',
        rider: {
          create: {
            lat: baseStore.lat + randomOffset(),
            lng: baseStore.lng + randomOffset(),
          },
        },
      },
      include: { rider: true },
    });
    riders.push(user.rider);
  }
  console.log(`Created ${riders.length} riders (rider1@beram.com .. rider10@beram.com).`);

  // 4. Create 200 Orders across valid statuses
  // Keep active orders <= 2 per rider so we never violate the 2-order cap!
  const activeCounts = new Map(riders.map((r) => [r.id, 0]));
  const ordersToCreate = [];

  for (let i = 0; i < 200; i++) {
    const store = stores[i % stores.length];
    const customerLat = store.lat + randomOffset();
    const customerLng = store.lng + randomOffset();
    const amount = Math.floor(Math.random() * 800) + 150;

    let status = 'delivered';
    let riderId = riders[i % riders.length].id;
    let acceptedAt = new Date(Date.now() - 3600 * 1000);
    let deliveredAt = new Date(Date.now() - 1800 * 1000);

    if (i < 175) {
      // Historical completed or cancelled orders
      if (i % 7 === 0) {
        status = 'cancelled';
        riderId = null;
        acceptedAt = null;
        deliveredAt = null;
      }
    } else if (i < 190) {
      // Active in-progress orders (strictly <= 2 per rider)
      const eligibleRider = riders.find((r) => activeCounts.get(r.id) < 2);
      if (eligibleRider) {
        riderId = eligibleRider.id;
        activeCounts.set(eligibleRider.id, activeCounts.get(eligibleRider.id) + 1);
        status = i % 2 === 0 ? 'rider_assigned' : 'picked_up';
        deliveredAt = null;
      }
    } else {
      // Fresh unaccepted orders ready for live testing
      status = i % 2 === 0 ? 'placed' : 'accepted';
      riderId = null;
      acceptedAt = status === 'accepted' ? new Date() : null;
      deliveredAt = null;
    }

    ordersToCreate.push({
      storeId: store.id,
      riderId,
      customerLat,
      customerLng,
      amount,
      status,
      createdAt: status === 'placed' ? new Date() : new Date(Date.now() - 3600 * 1000),
      acceptedAt,
      deliveredAt,
    });
  }

  await prisma.order.createMany({ data: ordersToCreate });
  console.log(`Created ${ordersToCreate.length} orders.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });