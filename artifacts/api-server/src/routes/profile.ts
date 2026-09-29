import { Router, type IRouter } from "express";
import { clerkClient } from "@clerk/express";
import { eq } from "drizzle-orm";
import {
  GetProfileResponse,
  UpdateProfileBody,
  UpdateProfileResponse,
} from "@workspace/api-zod";
import { db, profilesTable } from "@workspace/db";
import { requireUserId } from "../lib/auth";

const router: IRouter = Router();

async function ensureProfile(userId: string) {
  const [existing] = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1);
  if (existing) return existing;
  await db.insert(profilesTable).values({ userId }).onConflictDoNothing();
  const [created] = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1);
  return created!;
}

router.get("/profile", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const profile = await ensureProfile(userId);
  const configuredAdminEmail = process.env.NOURISH_ADMIN_EMAIL?.trim().toLowerCase();

  if (configuredAdminEmail && profile.role !== "admin") {
    const clerkUser = await clerkClient.users.getUser(userId);
    const verifiedAdminEmail = clerkUser.emailAddresses.find(
      (address) =>
        address.emailAddress.trim().toLowerCase() === configuredAdminEmail &&
        address.verification?.status === "verified",
    );

    if (verifiedAdminEmail) {
      const [updatedProfile] = await db
        .update(profilesTable)
        .set({
          role: "admin",
          email: verifiedAdminEmail.emailAddress,
          updatedAt: new Date(),
        })
        .where(eq(profilesTable.userId, userId))
        .returning();
      res.json(GetProfileResponse.parse(updatedProfile ?? profile));
      return;
    }
  }

  res.json(GetProfileResponse.parse(profile));
});

router.patch("/profile", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const parsed = UpdateProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await ensureProfile(userId);
  const [profile] = await db
    .update(profilesTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(profilesTable.userId, userId))
    .returning();
  res.json(UpdateProfileResponse.parse(profile));
});

export default router;