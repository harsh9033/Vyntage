import { notFound, redirect } from "next/navigation";
import { BillPayment } from "@/components/BillPayment";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
type Listing = { id: string; title: string; description: string; priceCents: number; images: string[]; status: string; city: string; state: string };
export default async function CheckoutBillPage({ searchParams }: { searchParams: Promise<{listingId?: string; addressId?: string}> }) {
  const { listingId, addressId } = await searchParams;
  if (!listingId || !addressId) redirect(listingId ? `/checkout/address?listingId=${encodeURIComponent(listingId)}` : "/");
  const response = await fetch(`${API}/api/listings/${encodeURIComponent(listingId)}`, {cache:"no-store"});
  if(response.status===404) notFound(); if(!response.ok) throw new Error("Could not load this listing.");
  const {listing}=await response.json() as {listing:Listing};
  return <BillPayment listing={listing} addressId={addressId}/>;
}
