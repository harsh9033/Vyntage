import { createHmac, timingSafeEqual } from "node:crypto";
import { Router, Request, Response } from "express";
import { refundCapturedPayment } from "../lib/razorpay";
import { invalidateListingCache } from "../lib/cache";
import { enqueueOrderConfirmation } from "../lib/queue";
import { fulfillRazorpayOrder } from "../lib/orderFulfillment";

const router = Router();

type RazorpayWebhookEvent = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string | null;
        amount?: number;
        method?: string;
      };
    };
  };
};

router.post("/razorpay", async (req: Request, res: Response) => {
  const signature = req.headers["x-razorpay-signature"];
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const body = req.body;

  if (typeof signature !== "string") {
    return res.status(400).send("Missing x-razorpay-signature header");
  }
  if (!secret) {
    console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
    return res.status(500).send("Webhook secret is not configured");
  }
  if (!Buffer.isBuffer(body)) {
    return res.status(400).send("Expected a raw webhook body");
  }
  if (!/^[a-f\d]{64}$/i.test(signature)) {
    return res.status(400).send("Invalid webhook signature");
  }

  const expectedSignature = createHmac("sha256", secret).update(body).digest();
  const receivedSignature = Buffer.from(signature, "hex");
  if (
    receivedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    return res.status(400).send("Invalid webhook signature");
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(body.toString("utf8")) as RazorpayWebhookEvent;
  } catch {
    return res.status(400).send("Invalid webhook JSON");
  }

  if (event.event !== "payment.captured") {
    // A failed payment attempt can be retried; failed attempts do not change listing availability.
    return res.json({ received: true });
  }

  const payment = event.payload?.payment?.entity;
  if (
    !payment ||
    typeof payment.id !== "string" ||
    typeof payment.order_id !== "string" ||
    typeof payment.amount !== "number"
  ) {
    return res.status(400).json({ error: "Incomplete payment event" });
  }
  const { id: paymentId, order_id: razorpayOrderId, amount: amountPaise, method } = payment;

  try {
    const order = await fulfillRazorpayOrder(razorpayOrderId, paymentId, amountPaise, method);

    if (!order) {
      // A late capture can arrive after this reservation was released and the
      // listing was reserved or sold to someone else. Refund instead of leaving
      // the buyer charged without an order. Razorpay's key makes retries safe.
      const refund = await refundCapturedPayment(paymentId, razorpayOrderId);
      console.warn(`[Webhook] Refunded payment ${paymentId}; listing was no longer available (refund ${refund.id})`);
      return res.json({ received: true, refunded: true });
    }

    await invalidateListingCache(order.listingId ?? undefined);
    await enqueueOrderConfirmation(order.id);
    console.log(`Order ${order.id} confirmed for listing ${order.listingId}`);
    return res.json({ received: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return res.status(500).json({ error: "Webhook handler failed" });
  }
});

export default router;
