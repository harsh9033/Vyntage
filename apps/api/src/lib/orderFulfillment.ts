import { prisma } from "./prisma";
import { razorpay } from "./razorpay";

const noteText = (value: string | number | null | undefined) =>
  value == null ? null : String(value);

export type FulfilledOrder = { id: string; listingId: string | null; buyerId: string | null };

/** Idempotently finalizes a Razorpay payment. Both the browser verification route
 * and payment.captured webhook use this so either can win the race safely. */
export async function fulfillRazorpayOrder(
  razorpayOrderId: string,
  paymentId: string,
  amountPaise: number,
  method?: string | null,
  expectedBuyerId?: string,
): Promise<FulfilledOrder | null> {
  const existingOrder = await prisma.order.findUnique({ where: { razorpayOrderId } });
  if (existingOrder) {
    if (expectedBuyerId && existingOrder.buyerId !== expectedBuyerId) return null;
    return existingOrder;
  }

  const providerOrder = await razorpay.orders.fetch(razorpayOrderId);
  const listingId = noteText(providerOrder.notes?.listingId);
  const buyerId = noteText(providerOrder.notes?.buyerId);
  const addressId = noteText(providerOrder.notes?.addressId);
  if (!listingId || !buyerId || (expectedBuyerId && buyerId !== expectedBuyerId)) return null;
  if (amountPaise !== providerOrder.amount || providerOrder.currency !== "INR") return null;
  const buyer = await prisma.user.findUnique({ where: { id: buyerId }, select: { id: true } });
  if (!buyer) return null;

  const address = addressId
    ? await prisma.address.findFirst({ where: { id: addressId, userId: buyerId } })
    : null;
  const notes = providerOrder.notes;
  const snapshot = {
    fullName: noteText(notes?.shippingFullName) ?? address?.fullName ?? noteText(notes?.shippingName),
    phone: noteText(notes?.shippingPhone) ?? address?.phone,
    line1: noteText(notes?.shippingLine1) ?? address?.line1,
    line2: noteText(notes?.shippingLine2) ?? address?.line2 ?? "",
    city: noteText(notes?.shippingCity) ?? address?.city,
    state: noteText(notes?.shippingState) ?? address?.state,
    pincode: noteText(notes?.shippingPincode ?? notes?.shippingPostalCode) ?? address?.pincode,
    country: noteText(notes?.shippingCountry) ?? address?.country ?? "India",
  };
  const { fullName, phone, line1, line2, city, state, pincode, country } = snapshot;
  if (!fullName || !phone || !line1 || !city || !state || !pincode) return null;
  const shippingSnapshot = { fullName, phone, line1, line2, city, state, pincode, country };

  try {
    const order = await prisma.$transaction(async (tx) => {
      const listingLock = await tx.listing.updateMany({
        where: {
          id: listingId,
          priceCents: amountPaise,
          OR: [
            { status: "ACTIVE", reservedBuyerId: null, reservedRazorpayOrderId: null },
            { status: "RESERVED", reservedBuyerId: buyerId, reservedRazorpayOrderId: razorpayOrderId },
          ],
        },
        data: { status: "SOLD", reservedAt: null, reservedBuyerId: null, reservedRazorpayOrderId: null },
      });
      if (listingLock.count !== 1) return null;
      const listing = await tx.listing.findUnique({
        where: { id: listingId },
        select: { title: true },
      });
      if (!listing) return null;

      return tx.order.create({
        data: {
          buyerId,
          listingId,
          listingTitle: listing.title,
          amountCents: amountPaise,
          razorpayOrderId,
          razorpayPaymentId: paymentId,
          status: "PAID",
          shippingAddress: shippingSnapshot,
          shippingName: shippingSnapshot.fullName,
          shippingPhone: shippingSnapshot.phone,
          shippingLine1: shippingSnapshot.line1,
          shippingLine2: shippingSnapshot.line2,
          shippingCity: shippingSnapshot.city,
          shippingState: shippingSnapshot.state,
          shippingPostalCode: shippingSnapshot.pincode,
          shippingCountry: shippingSnapshot.country,
          statusEvents: { create: { status: "PAID", note: `Paid via Razorpay (${method ?? "payment"})` } },
        },
      });
    });

    if (order) return order;
    // A webhook and the browser route may race; if the other one committed,
    // return that order instead of treating the payment as lost.
    return await prisma.order.findUnique({ where: { razorpayOrderId } });
  } catch (error) {
    const racedOrder = await prisma.order.findUnique({ where: { razorpayOrderId } });
    if (racedOrder) return racedOrder;
    const [existingBuyer, existingListing] = await Promise.all([
      prisma.user.findUnique({ where: { id: buyerId }, select: { id: true } }),
      prisma.listing.findUnique({ where: { id: listingId }, select: { id: true } }),
    ]);
    if (!existingBuyer || !existingListing) return null;
    throw error;
  }
}
