import { Router, type IRouter } from "express";
import { and, count, desc, eq, gte, inArray, lt } from "drizzle-orm";
import {
  CreateProductBody,
  CreateProductResponse,
  GetAdminDashboardResponse,
  ListAdminOrdersResponse,
  UpdateOrderStatusBody,
  UpdateOrderStatusParams,
  UpdateOrderStatusResponse,
  UpdateProductBody,
  UpdateProductParams,
  UpdateProductResponse,
} from "@workspace/api-zod";
import {
  bookingsTable,
  consultationInquiriesTable,
  db,
  orderItemsTable,
  ordersTable,
  productsTable,
} from "@workspace/db";
import { requireRole } from "../lib/auth";

const router: IRouter = Router();

async function hydrateOrder(order: typeof ordersTable.$inferSelect) {
  const items = await db
    .select({
      productId: orderItemsTable.productId,
      name: orderItemsTable.name,
      quantity: orderItemsTable.quantity,
      unitPrice: orderItemsTable.unitPrice,
    })
    .from(orderItemsTable)
    .where(eq(orderItemsTable.orderId, order.id));
  return { ...order, items };
}

router.get("/admin/dashboard", async (req, res): Promise<void> => {
  const userId = await requireRole(req, res, ["admin"]);
  if (!userId) return;
  const [activeProducts] = await db
    .select({ value: count() })
    .from(productsTable)
    .where(eq(productsTable.active, true));
  const [lowStockProducts] = await db
    .select({ value: count() })
    .from(productsTable)
    .where(and(eq(productsTable.active, true), lt(productsTable.stock, 5)));
  const [openOrders] = await db
    .select({ value: count() })
    .from(ordersTable)
    .where(inArray(ordersTable.status, ["pending_payment", "confirmed", "preparing"]));
  const [openInquiries] = await db
    .select({ value: count() })
    .from(consultationInquiriesTable)
    .where(eq(consultationInquiriesTable.status, "open"));
  const [upcomingBookings] = await db
    .select({ value: count() })
    .from(bookingsTable)
    .where(gte(bookingsTable.startsAt, new Date()));
  const recentRows = await db
    .select()
    .from(ordersTable)
    .orderBy(desc(ordersTable.createdAt))
    .limit(5);
  const recentOrders = await Promise.all(recentRows.map(hydrateOrder));
  res.json(
    GetAdminDashboardResponse.parse({
      activeProducts: activeProducts.value,
      lowStockProducts: lowStockProducts.value,
      openOrders: openOrders.value,
      openInquiries: openInquiries.value,
      upcomingBookings: upcomingBookings.value,
      recentOrders,
    }),
  );
});

router.post("/admin/products", async (req, res): Promise<void> => {
  const userId = await requireRole(req, res, ["admin"]);
  if (!userId) return;
  const parsed = CreateProductBody.safeParse(req.body);
  if (parsed.success === false) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [product] = await db.insert(productsTable).values(parsed.data).returning();
  res.status(201).json(CreateProductResponse.parse(product));
});

router.patch("/admin/products/:id", async (req, res): Promise<void> => {
  const userId = await requireRole(req, res, ["admin"]);
  if (!userId) return;
  const params = UpdateProductParams.safeParse(req.params);
  const parsed = UpdateProductBody.safeParse(req.body);
  if (params.success === false) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (parsed.success === false) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [product] = await db
    .update(productsTable)
    .set(parsed.data)
    .where(eq(productsTable.id, params.data.id))
    .returning();
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(UpdateProductResponse.parse(product));
});

router.get("/admin/orders", async (req, res): Promise<void> => {
  const userId = await requireRole(req, res, ["admin"]);
  if (!userId) return;
  const orders = await db
    .select()
    .from(ordersTable)
    .orderBy(desc(ordersTable.createdAt));
  const hydrated = await Promise.all(orders.map(hydrateOrder));
  res.json(ListAdminOrdersResponse.parse(hydrated));
});

router.patch("/admin/orders/:id", async (req, res): Promise<void> => {
  const userId = await requireRole(req, res, ["admin"]);
  if (!userId) return;
  const params = UpdateOrderStatusParams.safeParse(req.params);
  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (params.success === false) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (parsed.success === false) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [order] = await db
    .update(ordersTable)
    .set({ status: parsed.data.status })
    .where(eq(ordersTable.id, params.data.id))
    .returning();
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  const result = await hydrateOrder(order);
  res.json(UpdateOrderStatusResponse.parse(result));
});

export default router;