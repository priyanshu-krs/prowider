import { db } from "@/lib/db";
import { month } from "@/lib/allocate";
export const dynamic = "force-dynamic";

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const search = q.get("search") || "";
  const service = Number(q.get("service")) || undefined;
  const page = Math.max(1, Number(q.get("page")) || 1);
  const lead = {
    serviceId: service,
    OR: ["name", "mobile", "city", "description"].map((f) => ({
      [f]: { contains: search, mode: "insensitive" },
    })),
  };
  const rows = await db.provider.findMany({
    orderBy: { id: "asc" },
    include: {
      services: { orderBy: { serviceId: "asc" } },
      _count: { select: { leads: true } },
      leads: { where: { lead }, include: { lead: true }, orderBy: { id: "desc" }, skip: (page - 1) * 5, take: 5 },
    },
  });
  return Response.json(rows.map((p) => ({
    id: p.id, name: p.name, active: p.active, subscribed: p.subscribed, quota: p.quota,
    services: p.services.map((s) => `Service ${s.serviceId}`).join(", "),
    total: p._count.leads,
    remaining: p.quota - (p.period === month() ? p.used : 0),
    leads: p.leads.map((a) => a.lead),
  })));
}