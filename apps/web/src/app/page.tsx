import Image from "next/image";
import Link from "next/link";
import { FilterBar, ListingFilters } from "@/components/FilterBar";

type Listing = {
  id: string;
  title: string;
  priceCents: number;
  category: string;
  city: string;
  state: string;
  images: string[];
  seller: { username: string };
};

type SearchParams = Record<string, string | string[] | undefined>;
type ListingFeed = { items: Listing[]; pagination: { total: number; totalPages: number } };

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
const formatPrice = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
const titleCase = (value: string) =>
  value.trim().toLocaleLowerCase("en-IN").replace(/(^|[\s'-])\p{L}/gu, (letter) => letter.toLocaleUpperCase("en-IN"));
const formatLocation = (city: string, state: string) => {
  const normalizedCity = city.trim();
  const normalizedState = state.trim();
  const locationParts = normalizedState && normalizedCity.toLocaleLowerCase() !== normalizedState.toLocaleLowerCase()
    ? [normalizedCity, normalizedState]
    : [normalizedCity || normalizedState];
  return locationParts.map(titleCase).filter(Boolean).join(", ");
};
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const query = await searchParams;
  const filters: ListingFilters = {
    q: first(query.q),
    category: first(query.category),
    city: first(query.city),
    minPrice: first(query.minPrice) ? String(Number(first(query.minPrice)) / 100) : undefined,
    maxPrice: first(query.maxPrice) ? String(Number(first(query.maxPrice)) / 100) : undefined,
    sort: first(query.sort) ?? "newest",
  };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const normalized = first(value);
    if (normalized) params.set(key, normalized);
  }

  let feed: ListingFeed = { items: [], pagination: { total: 0, totalPages: 0 } };
  let apiUnavailable = false;
  try {
    const suffix = params.size ? `?${params.toString()}` : "";
    const response = await fetch(`${API_URL}/api/listings${suffix}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load listings");
    feed = await response.json() as ListingFeed;
  } catch {
    apiUnavailable = true;
  }

  return (
    <>
      <section className="marketplace-intro">
        <div>
          <p className="eyebrow">Good finds, second stories</p>
          <h1 className="page-heading">Find something worth keeping</h1>
        </div>
        <Link className="button-link" href="/sell">List an item</Link>
      </section>
      <FilterBar filters={filters} />
      {apiUnavailable ? (
        <p className="muted" role="status">The marketplace API is unavailable. Start it with <code>npm run dev:api</code>.</p>
      ) : feed.items.length === 0 ? (
        <p className="empty-state muted">No listings match these filters. Try a wider search or <Link className="text-link" href="/">clear filters</Link>.</p>
      ) : (
        <>
          <p className="results-count muted">{feed.pagination.total} {feed.pagination.total === 1 ? "find" : "finds"} to explore</p>
          <section className="listing-grid" aria-label="Marketplace listings">
            {feed.items.map((listing) => (
              <article className="listing-card" key={listing.id}>
                <Link href={`/listing/${listing.id}`} aria-label={`View ${listing.title}`}>
                  {listing.images[0] ? (
                    <div className="listing-image-frame"><Image className="listing-image" src={listing.images[0]} alt={listing.title} fill sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 25vw" /></div>
                  ) : <div className="listing-placeholder" aria-hidden="true">V</div>}
                </Link>
                <div className="listing-card-body">
                  <p className="eyebrow">{listing.category.replaceAll("_", " ")}</p>
                  <h2><Link href={`/listing/${listing.id}`}>{listing.title}</Link></h2>
                  <p className="muted">Listed by <Link className="text-link" href={`/profile/${encodeURIComponent(listing.seller.username)}`}>{listing.seller.username}</Link></p>
                  <p className="location-pill">📍 {formatLocation(listing.city, listing.state)}</p>
                  <p className="price">{formatPrice(listing.priceCents)}</p>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </>
  );
}
