"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Order = {
  id: string;
  status: string;
  amountCents: number;
  createdAt: string;
  listingTitle: string | null;
  listing: { id: string; title: string; images: string[]; priceCents: number } | null;
};

const formatPrice = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ orders: Order[] }>("/api/orders/me")
      .then((result) => setOrders(result.orders))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load orders."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <p className="eyebrow">Your purchases</p>
      <h1 className="page-heading">Orders</h1>
      {loading && <p className="muted">Loading orders…</p>}
      {error && <p className="muted">{error} <Link className="text-link" href="/account">Sign in</Link></p>}
      {!loading && !error && orders.length === 0 && <p className="muted">No orders yet.</p>}
      <div className="order-list">
        {orders.map((order) => (
          <article className="order-card" key={order.id}>
            <p className="status-pill">{order.status}</p>
            <h2>{order.listing
              ? <Link href={`/listing/${order.listing.id}`}>{order.listing.title}</Link>
              : order.listingTitle || "Listing no longer available"}
            </h2>
            <p className="muted">{new Date(order.createdAt).toLocaleDateString()}</p>
            <p className="price">{formatPrice(order.amountCents)}</p>
            <Link className="text-link" href={`/orders/${order.id}`}>View order details</Link>
          </article>
        ))}
      </div>
    </section>
  );
}
