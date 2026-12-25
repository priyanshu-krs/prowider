import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

// service: [all providers, mandatory providers]
const rules = {
  1: [[1, 2, 3, 4], [1]],
  2: [[5, 6, 7, 8], [5]],
  3: [[1, 2, 3, 4, 5, 6, 7, 8], [1, 4]],
};

for (let id = 1; id <= 8; id++) {
  await db.provider.upsert({ where: { id }, update: {}, create: { id, name: `Provider ${id}` } });
}
for (const [key, [ids, must]] of Object.entries(rules)) {
  const serviceId = Number(key);
  await db.service.upsert({
    where: { id: serviceId }, update: {},
    create: { id: serviceId, name: `Service ${serviceId}` },
  });
  for (const providerId of ids) {
    await db.providerService.upsert({
      where: { providerId_serviceId: { providerId, serviceId } }, update: {},
      create: { providerId, serviceId, mandatory: must.includes(providerId) },
    });
  }
}
await db.$disconnect();