"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { addressSchema } from "@marketplace/shared";
import { apiFetch } from "@/lib/api";

export function NewAddressForm({ returnTo }: { returnTo: string }) {
  const router = useRouter(); const [error, setError] = useState(""); const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); setError("");
    const input = { fullName: String(form.get("fullName") || ""), phone: String(form.get("phone") || ""), line1: String(form.get("line1") || ""), line2: String(form.get("line2") || ""), city: String(form.get("city") || ""), state: String(form.get("state") || ""), pincode: String(form.get("pincode") || ""), isDefault: form.get("isDefault") === "on" };
    const parsed = addressSchema.safeParse(input);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Check the address details."); return; }
    setPending(true);
    try {
      const { address } = await apiFetch<{address: {id: string}}>("/api/addresses", { method: "POST", body: JSON.stringify({ ...parsed.data, country: String(form.get("country") || "India") }) });
      if (returnTo) {
        const destination = new URL(returnTo, window.location.origin);
        if (destination.origin === window.location.origin && destination.pathname.startsWith("/checkout/")) {
          destination.searchParams.set("selectedAddressId", address.id);
          router.push(`${destination.pathname}${destination.search}`); return;
        }
      }
      router.push("/account"); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save this address."); }
    finally { setPending(false); }
  }
  return <section className="form-card address-form"><Link className="text-link" href="/account">← Account</Link><p className="eyebrow">Delivery details</p><h1 className="page-heading">Add a new address</h1>
    <form onSubmit={submit}>
      <label htmlFor="fullName">Full name</label><input id="fullName" name="fullName" required minLength={2} maxLength={80} autoComplete="name" />
      <label htmlFor="phone">Mobile number</label><input id="phone" name="phone" required pattern="[6-9][0-9]{9}" maxLength={10} autoComplete="tel" />
      <label htmlFor="line1">Address line 1</label><input id="line1" name="line1" required minLength={5} maxLength={150} autoComplete="address-line1" />
      <label htmlFor="line2">Address line 2 (optional)</label><input id="line2" name="line2" maxLength={150} autoComplete="address-line2" />
      <div className="form-row"><div><label htmlFor="city">City</label><input id="city" name="city" required autoComplete="address-level2" /></div><div><label htmlFor="state">State</label><input id="state" name="state" required autoComplete="address-level1" /></div></div>
      <div className="form-row"><div><label htmlFor="pincode">PIN code</label><input id="pincode" name="pincode" required pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" /></div><div><label htmlFor="country">Country</label><input id="country" name="country" defaultValue="India" required autoComplete="country-name" /></div></div>
      <label className="checkbox-row"><input type="checkbox" name="isDefault" /> Set as default address</label>
      {error && <p className="error-message" role="alert">{error}</p>}
      <button className="form-submit" disabled={pending}>{pending ? "Saving…" : "Save address"}</button>
    </form>
  </section>;
}
