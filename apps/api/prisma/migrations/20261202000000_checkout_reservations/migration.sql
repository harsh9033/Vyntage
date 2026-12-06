ALTER TABLE "Listing"
ADD COLUMN "reservedBuyerId" TEXT,
ADD COLUMN "reservedRazorpayOrderId" TEXT;

CREATE UNIQUE INDEX "Listing_reservedRazorpayOrderId_key"
ON "Listing"("reservedRazorpayOrderId");
