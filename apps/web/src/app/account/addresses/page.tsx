"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

type Address = { id: string; fullName: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; country: string; isDefault: boolean };
export default function AddressesPage() {
  const router = useRouter(); const [addresses, setAddresses] = useState<Address[]>([]); const [error, setError] = useState("");
  async function refresh() { const result = await apiFetch<{addresses: Address[]}>("/api/addresses"); setAddresses(result.addresses); }
  useEffect(() => { refresh().catch(() => router.replace("/login?next=%2Faccount%2Faddresses")); }, [router]);
  async function remove(id: string) { try { await apiFetch(`/api/addresses/${id}`, {method:"DELETE"}); await refresh(); } catch (e) {setError(e instanceof Error ? e.message : "Could not remove address.");} }
  async function makeDefault(id: string) { try { await apiFetch(`/api/addresses/${id}`, {method:"PATCH", body:JSON.stringify({isDefault:true})}); await refresh(); } catch (e) {setError(e instanceof Error ? e.message : "Could not update address.");} }
  return <section><Link className="text-link" href="/account">← Account</Link><div className="account-section-heading"><div><p className="eyebrow">Delivery details</p><h1 className="page-heading">Saved addresses</h1></div><Link className="button-link" href="/account/addresses/new">+ Add New Address</Link></div>
    {error && <p role="alert" className="error-message">{error}</p>}<div className="address-list">{addresses.map(a => <article key={a.id} className="order-card"><strong>{a.fullName} · {a.phone}</strong>{a.isDefault && <span className="status-pill">Default</span>}<p>{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}, {a.state} {a.pincode}, {a.country}</p><div className="address-actions">{!a.isDefault && <button className="subtle-button" onClick={() => makeDefault(a.id)}>Make default</button>}<button className="subtle-button" onClick={() => remove(a.id)}>Remove</button></div></article>)}</div>
    <Link className="button-link" href="/account/addresses/new">+ Add New Address</Link>
  </section>;
}
