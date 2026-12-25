import { db } from "@/lib/db";
import { allocate } from "@/lib/allocate";

export const runAllocation = (fn) => db.$transaction(fn, { maxWait: 60000, timeout: 60000 });

export async function notify(leadId, fail = false) {
    // Simulated email. A real email service would be called here.
    await db.assignment.updateMany({
        where: { leadId, notifyStatus: { not: "SENT" } },
        data: fail
            ? { notifyStatus: "FAILED", notifyError: "Simulated email failure" }
            : { notifyStatus: "SENT", notifyError: null },
    });
}

export async function createLead(data) {
    const lead = await runAllocation(async (tx) => allocate(tx, await tx.lead.create({ data })));
    if (lead.status === "ASSIGNED") {
        await notify(lead.id, data.description.includes("fail-email")).catch(console.error);
    }
    return lead;
}