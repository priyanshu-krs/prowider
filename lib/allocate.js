export const month = () => new Date().toISOString().slice(0, 7); // UTC month

// Must be called inside a transaction
export async function allocate(tx, lead) {
  // Only one allocation runs at a time. The lock is released at commit/rollback.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(1)`;

  const current = await tx.lead.findUnique({ where: { id: lead.id } });
  if (current.status === "ASSIGNED") return current; // safe to retry

  const service = await tx.service.findUnique({
    where: { id: lead.serviceId },
    include: { providers: { include: { provider: true }, orderBy: { providerId: "asc" } } },
  });
  const period = month();
  const canTake = (p) => p.active && (p.period !== period || p.used < p.quota);
  const pending = (pendingReason) =>
    tx.lead.update({ where: { id: lead.id }, data: { pendingReason } });

  const must = service.providers.filter((x) => x.mandatory);
  const blocked = must.find((x) => !canTake(x.provider));
  if (blocked) return pending(`${blocked.provider.name} is inactive or out of quota`);

  // Rotation: start with providers after the cursor, then wrap around
  const pool = service.providers.filter((x) => !x.mandatory && canTake(x.provider));
  const ordered = [
    ...pool.filter((x) => x.providerId > service.cursor),
    ...pool.filter((x) => x.providerId <= service.cursor),
  ];
  const needed = 3 - must.length;
  if (ordered.length < needed) return pending("Not enough eligible providers");
  const rotated = ordered.slice(0, needed);

  for (const { provider } of [...must, ...rotated]) {
    await tx.provider.update({
      where: { id: provider.id },
      data: { period, used: provider.period === period ? { increment: 1 } : 1 },
    });
    await tx.assignment.create({ data: { leadId: lead.id, providerId: provider.id } });
  }
  await tx.service.update({
    where: { id: service.id },
    data: { cursor: rotated[rotated.length - 1].providerId },
  });
  return tx.lead.update({
    where: { id: lead.id },
    data: { status: "ASSIGNED", pendingReason: null },
  });
}