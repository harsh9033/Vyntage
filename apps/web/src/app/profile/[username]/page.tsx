import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

type Listing = { id: string; title: string; priceCents: number; category: string; images: string[]; status: string };
type Seller = { username: string; avatarUrl: string | null; bio: string | null; createdAt: string; listings: Listing[] };
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const formatPrice = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const response = await fetch(`${API_URL}/api/listings/seller/${encodeURIComponent(username)}`, { cache: "no-store" });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Could not load this seller profile.");
  const { seller } = await response.json() as { seller: Seller };
  const activeListings = seller.listings.filter((listing) => listing.status === "ACTIVE");

  return (
    <section>
      <div className="seller-profile">
        {seller.avatarUrl ? <Image className="seller-avatar" src={seller.avatarUrl} alt="" width={88} height={88} /> : <div className="seller-avatar seller-avatar-placeholder" aria-hidden="true">{seller.username.slice(0, 1).toUpperCase()}</div>}
        <div>
          <p className="eyebrow">Seller storefront</p>
          <h1 className="page-heading">@{seller.username}</h1>
          {seller.bio && <p className="muted">{seller.bio}</p>}
          <p className="field-hint">Member since {new Date(seller.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
        </div>
      </div>
      <h2 className="section-heading">Available finds</h2>
      {activeListings.length === 0 ? <p className="muted">This seller has no active listings right now.</p> : (
        <div className="listing-grid">
          {activeListings.map((listing) => (
            <Link className="listing-card" href={`/listing/${listing.id}`} key={listing.id}>
              {listing.images[0] ? <div className="listing-image-frame"><Image className="listing-image" src={listing.images[0]} alt={listing.title} fill sizes="(max-width: 720px) 100vw, 25vw" /></div> : <div className="listing-placeholder" aria-hidden="true">V</div>}
              <div className="listing-card-body">
                <p className="eyebrow">{listing.category.replaceAll("_", " ")}</p>
                <h2>{listing.title}</h2>
                <p className="price">{formatPrice(listing.priceCents)}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
