"use client";

import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
type Listing = { id: string; title: string; description: string; priceCents: number; images: string[]; status: string; city: string; state: string };
type Address = { id: string; fullName: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; country: string };
type PaymentResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type PaymentFailure = { error?: { description?: string } };
type RzpOptions = { key: string; amount: number; currency: string; name: string; description: string; order_id: string; handler: (response: PaymentResponse)=>void; modal?: {ondismiss?:()=>void}; theme?: {color:string} };
type RazorpayInstance = { open:()=>void; on:(event:"payment.failed", handler:(response:PaymentFailure)=>void)=>void };
declare global { interface Window { Razorpay?: new (options:RzpOptions)=>RazorpayInstance } }
const money=(p:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(p/100);

export function BillPayment({listing,addressId}:{listing:Listing;addressId:string}) {
  const router=useRouter(); const [address,setAddress]=useState<Address|null>(null); const [ready,setReady]=useState(false); const [pending,setPending]=useState(false); const [error,setError]=useState("");
  useEffect(()=>{apiFetch<{addresses:Address[]}>("/api/addresses").then(({addresses})=>{const chosen=addresses.find(a=>a.id===addressId);if(chosen)setAddress(chosen);else router.replace(`/checkout/address?listingId=${encodeURIComponent(listing.id)}`)}).catch(()=>router.replace(`/login?next=${encodeURIComponent(`/checkout/bill?listingId=${listing.id}&addressId=${addressId}`)}`));},[addressId,listing.id,router]);
  function result(status:"success"|"failed", extras:Record<string,string>) { const params=new URLSearchParams({status,...extras}); router.push(`/checkout/result?${params.toString()}`); }
  async function makePayment() {
    setError(""); if(!address){setError("Select a delivery address first.");return;} if(!window.Razorpay){setError("Payment window is still loading.");return;}
    setPending(true);
    try {
      const order=await apiFetch<{orderId:string;amount:number;currency:string;keyId:string}>("/api/checkout",{method:"POST",body:JSON.stringify({listingId:listing.id,addressId})});
      const modal=new window.Razorpay({key:order.keyId,amount:order.amount,currency:order.currency,name:"Vyntage Marketplace",description:listing.title,order_id:order.orderId,theme:{color:"#355b45"},modal:{ondismiss:()=>setPending(false)},handler:async(response)=>{
        try { const verified=await apiFetch<{verified:boolean;orderId:string}>("/api/checkout/verify",{method:"POST",body:JSON.stringify(response)}); if(!verified.verified)throw new Error("Payment could not be verified."); result("success",{orderId:verified.orderId}); }
        catch(e){result("failed",{listingId:listing.id,addressId,reason:e instanceof Error?e.message:"Payment verification failed"});}
      }});
      modal.on("payment.failed",response=>result("failed",{listingId:listing.id,addressId,reason:response.error?.description||"Payment failed. Please try again."}));
      modal.open();
    } catch(e){setError(e instanceof Error?e.message:"Could not start payment.");setPending(false);}
  }
  return <section className="checkout-page"><Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" onReady={()=>setReady(true)}/>
    <p className="eyebrow">Checkout · Step 2 of 3</p><h1 className="page-heading">Review your bill</h1>
    <div className="checkout-grid"><div><article className="checkout-item">{listing.images[0]?<Image src={listing.images[0]} alt={listing.title} width={120} height={120}/>:<div className="checkout-thumb">V</div>}<div><h2>{listing.title}</h2><strong>{money(listing.priceCents)}</strong><p className="muted">{listing.city}{listing.state?`, ${listing.state}`:""}</p></div></article>
      <div className="checkout-address-card"><div className="account-section-heading"><h2>Delivering to</h2><Link className="text-link" href={`/checkout/address?listingId=${encodeURIComponent(listing.id)}&selectedAddressId=${encodeURIComponent(addressId)}`}>Change</Link></div>{address?<p><strong>{address.fullName} · {address.phone}</strong><br/>{address.line1}{address.line2?`, ${address.line2}`:""}<br/>{address.city}, {address.state} {address.pincode}, {address.country}</p>:<p className="muted">Loading address…</p>}</div>
      {listing.status!=="ACTIVE"&&<p className="error-message">This listing is no longer available.</p>}{error&&<p className="error-message" role="alert">{error}</p>}
      <button className="buy-button" onClick={makePayment} disabled={!ready||pending||listing.status!=="ACTIVE"}>{pending?"Opening Razorpay…":ready?"Make Payment":"Loading payment…"}</button>
    </div><aside className="cost-card"><h2>Bill details</h2><p><span>Item price</span><strong>{money(listing.priceCents)}</strong></p><p><span>Delivery fee</span><strong>Free</strong></p><p><span>Platform fee</span><strong>{money(0)}</strong></p><hr/><p className="cost-total"><span>Total payable</span><strong>{money(listing.priceCents)}</strong></p><small>Payment is processed securely by Razorpay.</small></aside></div>
  </section>;
}
