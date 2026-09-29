import { Router, type IRouter } from "express";
import { eq, inArray } from "drizzle-orm";
import {
  CreateOrderBody,
  CreateOrderResponse,
  ListMyOrdersResponse,
} from "@workspace/api-zod";
import {
  db,
  orderItemsTable,
  ordersTable,
  productsTable,
} from "@workspace/db";
import { requireUserId } from "../lib/auth";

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

router.get("/orders", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const orders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.userId, userId))
    .orderBy(ordersTable.createdAt);
  const hydrated = await Promise.all(orders.map(hydrateOrder));
  res.json(ListMyOrdersResponse.parse(hydrated));
});

router.post("/orders", async (req, res): Promise<void> => {
  const userId = requireUserId(req, res);
  if (!userId) return;
  const parsed = CreateOrderBody.safeParse(req.body);
  if (parsed.success === false) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const productIds = [...new Set(parsed.data.items.map((item) => item.productId))];
  const products = await db
    .select()
    .from(productsTable)
    .where(inArray(productsTable.id, productIds));
  const byId = new Map(products.map((product) => [product.id, product]));
  const lines: Array<{ productId: number; name: string; quantity: number; unitPrice: number }> = [];
  let total = 0;
  let currency: string | undefined;
  for (const item of parsed.data.items) {
    const product = byId.get(item.productId);
    if (!product || !product.active) {
      res.status(400).json({ error: "One or more items are no longer available" });
      return;
    }
    if (item.quantity > product.stock) {
      res.status(400).json({ error: `${product.name} does not have enough stock` });
      return;
    }
    if (currency && currency !== product.currency) {
      res.status(400).json({ error: "Products in one order must use the same currency" });
      return;
    }
    currency = product.currency;
    total += product.price * item.quantity;
    lines.push({
      productId: product.id,
      name: product.name,
      quantity: item.quantity,
      unitPrice: product.price,
    });
  }
  const [order] = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(ordersTable)
      .values({
        userId,
        customerName: parsed.data.customerName,
        phone: parsed.data.phone,
        shippingAddress: parsed.data.shippingAddress,
        total: Math.round(total * 100) / 100,
        currency: currency ?? "USD",
        status: "pending_payment",
        paymentStatus: "not_configured",
      })
      .returning();
    await tx.insert(orderItemsTable).values(
      lines.map((line) => ({ ...line, orderId: created.id })),
    );
    return [created];
  });
  const result = await hydrateOrder(order);
  res.status(201).json(CreateOrderResponse.parse(result));
});

export default router;