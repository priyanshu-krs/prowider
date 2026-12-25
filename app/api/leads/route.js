import { createLead } from "@/lib/leads";
export const maxDuration = 60;

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const text = (v) => (typeof v === "string" ? v.trim() : "");
  const data = {
    name: text(body?.name), mobile: text(body?.mobile), city: text(body?.city),
    description: text(body?.description), serviceId: Number(body?.serviceId),
  };
  if (!data.name || !data.city || !data.description ||
      !/^\d{10}$/.test(data.mobile) || ![1, 2, 3].includes(data.serviceId)) {
    return Response.json({ error: "Fill all fields. Mobile must be 10 digits." }, { status: 400 });
  }
  try {
    const lead = await createLead(data);
    return Response.json({ id: lead.id, status: lead.status, reason: lead.pendingReason }, { status: 201 });
  } catch (e) {
    if (e.code === "P2002") {
      return Response.json({ error: "This number already has an enquiry for this service." }, { status: 409 });
    }
    console.error(e);
    return Response.json({ error: "Could not save. Please try again." }, { status: 500 });
  }
}