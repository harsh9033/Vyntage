import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { validate } from "../middleware/validate";
import { requireAuth, AuthRequest } from "../middleware/auth";
import {
  createListingSchema,
  updateListingSchema,
  listingQuerySchema,
} from "@marketplace/shared";
import {
  getFeedVersion,
  getCached,
  setCached,
  invalidateListingCache,
} from "../lib/cache";
import { releaseLegacyListingReservations } from "../lib/listingReservations";

const router = Router();

// GET /api/listings — Filtered, sorted, paginated feed (Cached)
router.get("/", validate(listingQuerySchema, "query"), async (req, res, next) => {
  try {
    await releaseLegacyListingReservations();
    const { q, category, city, minPrice, maxPrice, sort, page, limit } = req.query as any;

    const version = await getFeedVersion();
    const cacheKey = `listings:feed:v3:${version}:${JSON.stringify({
      q,
      category,
      city,
      minPrice,
      maxPrice,
      sort,
      page,
      limit,
    })}`;

    const cached = await getCached(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }

    const where: Prisma.ListingWhereInput = {
      status: "ACTIVE",
      ...(category && { category }),
      ...(city && { city: { equals: city, mode: "insensitive" as const } }),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            priceCents: {
              ...(minPrice !== undefined && { gte: minPrice }),
              ...(maxPrice !== undefined && { lte: maxPrice }),
            },
          }
        : {}),
      ...(q && {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      }),
    };

    const orderBy: Prisma.ListingOrderByWithRelationInput =
      sort === "price_asc"
        ? { priceCents: "asc" }
        : sort === "price_desc"
        ? { priceCents: "desc" }
        : { createdAt: "desc" };

    const [items, total] = await Promise.all([
      prisma.listing.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          seller: { select: { id: true, username: true, avatarUrl: true } },
        },
      }),
      prisma.listing.count({ where }),
    ]);

    const payload = {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };

    await setCached(cacheKey, payload, 60); // 60s TTL
    res.setHeader("X-Cache", "MISS");
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// GET /api/listings/seller/:username — Seller storefront
router.get("/seller/:username", async (req, res, next) => {
  try {
    await releaseLegacyListingReservations();
    const user = await prisma.user.findUnique({
      where: { username: req.params.username },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        bio: true,
        createdAt: true,
        listings: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!user) return res.status(404).json({ error: "Seller not found" });
    res.json({ seller: user });
  } catch (err) {
    next(err);
  }
});

// GET /api/listings/:id — Single listing detail (Cached)
router.get("/:id", async (req, res, next) => {
  try {
    await releaseLegacyListingReservations();
    const cacheKey = `listing:v2:${req.params.id}`;
    const cached = await getCached(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }

    const listing = await prisma.listing.findUnique({
      where: { id: req.params.id },
      include: {
        seller: { select: { id: true, username: true, avatarUrl: true, bio: true } },
      },
    });

    if (!listing) return res.status(404).json({ error: "Listing not found" });

    const payload = { listing };
    await setCached(cacheKey, payload, 120); // 2 min TTL
    res.setHeader("X-Cache", "MISS");
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// POST /api/listings — Create listing (Invalidates feed cache)
router.post("/", requireAuth, validate(createListingSchema), async (req: AuthRequest, res, next) => {
  try {
    const listing = await prisma.listing.create({
      data: {
        ...req.body,
        sellerId: req.user!.id,
      },
    });

    await invalidateListingCache();
    res.status(201).json({ listing });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/listings/:id — Update listing (Owner only, invalidates caches)
router.patch(
  "/:id",
  requireAuth,
  validate(updateListingSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const id = String(req.params.id);

      const existing = await prisma.listing.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ error: "Listing not found" });
      if (existing.sellerId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to edit this listing" });
      }
      if (existing.status !== "ACTIVE") {
        return res.status(400).json({ error: "Cannot edit a reserved or sold listing" });
      }

      const listing = await prisma.listing.update({
        where: { id },
        data: req.body,
      });

      await invalidateListingCache(listing.id);
      res.json({ listing });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/listings/:id — Delete listing (Owner only, invalidates caches)
router.delete("/:id", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const id = String(req.params.id);

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Listing not found" });
    if (existing.sellerId !== req.user!.id) {
      return res.status(403).json({ error: "Not authorized to delete this listing" });
    }
    if (existing.status !== "ACTIVE") {
      return res.status(400).json({ error: "Cannot delete a reserved or sold listing" });
    }

    await prisma.listing.delete({ where: { id } });
    await invalidateListingCache(existing.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
