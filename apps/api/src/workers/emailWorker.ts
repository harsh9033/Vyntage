import "dotenv/config";
import { Worker } from "bullmq";
import { redis } from "../lib/redis";
import { prisma } from "../lib/prisma";
import { createMailerTransport } from "../lib/mailer";
import { OrderConfirmationJobData } from "../lib/queue";

const { from, transporter } = createMailerTransport();

const formatINR = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });

const worker = new Worker<OrderConfirmationJobData>(
  "order-emails",
  async (job) => {
    const { orderId } = job.data;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        buyer: { select: { email: true, username: true } },
        listing: {
          include: {
            seller: { select: { email: true, username: true } },
          },
        },
      },
    });

    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    const price = formatINR(order.amountCents);
    const trackingUrl = `${process.env.CLIENT_URL}/orders/${order.id}`;
    const title = order.listing?.title ?? order.listingTitle ?? "Item";
    const safeBuyer = escapeHtml(order.buyer?.username ?? "Deleted account");
    const safeTitle = escapeHtml(title);
    const subjectTitle = title.replace(/[\r\n]+/g, " ").trim();
    const messages = [];

    if (order.buyer) {
      messages.push(transporter.sendMail({
        from,
        to: order.buyer.email,
        subject: `Order Confirmed: ${subjectTitle}`,
        html: `
          <h2>Thanks for your purchase, ${safeBuyer}!</h2>
          <p>Your payment of <strong>${price}</strong> for <strong>${safeTitle}</strong> is confirmed.</p>
          <p><a href="${trackingUrl}">Track your order</a></p>
        `,
      }));
    }

    if (order.listing?.seller) {
      const safeSeller = escapeHtml(order.listing.seller.username);
      messages.push(transporter.sendMail({
        from,
        to: order.listing.seller.email,
        subject: `Item Sold: ${subjectTitle}`,
        html: `
          <h2>Good news, ${safeSeller}!</h2>
          <p><strong>${safeBuyer}</strong> just bought <strong>${safeTitle}</strong> for <strong>${price}</strong>.</p>
          <p><a href="${trackingUrl}">View order details</a></p>
        `,
      }));
    }

    if (messages.length === 0) {
      console.log(`[Worker] Skipping confirmation emails for order ${order.id}; no remaining recipients`);
      return;
    }

    await Promise.all(messages);

    console.log(`[Worker] Sent confirmation emails for order ${order.id}`);
  },
  {
    connection: redis,
    concurrency: 5,
  }
);

worker.on("failed", (job, err) => {
  console.error(`[Worker] Job ${job?.id} failed (attempt ${job?.attemptsMade}):`, err.message);
});

console.log("[Worker] Email worker listening on queue: order-emails");
