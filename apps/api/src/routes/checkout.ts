import { Router } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { razorpay } from "../lib/razorpay";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { invalidateListingCache } from "../lib/cache";
import { releaseLegacyListingReservations } from "../lib/listingReservations";
import { fulfillRazorpayOrder } from "../lib/orderFulfillment";
import { enqueueOrderConfirmation } from "../lib/queue";
import { refundCapturedPayment } from "../lib/razorpay";

const router = Router();
const checkoutSchema = z.object({
  listingId: z.string().min(1),
  addressId: z.string().min(1),
});
const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().regex(/^[a-f\d]{64}$/i),
});
const cancelCheckoutSchema = z.object({
  listingId: z.string().min(1),
  orderId: z.string().min(1),
});

// Backward compatibility for checkout windows opened before reservations were removed.
router.post(
  "/cancel",
  requireAuth,
  validate(cancelCheckoutSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const { listingId, orderId } = req.body as z.infer<typeof cancelCheckoutSchema>;
      const released = await prisma.listing.updateMany({
        where: {
          id: listingId,
          status: "RESERVED",
          reservedBuyerId: req.user!.id,
          reservedRazorpayOrderId: orderId,
        },
        data: {
          status: "ACTIVE",
          reservedAt: null,
          reservedBuyerId: null,
          reservedRazorpayOrderId: null,
        },
      });

      if (released.count > 0) await invalidateListingCache(listingId);
      res.json({ released: released.count > 0 });
    } catch (err) {
      next(err);
    }
  },
);

// Opening checkout creates a Razorpay order, but does not reserve the listing.
// The first captured payment wins atomically in the webhook handler.
router.post("/", requireAuth, validate(checkoutSchema), async (req: AuthRequest, res, next) => {
  const { listingId, addressId } = req.body as z.infer<typeof checkoutSchema>;
  const buyerId = req.user!.id;

  try {
    await releaseLegacyListingReservations();

    const listing = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) return res.status(404).json({ error: "Listing not found" });
    if (listing.status !== "ACTIVE") {
      return res.status(409).json({ error: "This listing is no longer available" });
    }
    if (listing.sellerId === buyerId) {
      return res.status(400).json({ error: "You cannot buy your own listing" });
    }
    const address = await prisma.address.findFirst({ where: { id: addressId, userId: buyerId } });
    if (!address) return res.status(404).json({ error: "Choose a saved delivery address" });

    const rzpOrder = await razorpay.orders.create({
      amount: listing.priceCents,
      currency: "INR",
      receipt: `listing_${Date.now().toString(36)}_${listing.id.slice(-8)}`,
      notes: {
        listingId: listing.id,
        buyerId,
        addressId: address.id,
        shippingFullName: address.fullName,
        shippingPhone: address.phone,
        shippingLine1: address.line1,
        shippingLine2: address.line2 ?? "",
        shippingCity: address.city,
        shippingState: address.state,
        shippingPincode: address.pincode,
        shippingCountry: address.country,
      },
    });

    res.status(201).json({
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/verify", requireAuth, validate(verifySchema), async (req: AuthRequest, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body as z.infer<typeof verifySchema>;
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) return res.status(503).json({ error: "Payment verification is not configured" });

    const expected = createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest();
    const received = Buffer.from(razorpay_signature, "hex");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return res.status(400).json({ verified: false });
    }

    const rzpOrder = await razorpay.orders.fetch(razorpay_order_id);
    if (rzpOrder.notes?.buyerId !== req.user!.id) {
      return res.status(403).json({ error: "This payment does not belong to your account" });
    }
    const existing = await prisma.order.findUnique({ where: { razorpayOrderId: razorpay_order_id } });
    if (existing) {
      if (existing.buyerId !== req.user!.id) return res.status(403).json({ error: "This payment does not belong to your account" });
      await invalidateListingCache(existing.listingId ?? undefined);
      await enqueueOrderConfirmation(existing.id);
      return res.json({ verified: true, orderId: existing.id });
    }

    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    const paymentAmount = Number(payment.amount);
    if (payment.order_id !== razorpay_order_id || !Number.isInteger(paymentAmount) || paymentAmount !== rzpOrder.amount || payment.currency !== "INR") {
      return res.status(400).json({ verified: false });
    }
    const order = await fulfillRazorpayOrder(
      razorpay_order_id,
      razorpay_payment_id,
      paymentAmount,
      payment.method,
      req.user!.id,
    );
    if (!order) {
      const listingId = String(rzpOrder.notes?.listingId ?? "");
      if (payment.status === "captured") await refundCapturedPayment(razorpay_payment_id, razorpay_order_id);
      if (listingId) await invalidateListingCache(listingId);
      return res.status(409).json({ verified: false, error: "This listing is no longer available. Any captured payment is being refunded." });
    }
    await invalidateListingCache(order.listingId ?? undefined);
    await enqueueOrderConfirmation(order.id);
    return res.json({ verified: true, orderId: order.id });
  } catch (err) {
    next(err);
  }
});

export default router;
