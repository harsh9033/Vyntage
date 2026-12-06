"use client";

import Image from "next/image";
import Link from "next/link";
import { BookmarkX } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";

const formatPrice = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);

export default function SavedPage() {
  const listings = useCartStore((state) => state.savedListings);
  const unsaveListing = useCartStore((state) => state.unsaveListing);

  return (
    <section>
      <p className="eyebrow">Your shortlist</p>
      <h1 className="page-heading">Saved finds</h1>
      {listings.length === 0 ? (
        <p className="empty-state muted">Nothing saved yet. Browse the <Link className="text-link" href="/">marketplace</Link> and bookmark a find.</p>
      ) : (
        <div className="listing-grid">
          {listings.map((listing) => (
            <article className="listing-card" key={listing.id}>
              <Link href={`/listing/${listing.id}`} aria-label={`View ${listing.title}`}>
                {listing.images[0] ? (
                  <div className="listing-image-frame"><Image className="listing-image" src={listing.images[0]} alt={listing.title} fill sizes="(max-width: 720px) 100vw, 25vw" /></div>
                ) : <div className="listing-placeholder" aria-hidden="true">V</div>}
              </Link>
              <div className="listing-card-body">
                <p className="eyebrow">{listing.category.replaceAll("_", " ")}</p>
                <h2><Link href={`/listing/${listing.id}`}>{listing.title}</Link></h2>
                <p className="muted">Listed by <Link className="text-link" href={`/profile/${encodeURIComponent(listing.seller.username)}`}>{listing.seller.username}</Link></p>
                <p className="price">{formatPrice(listing.priceCents)}</p>
                <button className="subtle-button" type="button" onClick={() => unsaveListing(listing.id)}>
                  <BookmarkX size={16} aria-hidden="true" /> Remove saved item
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
