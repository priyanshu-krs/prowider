"use client";
import { useState } from "react";

const buttons = [
    ["1 test lead", "leads", 1], ["10 leads", "leads", 10], ["20 leads", "leads", 20],
    ["Successful payment", "success"], ["Failed payment", "failed"],
    ["Duplicate webhook", "duplicate"], ["Invalid signature", "invalid"],
    ["Activate/deactivate provider", "toggle"],
    ["View quotas and pending", "status"], ["Retry failed", "retry"],
];

export default function TestTools() {
    const [key, setKey] = useState("");
    const [providerId, setProviderId] = useState(1);
    const [output, setOutput] = useState("");

    async function run(action, count) {
        setOutput("Working…");
        try {
            const res = await fetch("/api/test", {
                method: "POST", headers: { "x-admin-key": key },
                body: JSON.stringify({ action, count, providerId }),
            });
            setOutput(JSON.stringify(await res.json(), null, 2));
        } catch {
            setOutput("Request failed. Check the terminal.");
        }
    }

    return (
        <main style={{ maxWidth: 800, margin: "auto", padding: 16 }}>
            <h1>Test tools</h1>
            <input type="password" placeholder="Admin key" value={key} onChange={(e) => setKey(e.target.value)} />
            <select value={providerId} onChange={(e) => setProviderId(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Provider {n}</option>)}
            </select>
            <p>{buttons.map(([label, action, count]) => (
                <button key={label} onClick={() => run(action, count)} style={{ margin: 4 }}>{label}</button>
            ))}</p>
            <pre style={{ overflow: "auto" }}>{output}</pre>
        </main>
    );
}