"use client";
import { ShoppingBag } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
export function AddToCartButton({ listingId }: {listingId: string}) {
  const add = useCartStore(state => state.addToCart);
  const added = useCartStore(state => state.cartListingIds.includes(listingId));
  return <button className="save-button" type="button" onClick={() => add(listingId)}><ShoppingBag size={17} />{added ? "In your cart" : "Add to cart"}</button>;
}
