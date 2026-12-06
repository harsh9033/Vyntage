"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useCartStore } from "@/store/useCartStore";
type Listing = {id:string;title:string;priceCents:number;images:string[];status:string};
const money = (p:number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(p/100);
export default function CartPage() {
  const ids = useCartStore(s=>s.cartListingIds); const remove = useCartStore(s=>s.removeFromCart); const [items,setItems]=useState<Listing[]>([]);
  useEffect(()=>{let alive=true; Promise.all(ids.map(id=>apiFetch<{listing:Listing}>(`/api/listings/${encodeURIComponent(id)}`).then(x=>x.listing).catch(()=>null))).then(rows=>{if(alive)setItems(rows.filter((x):x is Listing=>!!x));}); return ()=>{alive=false};},[ids]);
  const total=items.filter(x=>x.status==="ACTIVE").reduce((sum,x)=>sum+x.priceCents,0);
  return <section><p className="eyebrow">Your cart</p><h1 className="page-heading">Cart</h1>{items.length ? <div className="cart-layout"><div className="order-list">{items.map(item=><article className="checkout-item cart-item" key={item.id}>{item.images[0]?<Image src={item.images[0]} alt="" width={100} height={100}/>:<div className="checkout-thumb">V</div>}<div><Link href={`/listing/${item.id}`}><strong>{item.title}</strong></Link><p>{item.status==="ACTIVE"?money(item.priceCents):"Unavailable"}</p>{item.status==="ACTIVE"&&<Link className="text-link" href={`/checkout?listingId=${encodeURIComponent(item.id)}`}>Checkout this item</Link>}<br/><button className="text-link remove-cart" onClick={()=>remove(item.id)}>Remove</button></div></article>)}</div><aside className="cost-card"><h2>Cart total</h2><p><span>Available items</span><strong>{money(total)}</strong></p><small>Each item is purchased in its own checkout.</small></aside></div>:<div className="empty-state">Your cart is empty. <Link className="text-link" href="/">Browse listings</Link></div>}</section>;
}
