import { notFound, redirect } from "next/navigation";
import { AddressPicker } from "@/components/AddressPicker";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
type Listing = { id: string; title: string; priceCents: number; images: string[]; status: string };
export default async function CheckoutAddressPage({ searchParams }: { searchParams: Promise<{listingId?: string; selectedAddressId?: string}> }) {
  const { listingId, selectedAddressId } = await searchParams;
  if (!listingId) redirect("/");
  const response = await fetch(`${API}/api/listings/${encodeURIComponent(listingId)}`, { cache: "no-store" });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Could not load this listing.");
  const { listing } = await response.json() as {listing: Listing};
  return <AddressPicker listing={listing} selectedAddressId={selectedAddressId} />;
}
