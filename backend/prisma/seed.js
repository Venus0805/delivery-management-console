const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

// Center: Nagpur, Maharashtra
const NAGPUR_CENTER = { lat: 21.1458, lng: 79.0882 };

function randomOffset(range = 0.04) {
  return (Math.random() - 0.5) * range;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function main() {
  console.log('Seeding BeRAM Delivery Console (Nagpur)...');

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Admin User
  await prisma.user.upsert({
    where: { email: 'admin@beram.com' },
    update: {},
    create: {
      name: 'Operations Admin',
      email: 'admin@beram.com',
      password: passwordHash,
      role: 'ADMIN',
    },
  });

  // 2. 5 Stores in Nagpur
  const storesData = [
    {
      name: 'FreshMart Sitabuldi',
      address: 'Sitabuldi, Nagpur',
      lat: 21.1433,
      lng: 79.0806,
    },
    {
      name: 'FreshMart Dharampeth',
      address: 'Dharampeth, Nagpur',
      lat: 21.1415,
      lng: 79.0598,
    },
    {
      name: 'FreshMart Sadar',
      address: 'Sadar, Nagpur',
      lat: 21.1618,
      lng: 79.0819,
    },
    {
      name: 'FreshMart Wardhaman Nagar',
      address: 'Wardhaman Nagar, Nagpur',
      lat: 21.1502,
      lng: 79.1337,
    },
    {
      name: 'FreshMart Manish Nagar',
      address: 'Manish Nagar, Nagpur',
      lat: 21.0935,
      lng: 79.0664,
    },
  ];

  const existingStores = await prisma.store.findMany();
  let stores = existingStores;

  if (existingStores.length === 0) {
    stores = await Promise.all(
      storesData.map((s) => prisma.store.create({ data: s }))
    );
  }

  // 3. 10 Riders around Nagpur
  const riders = [];
  for (let i = 1; i <= 10; i++) {
    const email = `rider${i}@beram.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name: `Rider ${i}`,
        email,
        password: passwordHash,
        role: 'RIDER',
      },
    });

    const rider = await prisma.rider.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        lat: NAGPUR_CENTER.lat + randomOffset(0.05),
        lng: NAGPUR_CENTER.lng + randomOffset(0.05),
      },
    });

    riders.push(rider);
  }

  // 4. 200 Historical & Active Orders
  const existingOrderCount = await prisma.order.count();
  if (existingOrderCount > 0) {
    console.log(`Database already has ${existingOrderCount} orders. Skipping order seed.`);
    return;
  }

  const now = Date.now();
  const ordersToCreate = [];

  for (let i = 0; i < 200; i++) {
    const store = stores[i % stores.length];
    const customerLat = store.lat + randomOffset(0.035);
    const customerLng = store.lng + randomOffset(0.035);
    const amount = randomInt(180, 1450);

    // Weighted statuses: mostly delivered, some cancelled, a few placed/accepted
    let status = 'delivered';
    if (i >= 165 && i < 185) status = 'cancelled';
    else if (i >= 185 && i < 193) status = 'placed';
    else if (i >= 193) status = 'accepted';

    if (status === 'delivered') {
      // Historical order created 2 to 72 hours ago, delivered in 18–45 minutes
      const hoursAgo = randomInt(2, 72);
      const deliveryMinutes = randomInt(18, 45);
      const createdAt = new Date(now - hoursAgo * 60 * 60 * 1000);
      const acceptedAt = new Date(createdAt.getTime() + randomInt(1, 3) * 60 * 1000);
      const deliveredAt = new Date(createdAt.getTime() + deliveryMinutes * 60 * 1000);
      const rider = riders[i % riders.length];

      ordersToCreate.push({
        storeId: store.id,
        riderId: rider.id,
        customerLat,
        customerLng,
        amount,
        status,
        createdAt,
        acceptedAt,
        deliveredAt,
      });
    } else if (status === 'cancelled') {
      const hoursAgo = randomInt(1, 48);
      const createdAt = new Date(now - hoursAgo * 60 * 60 * 1000);

      ordersToCreate.push({
        storeId: store.id,
        customerLat,
        customerLng,
        amount,
        status,
        createdAt,
      });
    } else {
      // Fresh 'placed' or 'accepted' orders so auto-cancel doesn't wipe them immediately on boot
      const createdAt = new Date(now - randomInt(5, 30) * 1000);
      ordersToCreate.push({
        storeId: store.id,
        customerLat,
        customerLng,
        amount,
        status,
        createdAt,
        acceptedAt: status === 'accepted' ? new Date(now) : null,
      });
    }
  }

  await prisma.order.createMany({ data: ordersToCreate });

  console.log(`Seed complete: 1 admin, ${stores.length} Nagpur stores, ${riders.length} riders, ${ordersToCreate.length} orders.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });