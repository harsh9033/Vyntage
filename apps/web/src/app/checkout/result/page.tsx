import Link from "next/link";

export default async function CheckoutResultPage({ searchParams }: { searchParams: Promise<{status?:string;orderId?:string;listingId?:string;addressId?:string;reason?:string}> }) {
  const {status,orderId,listingId,addressId,reason}=await searchParams;
  if(status==="success"&&orderId)return <section className="verification-card"><p className="eyebrow">Payment successful · Step 3 of 3</p><h1 className="page-heading">Order confirmed</h1><p className="muted">Your payment is verified and your order is ready.</p><div className="checkout-nav-actions"><Link className="button-link" href={`/orders/${encodeURIComponent(orderId)}`}>Track Order</Link><Link className="text-link" href="/">Continue Shopping</Link></div></section>;
  const retry=listingId&&addressId?`/checkout/bill?listingId=${encodeURIComponent(listingId)}&addressId=${encodeURIComponent(addressId)}`:"/";
  return <section className="verification-card"><p className="eyebrow">Payment not completed · Step 3 of 3</p><h1 className="page-heading">Payment failed</h1><p className="muted">{reason||"The payment was not completed. You can retry securely."}</p><div className="checkout-nav-actions"><Link className="button-link" href={retry}>Retry Payment</Link><Link className="text-link" href="/">Continue Shopping</Link></div></section>;
}
