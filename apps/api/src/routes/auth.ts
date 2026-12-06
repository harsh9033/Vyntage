import { Router } from "express";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from "@marketplace/shared";
import { sendOtpEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";
import { redis } from "../lib/redis";
import { invalidateListingCache } from "../lib/cache";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { authLimiter } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";


const router = Router();
const profileSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
});
const setTokenCookie = (res: any, user: { id: string; role: string }) => {
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET!, {
    expiresIn: "7d",
  });
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
};
const clearTokenCookie = (res: any) => res.clearCookie("token", {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
});

router.post("/register", authLimiter, validate(registerSchema), async (req, res, next) => {
  try {
    const { email: submittedEmail, username, password, phone, address } = req.body as z.infer<typeof registerSchema>;
    const email = submittedEmail.trim().toLowerCase();
    const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
    if (existing) return res.status(409).json({ error: "Email or username already taken" });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.$transaction((tx) => tx.user.create({
      data: {
        email, username, passwordHash, phone, displayName: address.fullName, emailVerified: false,
        addresses: {
          create: {
            fullName: address.fullName,
            phone,
            line1: address.line1,
            line2: address.line2 ?? "",
            city: address.city,
            state: address.state,
            pincode: address.pincode,
            country: address.country,
            isDefault: true,
          },
        },
      },
      select: { id: true, email: true, username: true, role: true, emailVerified: true },
    }));
    const otp = randomInt(100000, 999999).toString();
    try {
      await redis.set(`otp:${user.email}`, otp, "EX", 600);
      await sendOtpEmail(user.email, otp, "verify");
    } catch (error) {
      await prisma.user.delete({ where: { id: user.id } });
      await redis.del(`otp:${user.email}`);
      throw error;
    }
    return res.status(201).json({ requiresVerification: true, email: user.email });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return res.status(409).json({ error: "Email or username already taken" });
    next(err);
  }
});

router.post("/verify-otp", authLimiter, validate(verifyOtpSchema), async (req, res, next) => {
  try {
    const email = String(req.body.email).trim().toLowerCase();
    const otp = String(req.body.otp);
    const storedOtp = await redis.get(`otp:${email}`);
    const valid = storedOtp && storedOtp.length === otp.length && timingSafeEqual(Buffer.from(storedOtp), Buffer.from(otp));
    if (!valid) return res.status(400).json({ error: "The verification code is invalid or expired" });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(404).json({ error: "Account not found" });
    await redis.del(`otp:${email}`);
    const verifiedUser = await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, emailVerifiedAt: new Date() },
      select: { id: true, email: true, username: true, role: true, emailVerified: true },
    });
    setTokenCookie(res, verifiedUser);
    return res.json({ user: verifiedUser });
  } catch (err) { next(err); }
});

const resendOtpSchema = z.object({ email: z.string().email().transform((value) => value.trim().toLowerCase()) });
router.post("/resend-otp", authLimiter, validate(resendOtpSchema), async (req, res, next) => {
  try {
    const email = (req.body as z.infer<typeof resendOtpSchema>).email;
    const user = await prisma.user.findUnique({ where: { email }, select: { email: true, emailVerified: true } });
    if (!user) return res.status(404).json({ error: "Account not found" });
    if (user.emailVerified) return res.status(400).json({ error: "This email is already verified" });
    const otp = randomInt(100000, 999999).toString();
    try {
      await redis.set(`otp:${user.email}`, otp, "EX", 600);
      await sendOtpEmail(user.email, otp, "verify");
    } catch (error) {
      await redis.del(`otp:${user.email}`);
      throw error;
    }
    return res.json({ sent: true });
  } catch (err) { next(err); }
});

router.post("/login", authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const { email: submittedEmail, password } = req.body as z.infer<typeof loginSchema>;
    const email = submittedEmail.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    if (!user.emailVerified) {
      return res.status(403).json({ error: "Please verify your email first", requiresVerification: true });
    }

    setTokenCookie(res, user);
    return res.json({
      user: { id: user.id, email: user.email, username: user.username, role: user.role },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (_req, res) => {
  clearTokenCookie(res);
  res.json({ ok: true });
});

router.get("/me", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        username: true,
        role: true,
        displayName: true,
        phone: true,
        avatarUrl: true,
        bio: true,
      },
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.patch("/me", requireAuth, validate(profileSchema), async (req: AuthRequest, res, next) => {
  try {
    const { displayName, phone } = req.body as z.infer<typeof profileSchema>;
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(displayName !== undefined && { displayName: displayName || null }),
        ...(phone !== undefined && { phone: phone || null }),
      },
      select: { id: true, email: true, username: true, displayName: true, phone: true },
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.delete("/me", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { email: true },
    });
    if (!user) {
      clearTokenCookie(res);
      return res.status(404).json({ error: "Account not found" });
    }

    const listingIds = await prisma.$transaction(async (tx) => {
      const lockedUser = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "User" WHERE "id" = ${req.user!.id} FOR UPDATE
      `;
      if (lockedUser.length === 0) return null;

      const ownedListings = await tx.listing.findMany({
        where: { sellerId: req.user!.id },
        select: { id: true },
      });
      const ownedListingIds = ownedListings.map(({ id }) => id);

      await Promise.all([
        redis.del(`otp:${user.email}`, `reset_otp:${user.email}`),
        invalidateListingCache(ownedListingIds),
      ]);

      await tx.order.updateMany({
        where: { buyerId: req.user!.id },
        data: {
          buyerId: null,
          shippingName: null,
          shippingPhone: null,
          shippingLine1: null,
          shippingLine2: null,
          shippingCity: null,
          shippingState: null,
          shippingPostalCode: null,
          shippingCountry: null,
          shippingAddress: {},
        },
      });

      if (ownedListingIds.length > 0) {
        await tx.order.updateMany({
          where: { listingId: { in: ownedListingIds } },
          data: { listingId: null },
        });
      }

      await tx.user.delete({ where: { id: req.user!.id } });
      return ownedListingIds;
    });

    clearTokenCookie(res);
    if (!listingIds) return res.status(404).json({ error: "Account not found" });
    return res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;

// POST /api/auth/forgot-password
router.post(
  "/forgot-password",
  authLimiter,
  validate(forgotPasswordSchema),
  async (req, res, next) => {
    try {
      const { email } = req.body;
      const user = await prisma.user.findUnique({ where: { email } });

      // Always return 200 so attackers can't probe which emails are registered
      if (!user) {
        return res.json({ message: "If an account exists, a reset code has been sent." });
      }

      const otp = randomInt(100000, 999999).toString();
      await redis.set(`reset_otp:${email}`, otp, "EX", 600); // 10 min TTL

      await sendOtpEmail(email, otp, "reset");

      res.json({ message: "If an account exists, a reset code has been sent." });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/reset-password
router.post(
  "/reset-password",
  authLimiter,
  validate(resetPasswordSchema),
  async (req, res, next) => {
    try {
      const { email, otp, newPassword } = req.body;

      const storedOtp = await redis.get(`reset_otp:${email}`);
      if (!storedOtp || storedOtp !== otp) {
        return res.status(400).json({ error: "Invalid or expired reset code" });
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);

      await prisma.user.update({
        where: { email },
        data: {
          passwordHash,
          emailVerified: true, // Proves email ownership
        },
      });

      await redis.del(`reset_otp:${email}`);

      res.json({ message: "Password reset successful. You can now log in." });
    } catch (err) {
      next(err);
    }
  }
);
