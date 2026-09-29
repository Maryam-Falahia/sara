import { getAuth } from "@clerk/express";
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, profilesTable } from "@workspace/db";

export function requireUserId(req: Request, res: Response): string | null {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return null;
  }
  return userId;
}

export async function getProfileRole(userId: string): Promise<string> {
  const [profile] = await db
    .select({ role: profilesTable.role })
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1);
  return profile?.role ?? "customer";
}

export async function requireRole(
  req: Request,
  res: Response,
  allowedRoles: string[],
): Promise<string | null> {
  const userId = requireUserId(req, res);
  if (!userId) return null;
  const role = await getProfileRole(userId);
  if (!allowedRoles.includes(role)) {
    res.status(403).json({ error: "This account does not have access to this area" });
    return null;
  }
  return userId;
}