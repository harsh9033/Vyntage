import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth";
import uploadRoutes from "./routes/uploads";
import listingRoutes from "./routes/listings";
import checkoutRoutes from "./routes/checkout";
import webhookRoutes from "./routes/webhooks";
import orderRoutes from "./routes/orders";
import addressRoutes from "./routes/addresses";
import { errorHandler } from "./middleware/errorHandler";

export const app = express();
const allowedOrigins = [
  "http://localhost:3000",
  "https://vyntage.vercel.app",
  process.env.FRONTEND_URL?.trim().replace(/\/$/, ""),
].filter(Boolean) as string[];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET,POST,PUT,PATCH,DELETE,OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type,Authorization"
    );
  }
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(cookieParser());

// MUST come before express.json() so Razorpay gets the raw Buffer
app.use("/api/webhooks", express.raw({ type: "application/json" }), webhookRoutes);

app.use(express.json());

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/addresses", addressRoutes);

app.use(errorHandler);

const allowedOrigins = [
  "http://localhost:3000",
  "https://vyntage.vercel.app",
  process.env.FRONTEND_URL?.trim().replace(/\/$/, ""),
].filter(Boolean) as string[];

