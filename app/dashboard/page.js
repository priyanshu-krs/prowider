"use client";
import { useEffect, useState } from "react";

export default function Dashboard() {
    const [providers, setProviders] = useState([]);
    const [search, setSearch] = useState("");
    const [service, setService] = useState("");
    const [page, setPage] = useState(1);

    useEffect(() => {
        let current = true;
        const load = async () => {
            const res = await fetch(`/api/dashboard?${new URLSearchParams({ search, service, page })}`);
            if (res.ok && current) setProviders(await res.json());
        };
        load();
        const timer = setInterval(load, 3000);
        return () => { current = false; clearInterval(timer); };
    }, [search, service, page]);

    return (
        <main style={{ maxWidth: 900, margin: "auto", padding: 16 }}>
            <h1>Provider dashboard</h1>
            <input placeholder="Search leads" value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            <select value={service} onChange={(e) => { setService(e.target.value); setPage(1); }}>
                <option value="">All services</option>
                {[1, 2, 3].map((n) => <option key={n} value={n}>Service {n}</option>)}
            </select>
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span> Page {page} </span>
            <button disabled={!providers.some((p) => p.leads.length === 5)} onClick={() => setPage(page + 1)}>Next</button>
            {providers.map((p) => (
                <section key={p.id} style={{ borderTop: "1px solid gray", padding: "12px 0" }}>
                    <h2>{p.name}</h2>
                    <p>{p.services}. Quota: {p.quota}. Remaining: {p.remaining}. Total received: {p.total}.
                        {p.subscribed ? " Subscribed." : ""}{p.active ? "" : " Inactive."}</p>
                    <ul>
                        {p.leads.map((l) => (
                            <li key={l.id}>{l.name}, {l.mobile}, {l.city}, Service {l.serviceId}: {l.description} ({new Date(l.createdAt).toLocaleString()})</li>
                        ))}
                    </ul>
                </section>
            ))}
        </main>
    );
}