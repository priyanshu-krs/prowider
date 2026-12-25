import crypto from "crypto";
import { db } from "@/lib/db";
import { allocate } from "@/lib/allocate";
import { createLead, notify, runAllocation } from "@/lib/leads";
import { POST as subscribe } from "@/app/api/subscribe/route";
import { POST as webhook } from "@/app/api/webhook/payment-success/route";
export const maxDuration = 60;

function randomLead() {
    return createLead({
        name: "Test", city: "Delhi", description: "Test lead",
        mobile: String(crypto.randomInt(6000000000, 10000000000)),
        serviceId: crypto.randomInt(1, 4),
    });
}

async function pay(req, providerId, action) {
    const sub = await subscribe(new Request(req.url, {
        method: "POST", headers: req.headers, body: JSON.stringify({ providerId }),
    }));
    const { orderId } = await sub.json();
    const body = JSON.stringify({
        eventId: crypto.randomUUID(), orderId,
        type: action === "failed" ? "payment.failed" : "payment.success",
    });
    const signature = action === "invalid" ? "wrong"
        : crypto.createHmac("sha256", process.env.WEBHOOK_SECRET).update(body).digest("hex");
    const send = async () => (await webhook(new Request(req.url, {
        method: "POST", headers: { "x-signature": signature }, body,
    }))).json();
    return action === "duplicate" ? [await send(), await send()] : send();
}

export async function POST(req) {
    if (!process.env.ADMIN_KEY || req.headers.get("x-admin-key") !== process.env.ADMIN_KEY) {
        return Response.json({ error: "Wrong admin key" }, { status: 401 });
    }
    const { action, providerId, count } = await req.clone().json();

    if (action === "leads") {
        const results = await Promise.allSettled(Array.from({ length: Math.min(count, 20) }, randomLead));
        return Response.json(results.map((r) => r.value
            ? { id: r.value.id, status: r.value.status, reason: r.value.pendingReason }
            : { error: r.reason.message }));
    }
    if (["success", "failed", "duplicate", "invalid"].includes(action)) {
        return Response.json(await pay(req, providerId, action));
    }
    if (action === "toggle") {
        const p = await db.provider.findUnique({ where: { id: providerId } });
        return Response.json(await db.provider.update({ where: { id: providerId }, data: { active: !p.active } }));
    }
    if (action === "retry") {
        const pending = await db.lead.findMany({ where: { status: "PENDING" }, orderBy: { id: "asc" }, take: 20 });
        for (const lead of pending) {
            const done = await runAllocation((tx) => allocate(tx, lead));
            if (done.status === "ASSIGNED") await notify(lead.id);
        }
        const failed = await db.assignment.findMany({ where: { notifyStatus: { not: "SENT" } } });
        for (const id of new Set(failed.map((a) => a.leadId))) await notify(id);
    }
    return Response.json({
        providers: await db.provider.findMany({ orderBy: { id: "asc" } }),
        pendingLeads: await db.lead.findMany({ where: { status: "PENDING" } }),
        unsentNotifications: await db.assignment.findMany({ where: { notifyStatus: { not: "SENT" } } }),
        events: await db.webhookEvent.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
    });
}