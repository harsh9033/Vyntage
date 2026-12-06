import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyButton } from "@/components/BuyButton";
import { PhotoCarousel } from "@/components/PhotoCarousel";
import { SaveButton } from "@/components/SaveButton";
import { AddToCartButton } from "@/components/AddToCartButton";

type Listing = {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  category: string;
  condition: string;
  city: string;
  state: string;
  images: string[];
  status: string;
  seller: { id?: string; username: string; bio: string | null };
};

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const formatPrice = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);

async function getListing(id: string): Promise<Listing | null> {
  const response = await fetch(`${API_URL}/api/listings/${encodeURIComponent(id)}`, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Could not load this listing.");
  const data = await response.json() as { listing: Listing };
  return data.listing;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const listing = await getListing(id);
    if (!listing) return { title: "Listing not found | Vyntage" };
    const description = listing.description.slice(0, 160);
    return {
      title: `${listing.title} | Vyntage`,
      description,
      openGraph: {
        title: listing.title,
        description,
        type: "website",
        images: listing.images[0] ? [{ url: listing.images[0], alt: listing.title }] : [],
      },
      twitter: {
        card: listing.images[0] ? "summary_large_image" : "summary",
        title: listing.title,
        description,
        images: listing.images[0] ? [listing.images[0]] : [],
      },
    };
  } catch {
    return { title: "Marketplace listing | Vyntage" };
  }
}

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let listing: Listing | null;
  try {
    listing = await getListing(id);
  } catch {
    throw new Error("The marketplace API is unavailable.");
  }
  if (!listing) notFound();

  return (
    <article className="detail-layout">
      <PhotoCarousel images={listing.images} title={listing.title} />
      <section className="detail-panel">
        <p className="eyebrow">{listing.category.replaceAll("_", " ")} · {listing.condition.replaceAll("_", " ")}</p>
        <h1>{listing.title}</h1>
        <p className="muted">Listed by <Link className="text-link" href={`/profile/${encodeURIComponent(listing.seller.username)}`}>{listing.seller.username}</Link></p>
        <p className="location-pill">📍 {listing.city}{listing.state ? `, ${listing.state}` : ""}</p>
        <p className="detail-price">{formatPrice(listing.priceCents)}</p>
        <p>{listing.description}</p>
        {listing.seller.bio && <p className="muted">{listing.seller.bio}</p>}
        <div className="detail-actions">
          <BuyButton listingId={listing.id} status={listing.status} />
          {listing.status === "ACTIVE" && <AddToCartButton listingId={listing.id} />}
          <SaveButton listing={{
            id: listing.id,
            title: listing.title,
            priceCents: listing.priceCents,
            images: listing.images,
            category: listing.category,
            seller: { username: listing.seller.username },
          }} />
        </div>
      </section>
    </article>
  );
}
