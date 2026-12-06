import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";

const router = Router();

const addressSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/),
  line1: z.string().trim().min(5).max(150),
  line2: z.string().trim().max(150).optional().default(""),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().regex(/^\d{6}$/),
  country: z.string().trim().min(2).max(80).default("India"),
  isDefault: z.boolean().default(false),
});

router.get("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const addresses = await prisma.address.findMany({
      where: { userId: req.user!.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    res.json({ addresses });
  } catch (err) {
    next(err);
  }
});

router.post("/", requireAuth, validate(addressSchema), async (req: AuthRequest, res, next) => {
  try {
    const input = req.body as z.infer<typeof addressSchema>;
    const address = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({ where: { userId: req.user!.id } });
      const isDefault = input.isDefault || existingCount === 0;
      if (isDefault) {
        await tx.address.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } });
      }
      return tx.address.create({
        data: { ...input, isDefault, userId: req.user!.id },
      });
    });
    res.status(201).json({ address });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", requireAuth, validate(addressSchema.partial()), async (req: AuthRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const changes = req.body as Partial<z.infer<typeof addressSchema>>;
    const existing = await prisma.address.findFirst({ where: { id, userId: req.user!.id } });
    if (!existing) return res.status(404).json({ error: "Address not found" });

    const address = await prisma.$transaction(async (tx) => {
      if (changes.isDefault) {
        await tx.address.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } });
      }
      const data = Object.fromEntries(Object.entries(changes)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => [key, key === "line2" && value === "" ? null : value]));
      return tx.address.update({
        where: { id },
        data,
      });
    });
    res.json({ address });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.address.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Address not found" });
    if (existing.userId !== req.user!.id) return res.status(403).json({ error: "You cannot delete this address" });

    await prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id } });
      if (existing.isDefault) {
        const replacement = await tx.address.findFirst({
          where: { userId: req.user!.id },
          orderBy: { createdAt: "desc" },
        });
        if (replacement) await tx.address.update({ where: { id: replacement.id }, data: { isDefault: true } });
      }
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
