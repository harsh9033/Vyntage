UPDATE "Listing" AS listing
SET
  "status" = 'ACTIVE',
  "reservedAt" = NULL,
  "reservedBuyerId" = NULL,
  "reservedRazorpayOrderId" = NULL
WHERE listing."status" = 'RESERVED'
  AND NOT EXISTS (
    SELECT 1
    FROM "Order" AS orders
    WHERE orders."listingId" = listing."id"
  );
