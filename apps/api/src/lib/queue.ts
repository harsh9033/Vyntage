import { Queue } from "bullmq";
import { redis } from "./redis";

export interface OrderConfirmationJobData {
  orderId: string;
}

export const orderEmailQueue = new Queue<OrderConfirmationJobData>("order-emails", {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000, // 2s, 4s, 8s
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

export async function enqueueOrderConfirmation(orderId: string) {
  await orderEmailQueue.add(
    "send-order-confirmation",
    { orderId },
    { jobId: `order-confirm-${orderId}` } // Deduplicates if enqueued twice
  );
}