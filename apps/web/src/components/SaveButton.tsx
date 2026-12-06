"use client";

import { Bookmark } from "lucide-react";
import { SavedListing, useCartStore } from "@/store/useCartStore";

export function SaveButton({ listing }: { listing: SavedListing }) {
  const isSaved = useCartStore((state) => state.savedListings.some(({ id }) => id === listing.id));
  const saveListing = useCartStore((state) => state.saveListing);
  const unsaveListing = useCartStore((state) => state.unsaveListing);

  return (
    <button
      className={`save-button${isSaved ? " is-saved" : ""}`}
      type="button"
      aria-pressed={isSaved}
      onClick={() => isSaved ? unsaveListing(listing.id) : saveListing(listing)}
    >
      <Bookmark size={18} aria-hidden="true" />
      {isSaved ? "Saved" : "Save item"}
    </button>
  );
}
