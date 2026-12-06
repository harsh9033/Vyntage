"use client";

import { FormEvent } from "react";
import { useRouter } from "next/navigation";

export type ListingFilters = {
  q?: string;
  category?: string;
  city?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
};

const categories = ["CLOTHING", "ELECTRONICS", "SNEAKERS", "ACCESSORIES", "OTHER"];

export function FilterBar({ filters }: { filters: ListingFilters }) {
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of ["q", "category", "city", "minPrice", "maxPrice", "sort"] as const) {
      const raw = String(form.get(key) ?? "").trim();
      if (raw) {
        const value = key === "minPrice" || key === "maxPrice"
          ? String(Math.round(Number(raw) * 100))
          : raw;
        params.set(key, value);
      }
    }
    router.push(params.size ? `/?${params.toString()}` : "/");
  }

  return (
    <form className="filter-bar" onSubmit={submit}>
      <label className="filter-search">
        <span className="sr-only">Search listings</span>
        <input name="q" type="search" placeholder="Search good finds…" defaultValue={filters.q} />
      </label>
      <label className="filter-select">
        <span className="sr-only">Category</span>
        <select name="category" defaultValue={filters.category ?? ""}>
          <option value="">All categories</option>
          {categories.map((category) => <option key={category} value={category}>{category.replaceAll("_", " ")}</option>)}
        </select>
        <svg className="filter-select-chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </label>
      <label>
        <span className="sr-only">City</span>
        <input name="city" placeholder="City" defaultValue={filters.city} />
      </label>
      <label>
        <span className="sr-only">Minimum price in rupees</span>
        <input name="minPrice" type="number" min="0" step="1" placeholder="Min ₹" defaultValue={filters.minPrice} />
      </label>
      <label>
        <span className="sr-only">Maximum price in rupees</span>
        <input name="maxPrice" type="number" min="1" step="1" placeholder="Max ₹" defaultValue={filters.maxPrice} />
      </label>
      <label className="filter-select">
        <span className="sr-only">Sort listings</span>
        <select name="sort" defaultValue={filters.sort ?? "newest"}>
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
        <svg className="filter-select-chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </label>
      <button className="filter-submit" type="submit">Apply</button>
    </form>
  );
}
