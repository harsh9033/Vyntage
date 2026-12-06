import { Router } from "express";
import { v2 as cloudinary } from "cloudinary";
import { requireAuth } from "../middleware/auth";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});

const router = Router();

router.post("/sign", requireAuth, (_req, res) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const configured = [cloudName, apiKey, apiSecret].every(
    (value) => value && !/^(your[-_]|replace[-_]|\.\.\.)/i.test(value),
  );

  if (!configured) {
    return res.status(503).json({
      error: "Image uploads are not configured. Add your Cloudinary Cloud Name, API Key, and API Secret to apps/api/.env, then restart the API.",
    });
  }

  const timestamp = Math.round(Date.now() / 1000);
  const folder = "marketplace_listings";

  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    apiSecret!
  );

  res.json({
    timestamp,
    folder,
    signature,
    cloudName,
    apiKey,
  });
});

export default router;
