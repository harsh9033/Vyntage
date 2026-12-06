import { redirect } from "next/navigation";

export default async function CheckoutRedirect({ searchParams }: { searchParams: Promise<{listingId?: string}> }) {
  const { listingId } = await searchParams;
  redirect(listingId ? `/checkout/address?listingId=${encodeURIComponent(listingId)}` : "/");
}
