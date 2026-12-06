import { prisma } from "./prisma";
import { invalidateListingCache } from "./cache";

export async function releaseLegacyListingReservations(): Promise<number> {
  const result = await prisma.listing.updateMany({
    where: {
      status: "RESERVED",
      order: { is: null },
    },
    data: {
      status: "ACTIVE",
      reservedAt: null,
      reservedBuyerId: null,
      reservedRazorpayOrderId: null,
    },
  });

  if (result.count > 0) await invalidateListingCache();
  return result.count;
}
