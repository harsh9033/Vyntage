"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function BuyButton({
  listingId,
  status,
}: {
  listingId: string;
  status: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const handleCheckout = () => {
    setLoading(true);
    router.push(`/checkout/address?listingId=${encodeURIComponent(listingId)}`);
  };

  if (status !== "ACTIVE") {
    return (
      <button disabled className="buy-button">
        {status === "SOLD" ? "Sold" : "Currently Reserved"}
      </button>
    );
  }

  return (
    <button onClick={handleCheckout} disabled={loading} className="buy-button">
      {loading ? "Opening checkout…" : "Buy Now"}
    </button>
  );
}
