import { db } from "@/lib/db";

export async function POST(req) {
    if (!process.env.ADMIN_KEY || req.headers.get("x-admin-key") !== process.env.ADMIN_KEY) {
        return Response.json({ error: "Not allowed" }, { status: 401 });
    }
    const { providerId } = await req.json();
    const provider = await db.provider.findUnique({ where: { id: Number(providerId) } });
    if (!provider) return Response.json({ error: "Unknown provider" }, { status: 404 });
    const payment = await db.payment.create({
        data: { orderId: crypto.randomUUID(), providerId: provider.id },
    });
    return Response.json(payment, { status: 201 });
}