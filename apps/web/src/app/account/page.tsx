"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

type User = { id: string; username: string; displayName: string | null; email: string; emailVerified: boolean; phone: string | null };
type Order = { id: string; status: string; createdAt: string; listingTitle: string | null; listing: { title: string } | null };
type Address = { id: string; fullName: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; country: string; isDefault: boolean };

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  useEffect(() => {
    Promise.all([apiFetch<{user: User}>("/api/auth/me"), apiFetch<{orders: Order[]}>("/api/orders/me"), apiFetch<{addresses: Address[]}>("/api/addresses")])
      .then(([profile, purchases, savedAddresses]) => { setUser(profile.user); setOrders(purchases.orders); setAddresses(savedAddresses.addresses); })
      .catch(() => router.replace("/login?next=%2Faccount"));
  }, [router]);

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    router.push("/"); router.refresh();
  }
  async function deleteAccount() {
    setDeletingAccount(true);
    setDeleteError("");
    try {
      await apiFetch("/api/auth/me", { method: "DELETE" });
      setUser(null);
      setOrders([]);
      setAddresses([]);
      setDeleteDialogOpen(false);
      router.replace("/");
      router.refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete this account.");
    } finally {
      setDeletingAccount(false);
    }
  }
  async function deleteAddress(id: string) {
    try { await apiFetch(`/api/addresses/${id}`, { method: "DELETE" }); setAddresses(current => current.filter(address => address.id !== id)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete this address."); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{user: User}>("/api/auth/me", { method: "PATCH", body: JSON.stringify({ displayName: form.get("displayName"), phone: form.get("phone") }) });
      setUser(result.user); setMessage("Account details saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save profile."); }
  }
  if (!user) return <p className="muted">Loading your account…</p>;
  return <section>
    <div className="account-page-header">
      <div>
        <p className="eyebrow">Your account</p>
        <h1 className="page-heading">Welcome, {user.displayName || user.username}</h1>
      </div>
      <div className="account-header-actions">
        <button className="subtle-button" type="button" onClick={logout}>Log out</button>
        <button className="account-delete-button" type="button" onClick={() => { setDeleteError(""); setDeleteDialogOpen(true); }}>Delete account</button>
      </div>
    </div>
    <div className="account-grid">
      <div><form className="form-card" onSubmit={save}><h2 className="section-heading profile-card-heading">Profile</h2>
        <label htmlFor="displayName">Name</label><input id="displayName" name="displayName" defaultValue={user.displayName || ""} />
        <label htmlFor="email">Email</label><input id="email" value={user.email} disabled />
        <p className="verified-label">{user.emailVerified ? "✓ Email verified" : "Email not verified"}</p>
        <label htmlFor="phone">Phone number</label><input id="phone" name="phone" type="tel" defaultValue={user.phone || ""} />
        <button className="form-submit">Save details</button>{message && <p>{message}</p>}{error && <p className="error-message">{error}</p>}
      </form></div>
      <div><div className="account-section-heading"><h2 className="section-heading">My addresses</h2><Link className="button-link" href="/account/addresses/new">+ Add New Address</Link></div>
        {addresses.length ? <div className="address-list">{addresses.map(address => {
          const line1 = address.line1.trim();
          const line2 = address.line2?.trim();
          const showLine2 = Boolean(line2 && line2.toLocaleLowerCase() !== line1.toLocaleLowerCase());
          return <article className="order-card" key={address.id}><strong>{address.fullName} · {address.phone}</strong>{address.isDefault && <span className="status-pill">Default</span>}<p>{line1}{showLine2 ? `, ${line2}` : ""}<br />{address.city}, {address.state} {address.pincode}</p><button className="subtle-button address-delete-button" type="button" onClick={() => deleteAddress(address.id)}>Delete</button></article>;
        })}</div> : <p className="empty-state">No saved addresses yet.</p>}
        {error && <p className="error-message" role="alert">{error}</p>}
        <h2 className="section-heading">My orders</h2>{orders.length ? <div className="order-list">{orders.map(order => <Link className="order-card" href={`/orders/${order.id}`} key={order.id}><strong>{order.listing?.title || order.listingTitle || "Listing no longer available"}</strong><p className="muted">{new Date(order.createdAt).toLocaleDateString()} · {order.status}</p><span className="text-link">View tracking</span></Link>)}</div> : <p className="account-orders-empty">Your purchases and tracking updates will appear here.</p>}</div>
    </div>
    {deleteDialogOpen && <div className="account-delete-backdrop">
      <section className="account-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-account-heading">
        <h2 id="delete-account-heading">Delete your account?</h2>
        <p>This permanently removes your profile, addresses, and listings.</p>
        {deleteError && <p className="error-message" role="alert">{deleteError}</p>}
        <div className="account-delete-actions">
          <button className="subtle-button" type="button" disabled={deletingAccount} onClick={() => setDeleteDialogOpen(false)}>Cancel</button>
          <button className="account-delete-confirm" type="button" disabled={deletingAccount} onClick={deleteAccount}>{deletingAccount ? "Deleting…" : "Confirm delete"}</button>
        </div>
      </section>
    </div>}
  </section>;
}
