import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthRequest } from "../middleware/auth";

const router = Router();

// Resolve the provider order after payment verification while the webhook finishes
// writing the durable marketplace order and tracking event.
router.get("/payment/:razorpayOrderId", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const razorpayOrderId = String(req.params.razorpayOrderId);
    const order = await prisma.order.findFirst({
      where: { razorpayOrderId, buyerId: req.user!.id },
      select: { id: true, status: true },
    });
    if (!order) return res.status(404).json({ error: "Purchase confirmation is still processing" });
    res.json({ order });
  } catch (err) { next(err); }
});

// GET /api/orders/me — Current user's purchases
router.get("/me", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { buyerId: req.user!.id },
      orderBy: { createdAt: "desc" },
      include: {
        listing: { select: { id: true, title: true, images: true, priceCents: true } },
      },
    });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id — Single order with tracking timeline (Buyer or Seller only)
router.get("/:id", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const orderId = req.params.id;
    if (typeof orderId !== "string") {
      return res.status(404).json({ error: "Order not found" });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        listing: {
          include: { seller: { select: { id: true, username: true } } },
        },
        buyer: { select: { id: true, username: true } },
        statusEvents: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) return res.status(404).json({ error: "Order not found" });

    const isParticipant =
      order.buyerId === req.user!.id || order.listing?.sellerId === req.user!.id;
    if (!isParticipant) return res.status(403).json({ error: "Access denied" });

    res.json({ order });
  } catch (err) {
    next(err);
  }
});

export default router;
