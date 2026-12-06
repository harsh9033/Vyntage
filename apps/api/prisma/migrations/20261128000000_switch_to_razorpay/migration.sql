ALTER TABLE "Order" RENAME COLUMN "stripeSessionId" TO "razorpayOrderId";
ALTER TABLE "Order" RENAME COLUMN "stripePaymentIntentId" TO "razorpayPaymentId";

ALTER INDEX "Order_stripeSessionId_key" RENAME TO "Order_razorpayOrderId_key";
ALTER INDEX "Order_stripePaymentIntentId_key" RENAME TO "Order_razorpayPaymentId_key";
