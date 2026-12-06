import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type SavedListing = {
  id: string;
  title: string;
  priceCents: number;
  images: string[];
  category: string;
  seller: { username: string };
};

type CartState = {
  cartListingIds: string[];
  savedListings: SavedListing[];
  addToCart: (listingId: string) => void;
  removeFromCart: (listingId: string) => void;
  clearCart: () => void;
  saveListing: (listing: SavedListing) => void;
  unsaveListing: (listingId: string) => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      cartListingIds: [],
      savedListings: [],
      addToCart: (listingId) => set((state) => ({
        cartListingIds: state.cartListingIds.includes(listingId)
          ? state.cartListingIds
          : [...state.cartListingIds, listingId],
      })),
      removeFromCart: (listingId) => set((state) => ({
        cartListingIds: state.cartListingIds.filter((id) => id !== listingId),
      })),
      clearCart: () => set({ cartListingIds: [] }),
      saveListing: (listing) => set((state) => ({
        savedListings: state.savedListings.some(({ id }) => id === listing.id)
          ? state.savedListings
          : [...state.savedListings, listing],
      })),
      unsaveListing: (listingId) => set((state) => ({
        savedListings: state.savedListings.filter(({ id }) => id !== listingId),
      })),
    }),
    {
      name: "vyntage-cart",
      storage: createJSONStorage(() => ({
        getItem: (name) => typeof window === "undefined" ? null : window.localStorage.getItem(name),
        setItem: (name, value) => { if (typeof window !== "undefined") window.localStorage.setItem(name, value); },
        removeItem: (name) => { if (typeof window !== "undefined") window.localStorage.removeItem(name); },
      })),
      skipHydration: true,
    },
  ),
);
