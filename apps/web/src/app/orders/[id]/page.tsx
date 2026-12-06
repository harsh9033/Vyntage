import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

type Order = {
  id: string;
  status: string;
  amountCents: number;
  createdAt: string;
  listingTitle: string | null;
  listing: { id: string; title: string; seller: { username: string } } | null;
  buyer: { username: string } | null;
  shippingName: string | null;
  shippingPhone: string | null;
  shippingLine1: string | null;
  shippingLine2: string | null;
  shippingCity: string | null;
  shippingState: string | null;
  shippingPostalCode: string | null;
  shippingCountry: string | null;
  shippingAddress: { fullName?: string | null; phone?: string | null; line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; pincode?: string | null; country?: string | null };
  statusEvents: { id: string; status: string; note: string | null; createdAt: string }[];
};

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const formatPrice = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);

async function getOrder(id: string): Promise<Order | null> {
  const cookieHeader = (await cookies()).getAll().map(({ name, value }) => `${name}=${value}`).join("; ");
  const response = await fetch(`${API_URL}/api/orders/${encodeURIComponent(id)}`, {
    cache: "no-store",
    headers: { cookie: cookieHeader },
  });
  if (response.status === 401 || response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw new Error("Could not load this order.");
  return (await response.json() as { order: Order }).order;
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let order: Order | null;
  try {
    order = await getOrder(id);
  } catch {
    throw new Error("The marketplace API is unavailable.");
  }
  if (!order) notFound();

  return (
    <section className="order-detail">
      <p className="eyebrow">Order details</p>
      <h1 className="page-heading">Your order</h1>
      <article className="order-card">
        <p className="status-pill">{order.status}</p>
        <h2>{order.listing
          ? <Link className="text-link" href={`/listing/${order.listing.id}`}>{order.listing.title}</Link>
          : order.listingTitle || "Listing no longer available"}
        </h2>
        <p className="muted">Order placed {new Date(order.createdAt).toLocaleString("en-IN")}</p>
        <p>Buyer: {order.buyer ? `@${order.buyer.username}` : "Deleted account"}</p>
        <p>Seller: {order.listing
          ? <Link className="text-link" href={`/profile/${encodeURIComponent(order.listing.seller.username)}`}>@{order.listing.seller.username}</Link>
          : "Deleted account"}
        </p>
        <p className="detail-price">{formatPrice(order.amountCents)}</p>
        {(order.shippingAddress?.fullName || order.shippingName) && <div className="shipping-summary"><h3>Delivery address</h3><p>{order.shippingAddress?.fullName || order.shippingName}{(order.shippingAddress?.phone || order.shippingPhone) ? ` · ${order.shippingAddress?.phone || order.shippingPhone}` : ""}<br />{order.shippingAddress?.line1 || order.shippingLine1}{(order.shippingAddress?.line2 || order.shippingLine2) ? `, ${order.shippingAddress?.line2 || order.shippingLine2}` : ""}<br />{[order.shippingAddress?.city || order.shippingCity, order.shippingAddress?.state || order.shippingState, order.shippingAddress?.pincode || order.shippingPostalCode].filter(Boolean).join(", ")}{(order.shippingAddress?.country || order.shippingCountry) ? `, ${order.shippingAddress?.country || order.shippingCountry}` : ""}</p></div>}
      </article>
      <h2 className="section-heading">Status history</h2>
      {order.statusEvents.length === 0 ? <p className="muted">No status updates yet.</p> : (
        <ol className="timeline">
          {order.statusEvents.map((event) => (
            <li key={event.id}>
              <span className="status-pill">{event.status}</span>
              <time className="muted" dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString("en-IN")}</time>
              {event.note && <p>{event.note}</p>}
            </li>
          ))}
        </ol>
      )}
      <Link className="text-link" href="/orders">Back to orders</Link>
    </section>
  );
}
