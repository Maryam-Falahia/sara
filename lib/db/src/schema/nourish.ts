import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export type RecipeIngredient = {
  name: string;
  quantity: string;
  productId?: number | null;
};

export const profilesTable = pgTable("nourish_profiles", {
  userId: text("user_id").primaryKey(),
  name: text("name").notNull().default(""),
  email: text("email").notNull().default(""),
  role: text("role").notNull().default("customer"),
  healthGoals: text("health_goals").array().notNull().default([]),
  dietaryPreferences: text("dietary_preferences").array().notNull().default([]),
  preferredLanguage: text("preferred_language").notNull().default("en"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productsTable = pgTable("nourish_products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  price: numeric("price", { precision: 10, scale: 2, mode: "number" }).notNull(),
  currency: text("currency").notNull().default("USD"),
  imageUrl: text("image_url"),
  servingSize: text("serving_size").notNull().default("100 g"),
  dietaryTags: text("dietary_tags").array().notNull().default([]),
  calories: numeric("calories", { precision: 8, scale: 2, mode: "number" }).notNull(),
  protein: numeric("protein", { precision: 8, scale: 2, mode: "number" }).notNull(),
  carbs: numeric("carbs", { precision: 8, scale: 2, mode: "number" }).notNull(),
  fat: numeric("fat", { precision: 8, scale: 2, mode: "number" }).notNull(),
  stock: integer("stock").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const recipesTable = pgTable("nourish_recipes", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  videoUrl: text("video_url"),
  contentType: text("content_type").notNull().default("written"),
  dietType: text("diet_type").notNull(),
  goal: text("goal").notNull(),
  prepMinutes: integer("prep_minutes").notNull(),
  servings: integer("servings").notNull().default(1),
  calories: integer("calories").notNull(),
  protein: numeric("protein", { precision: 8, scale: 2, mode: "number" }).notNull(),
  carbs: numeric("carbs", { precision: 8, scale: 2, mode: "number" }).notNull(),
  fat: numeric("fat", { precision: 8, scale: 2, mode: "number" }).notNull(),
  ingredients: jsonb("ingredients").$type<RecipeIngredient[]>().notNull().default([]),
  steps: text("steps").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const consultationInquiriesTable = pgTable("nourish_inquiries", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  question: text("question").notNull(),
  topic: text("topic").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bookingsTable = pgTable("nourish_bookings", {
  id: serial("id").primaryKey(),
  slotId: integer("slot_id").notNull().unique(),
  userId: text("user_id").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  consultantName: text("consultant_name").notNull().default("Nourish Nutrition Team"),
  status: text("status").notNull().default("booked"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messagesTable = pgTable("nourish_messages", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id").notNull(),
  senderUserId: text("sender_user_id").notNull(),
  senderRole: text("sender_role").notNull(),
  text: text("text").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ordersTable = pgTable("nourish_orders", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  status: text("status").notNull().default("pending_payment"),
  paymentStatus: text("payment_status").notNull().default("not_configured"),
  total: numeric("total", { precision: 10, scale: 2, mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  customerName: text("customer_name").notNull(),
  phone: text("phone").notNull(),
  shippingAddress: text("shipping_address").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orderItemsTable = pgTable("nourish_order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  productId: integer("product_id").notNull(),
  name: text("name").notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 10, scale: 2, mode: "number" }).notNull(),
});