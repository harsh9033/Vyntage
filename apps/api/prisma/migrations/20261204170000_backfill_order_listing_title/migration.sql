UPDATE "Order" AS o
SET "listingTitle" = l."title"
FROM "Listing" AS l
WHERE o."listingId" = l."id"
  AND o."listingTitle" IS NULL;
