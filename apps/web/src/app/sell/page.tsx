"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { createListingSchema } from "@marketplace/shared";
import { apiFetch } from "@/lib/api";

const formSchema = z.object({
  title: z.string().trim().min(3, "Use at least 3 characters.").max(120),
  description: z.string().trim().min(10, "Add a little more detail.").max(2000),
  price: z.number().positive("Price must be greater than zero."),
  category: z.enum(["CLOTHING", "ELECTRONICS", "SNEAKERS", "ACCESSORIES", "OTHER"]),
  condition: z.enum(["NEW", "LIKE_NEW", "USED"]),
  city: z.string().trim().min(2, "Enter your city.").max(60),
  state: z.string().trim().min(2, "Enter your state.").max(60),
});

type FormValues = z.infer<typeof formSchema>;
type SignedUpload = { timestamp: number; folder: string; signature: string; cloudName: string; apiKey: string };
type CloudinaryImage = { secure_url: string };
type CreatedListing = { listing: { id: string } };

export default function SellPage() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { category: "OTHER", condition: "USED" },
  });

  function selectFiles(event: FormEvent<HTMLInputElement>) {
    setError("");
    const selected = Array.from(event.currentTarget.files ?? []);
    if (selected.length > 6) {
      setError("Choose up to 6 photos.");
      setFiles([]);
      event.currentTarget.value = "";
      return;
    }
    const oversized = selected.find((file) => file.size > 10 * 1024 * 1024);
    if (oversized) {
      setError("Each photo must be smaller than 10 MB.");
      setFiles([]);
      event.currentTarget.value = "";
      return;
    }
    setFiles(selected);
  }

  async function uploadPhoto(file: File, signed: SignedUpload): Promise<string> {
    const data = new FormData();
    data.append("file", file);
    data.append("api_key", signed.apiKey);
    data.append("timestamp", String(signed.timestamp));
    data.append("folder", signed.folder);
    data.append("signature", signed.signature);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/image/upload`, {
      method: "POST",
      body: data,
    });
    const result = await response.json().catch(() => null) as (CloudinaryImage & { error?: { message?: string } }) | null;
    if (!response.ok || !result?.secure_url) {
      throw new Error(result?.error?.message || "A photo could not be uploaded.");
    }
    return result.secure_url;
  }

  const onSubmit = handleSubmit(async (values) => {
    setError("");
    if (files.length === 0) {
      setError("Choose at least one photo for your listing.");
      return;
    }

    setUploading(true);
    try {
      const signed = await apiFetch<SignedUpload>("/api/uploads/sign", { method: "POST" });
      const images = await Promise.all(files.map((file) => uploadPhoto(file, signed)));
      const listingInput = createListingSchema.parse({
        title: values.title,
        description: values.description,
        priceCents: Math.round(values.price * 100),
        category: values.category,
        condition: values.condition,
        city: values.city,
        state: values.state,
        images,
      });
      const result = await apiFetch<CreatedListing>("/api/listings", {
        method: "POST",
        body: JSON.stringify(listingInput),
      });
      router.push(`/listing/${result.listing.id}`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create listing.");
    } finally {
      setUploading(false);
    }
  });

  return (
    <section className="form-card sell-card">
      <p className="eyebrow">Give a good find a new home</p>
      <h1 className="page-heading">Create a listing</h1>
      <p className="muted">Add a few details and up to six photos. Your photos upload directly to Cloudinary.</p>
      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="title">Title</label>
        <input id="title" maxLength={120} {...register("title")} />
        {errors.title && <p className="field-error">{errors.title.message}</p>}

        <label htmlFor="description">Description</label>
        <textarea id="description" rows={5} maxLength={2000} {...register("description")} />
        {errors.description && <p className="field-error">{errors.description.message}</p>}

        <label htmlFor="price">Price (INR)</label>
        <input id="price" type="number" min="0.01" step="0.01" {...register("price", { valueAsNumber: true })} />
        {errors.price && <p className="field-error">{errors.price.message}</p>}

        <div className="form-row">
          <div>
            <label htmlFor="category">Category</label>
            <select id="category" {...register("category")}>
              <option value="CLOTHING">Clothing</option>
              <option value="ELECTRONICS">Electronics</option>
              <option value="SNEAKERS">Sneakers</option>
              <option value="ACCESSORIES">Accessories</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label htmlFor="condition">Condition</label>
            <select id="condition" {...register("condition")}>
              <option value="NEW">New</option>
              <option value="LIKE_NEW">Like new</option>
              <option value="USED">Used</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div><label htmlFor="city">City</label><input id="city" autoComplete="address-level2" {...register("city")} />{errors.city && <p className="field-error">{errors.city.message}</p>}</div>
          <div><label htmlFor="state">State</label><input id="state" autoComplete="address-level1" {...register("state")} />{errors.state && <p className="field-error">{errors.state.message}</p>}</div>
        </div>

        <label htmlFor="photos">Photos</label>
        <input id="photos" type="file" accept="image/*" multiple onInput={selectFiles} />
        <p className="field-hint">{files.length ? `${files.length} photo${files.length === 1 ? "" : "s"} selected` : "Choose 1–6 image files, up to 10 MB each."}</p>
        {error && <p className="error-message" role="alert">{error}</p>}
        {error.toLowerCase().includes("authentication") && <p><Link className="text-link" href="/login">Log in to publish your listing</Link></p>}
        {error.toLowerCase().includes("cloudinary") && <p className="field-hint">Add the Cloudinary Cloud Name, API Key, and API Secret to the API environment, then restart the API.</p>}
        {error.toLowerCase().includes("cloud_name is disabled") && <p className="field-hint">Open your Cloudinary account and complete email verification. If it is already verified, check that the Cloud Name, API Key, and API Secret all belong to the same product environment.</p>}
        <button className="form-submit" type="submit" disabled={isSubmitting || uploading}>
          {uploading ? "Uploading photos…" : isSubmitting ? "Publishing…" : "Publish listing"}
        </button>
      </form>
    </section>
  );
}
