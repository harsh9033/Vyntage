ALTER TABLE "User"
ADD COLUMN "emailVerified" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Address"
RENAME COLUMN "name" TO "fullName";

ALTER TABLE "Address"
RENAME COLUMN "postalCode" TO "pincode";

DROP INDEX "Address_userId_createdAt_idx";
CREATE INDEX "Address_userId_idx" ON "Address"("userId");

ALTER TABLE "Listing"
ADD COLUMN "city" TEXT NOT NULL DEFAULT '',
ADD COLUMN "state" TEXT NOT NULL DEFAULT '';

ALTER TABLE "Listing"
ALTER COLUMN "city" DROP DEFAULT,
ALTER COLUMN "state" DROP DEFAULT;

CREATE INDEX "Listing_status_city_idx" ON "Listing"("status", "city");

ALTER TABLE "Order"
ADD COLUMN "shippingAddress" JSONB;

UPDATE "Order"
SET "shippingAddress" = jsonb_build_object(
  'fullName', "shippingName",
  'phone', "shippingPhone",
  'line1', "shippingLine1",
  'line2', "shippingLine2",
  'city', "shippingCity",
  'state', "shippingState",
  'pincode', "shippingPostalCode",
  'country', "shippingCountry"
);

ALTER TABLE "Order"
ALTER COLUMN "shippingAddress" SET NOT NULL;
