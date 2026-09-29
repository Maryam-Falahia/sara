import { Router, type IRouter } from "express";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import {
  BookConsultationBody,
  BookConsultationResponse,
  CreateInquiryBody,
  CreateInquiryResponse,
  ListBookingMessagesParams,
  ListBookingMessagesResponse,
  ListConsultationSlotsQueryParams,
  ListConsultationSlotsResponse,
  ListMyBookingsResponse,
  SendBookingMessageBody,
  SendBookingMessageParams,
  SendBookingMessageResponse,
} from "@workspace/api-zod";
import {
  bookingsTable,
  consultationInquiriesTable,
  db,
  messagesTable,
} from "@workspace/db";
import { getProfileRole, requireUserId } from "../lib/auth";

const router: IRouter = Router();
const SLOT_HOURS_UTC = [9, 13, 17];
const CONSULTANT_NAME = "Nourish Nutrition Team";

function getValidSlot(slotId: number): Date | null {
  const startsAt = new Date(slotId * 60_000);
  const now = new Date();
  const max = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000);
  if (startsAt <= now || startsAt > max || startsAt.getUTCMinutes() !== 0) {
    return null;
  }
  if (!SLOT_HOURS_UTC.includes(startsAt.getUTCHours())) return null;
  return startsAt;
}

router.get("/consultations/slots", async (req, res): Promise<void> => {
  const parsed = ListConsultationSlotsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const now = new Date();
  const startDay = parsed.data.date
    ? new Date(`${parsed.data.date}T00:00:00.000Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const endDay = new Date(startDay.getTime() + 7 * 24 * 60 * 60 * 1000);
  const booked = await db
    .select({ slotId: bookingsTable.slotId })
    .from(bookingsTable)
    .where(
      and(
        gte(bookingsTable.startsAt, startDay),
        lte(bookingsTable.startsAt, endDay),
      ),
    );
  const bookedIds = new Set(booked.map((booking) => booking.slotId));
  const slots = [];
  for (let day = 0; day < 7; day += 1) {
    for (const hour of SLOT_HOURS_UTC) {
      const startsAt = new Date(startDay);
      startsAt.setUTCHours(hour, 0, 0, 0);
      const slotId = Math.floor(startsAt.getTime() / 60_000);
      if (startsAt <= now || bookedIds.has(slotId)) continue;
      slots.push({ id: slotId, startsAt, consultantName: CONSULTANT_NAME, available: true });
    }
  }
  res.json(ListConsultationSlotsResponse.parse(slots));
});

router.post("/consultations/inquiries", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const parsed = CreateInquiryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [inquiry] = await db
    .insert(consultationInquiriesTable)
    .values({ ...parsed.data, userId })
    .returning();
  res.status(201).json(CreateInquiryResponse.parse(inquiry));
});

router.get("/consultations/bookings", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const role = await getProfileRole(userId);
  const base = db.select().from(bookingsTable);
  const bookings =
    role === "consultant" || role === "admin"
      ? await base.orderBy(asc(bookingsTable.startsAt))
      : await base
          .where(eq(bookingsTable.userId, userId))
          .orderBy(asc(bookingsTable.startsAt));
  res.json(ListMyBookingsResponse.parse(bookings));
});

router.post("/consultations/bookings", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const parsed = BookConsultationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const startsAt = getValidSlot(parsed.data.slotId);
  if (!startsAt) {
    res.status(409).json({ error: "That appointment slot is no longer available" });
    return;
  }
  try {
    const [booking] = await db
      .insert(bookingsTable)
      .values({
        slotId: parsed.data.slotId,
        userId,
        startsAt,
        note: parsed.data.note ?? null,
        consultantName: CONSULTANT_NAME,
      })
      .returning();
    res.status(201).json(BookConsultationResponse.parse(booking));
  } catch (error) {
    const dbError = error as { code?: string };
    if (dbError.code === "23505") {
      res.status(409).json({ error: "That appointment slot is no longer available" });
      return;
    }
    throw error;
  }
});

async function accessibleBooking(
  id: number,
  userId: string,
): Promise<{ id: number; userId: string } | null> {
  const [booking] = await db
    .select({ id: bookingsTable.id, userId: bookingsTable.userId })
    .from(bookingsTable)
    .where(eq(bookingsTable.id, id))
    .limit(1);
  if (!booking) return null;
  const role = await getProfileRole(userId);
  return booking.userId === userId || role === "consultant" || role === "admin"
    ? booking
    : null;
}

router.get("/consultations/bookings/:id/messages", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const params = ListBookingMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const booking = await accessibleBooking(params.data.id, userId);
  if (!booking) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.bookingId, booking.id))
    .orderBy(asc(messagesTable.createdAt));
  res.json(ListBookingMessagesResponse.parse(messages));
});

router.post("/consultations/bookings/:id/messages", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const params = SendBookingMessageParams.safeParse(req.params);
  const parsed = SendBookingMessageBody.safeParse(req.body);
  if (params.success === false) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (parsed.success === false) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const booking = await accessibleBooking(params.data.id, userId);
  if (!booking) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  const role = await getProfileRole(userId);
  const [message] = await db
    .insert(messagesTable)
    .values({
      bookingId: booking.id,
      senderUserId: userId,
      senderRole: role === "customer" ? "customer" : "consultant",
      text: parsed.data.text,
    })
    .returning();
  res.status(201).json(SendBookingMessageResponse.parse(message));
});

export default router;