import Razorpay from "razorpay";

export const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function refundCapturedPayment(paymentId: string, razorpayOrderId: string) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error("Razorpay API credentials are not configured for refunds");

  const idempotencyKey = `listing-unavailable-${paymentId}`.replace(/[^a-zA-Z0-9_-]/g, "_");
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
      "X-Refund-Idempotency": idempotencyKey,
    },
    body: JSON.stringify({ notes: { razorpayOrderId, reason: "listing_unavailable" } }),
  });

  if (!response.ok) {
    throw new Error(`Razorpay refund request failed with HTTP ${response.status}`);
  }

  return response.json() as Promise<{ id: string; status: string }>;
}
