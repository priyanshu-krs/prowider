"use client";
import { useState } from "react";

export default function RequestService() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    setBusy(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const out = await res.json();
      setMessage(out.error || (out.status === "ASSIGNED"
        ? "Enquiry sent to 3 providers."
        : `Enquiry saved. Allocation pending: ${out.reason}`));
      if (res.ok) form.reset();
    } catch {
      setMessage("Network error. Please try again.");
    }
    setBusy(false);
  }

  return (
    <main style={{ maxWidth: 420, margin: "40px auto", padding: 16 }}>
      <h1>Request a service</h1>
      <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
        <input name="name" placeholder="Customer name" required />
        <input name="mobile" placeholder="Mobile number" pattern="\d{10}" required />
        <input name="city" placeholder="City" required />
        <select name="serviceId">
          <option value="1">Service 1</option>
          <option value="2">Service 2</option>
          <option value="3">Service 3</option>
        </select>
        <textarea name="description" placeholder="Describe your requirement" required />
        <button disabled={busy}>{busy ? "Sending…" : "Submit"}</button>
      </form>
      <p role="status">{message}</p>
    </main>
  );
}