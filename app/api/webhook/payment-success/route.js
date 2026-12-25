import crypto from "crypto";
import { db } from "@/lib/db";
import { month } from "@/lib/allocate";

export async function POST(req) {
  const raw = await req.text();
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Secret not set" }, { status: 500 });
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(raw).digest("hex"));
  const received = Buffer.from(req.headers.get("x-signature") || "");
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }
  const { eventId, orderId, type } = JSON.parse(raw);
  if (!eventId || !orderId || !["payment.success", "payment.failed"].includes(type)) {
    return Response.json({ error: "Bad event" }, { status: 400 });
  }
  try {
    const result = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(1)`;
      await tx.webhookEvent.create({ data: { eventId, orderId, type } });
      const payment = await tx.payment.findUniqueOrThrow({ where: { orderId } });
      if (payment.status === "SUCCESS") return "Already paid, nothing changed";
      const ok = type === "payment.success";
      await tx.payment.update({ where: { orderId }, data: { status: ok ? "SUCCESS" : "FAILED" } });
      if (ok) {
        await tx.provider.update({
          where: { id: payment.providerId },
          data: { subscribed: true, used: 0, period: month(), quota: 10 },
        });
      }
      return ok ? "Subscription activated, quota reset" : "Payment failed, nothing activated";
    }, { maxWait: 60000, timeout: 60000 });
    return Response.json({ result });
  } catch (e) {
    if (e.code === "P2002") return Response.json({ result: "Duplicate event ignored" });
    console.error(e);
    return Response.json({ error: "Could not process" }, { status: 500 });
  }
}