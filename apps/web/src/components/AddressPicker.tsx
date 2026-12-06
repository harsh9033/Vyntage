"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
type Listing = { id: string; title: string; priceCents: number; images: string[]; status: string };
type Address = { id: string; fullName: string; phone: string; line1: string; line2: string | null; city: string; state: string; pincode: string; country: string; isDefault: boolean };
const money = (p: number) => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR"}).format(p/100);
export function AddressPicker({listing, selectedAddressId}: {listing: Listing; selectedAddressId?: string}) {
  const router = useRouter(); const [addresses,setAddresses]=useState<Address[]>([]); const [selected,setSelected]=useState(""); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
  useEffect(()=>{apiFetch<{addresses:Address[]}>("/api/addresses").then(({addresses})=>{setAddresses(addresses);setSelected(selectedAddressId && addresses.some(a=>a.id===selectedAddressId)?selectedAddressId:addresses.find(a=>a.isDefault)?.id || addresses[0]?.id || "")}).catch(()=>router.replace(`/login?next=${encodeURIComponent(`/checkout/address?listingId=${listing.id}`)}`)).finally(()=>setLoading(false));},[listing.id,router,selectedAddressId]);
  const returnTo=`/checkout/address?listingId=${encodeURIComponent(listing.id)}`;
  return <section><p className="eyebrow">Checkout · Step 1 of 3</p><h1 className="page-heading">Choose a delivery address</h1>
    <article className="checkout-item">{listing.images[0]?<Image src={listing.images[0]} alt="" width={96} height={96}/>:<div className="checkout-thumb">V</div>}<div><strong>{listing.title}</strong><p>{money(listing.priceCents)}</p></div></article>
    {listing.status!=="ACTIVE"&&<p className="error-message">This listing is no longer available.</p>}
    {loading?<p className="muted">Loading saved addresses…</p>:addresses.length?<div className="address-options">{addresses.map(a=><label className={`address-option ${selected===a.id?"selected":""}`} key={a.id}><input type="radio" name="address" checked={selected===a.id} onChange={()=>setSelected(a.id)}/><span><strong>{a.fullName}</strong> · {a.phone}<br/>{a.line1}{a.line2?`, ${a.line2}`:""}<br/>{a.city}, {a.state} {a.pincode}{a.isDefault?<><br/><small>Default address</small></>:null}</span></label>)}</div>:<div className="empty-state">You have no saved addresses yet.</div>}
    <div className="checkout-nav-actions"><Link className="text-link" href={`/account/addresses/new?returnTo=${encodeURIComponent(returnTo)}`}>+ Add New Address</Link><button className="button-link" disabled={!selected||listing.status!=="ACTIVE"} onClick={()=>router.push(`/checkout/bill?listingId=${encodeURIComponent(listing.id)}&addressId=${encodeURIComponent(selected)}`)}>Continue to Bill</button></div>
    {error&&<p className="error-message">{error}</p>}
  </section>;
}
