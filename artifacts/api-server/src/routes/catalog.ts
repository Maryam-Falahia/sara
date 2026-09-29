import { Router, type IRouter } from "express";
import { and, arrayContains, eq, ilike, lte, or } from "drizzle-orm";
import {
  ListProductsQueryParams,
  ListProductsResponse,
  ListRecipesQueryParams,
  ListRecipesResponse,
  GetRecipeParams,
  GetRecipeResponse,
} from "@workspace/api-zod";
import { db, productsTable, recipesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import { getProfileRole } from "../lib/auth";

const router: IRouter = Router();

router.get("/products", async (req, res): Promise<void> => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { category, dietaryTag, search } = parsed.data;
  const userId = getAuth(req).userId;
  const includeInactive =
    userId !== null && (await getProfileRole(userId)) === "admin";
  const filters = [];
  if (!includeInactive) filters.push(eq(productsTable.active, true));
  if (category) filters.push(eq(productsTable.category, category));
  if (dietaryTag) {
    filters.push(arrayContains(productsTable.dietaryTags, [dietaryTag]));
  }
  if (search) {
    filters.push(
      or(
        ilike(productsTable.name, `%${search}%`),
        ilike(productsTable.description, `%${search}%`),
      )!,
    );
  }
  const products = await db
    .select()
    .from(productsTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(productsTable.name);
  res.json(ListProductsResponse.parse(products));
});

router.get("/recipes", async (req, res): Promise<void> => {
  const parsed = ListRecipesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { search, dietType, goal, maxPrepMinutes, contentType } = parsed.data;
  const filters = [];
  if (dietType) filters.push(eq(recipesTable.dietType, dietType));
  if (goal) filters.push(eq(recipesTable.goal, goal));
  if (maxPrepMinutes) filters.push(lte(recipesTable.prepMinutes, maxPrepMinutes));
  if (contentType) filters.push(eq(recipesTable.contentType, contentType));
  if (search) {
    filters.push(
      or(
        ilike(recipesTable.title, `%${search}%`),
        ilike(recipesTable.description, `%${search}%`),
      )!,
    );
  }
  const recipes = await db
    .select()
    .from(recipesTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(recipesTable.title);
  res.json(ListRecipesResponse.parse(recipes));
});

router.get("/recipes/:id", async (req, res): Promise<void> => {
  const params = GetRecipeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [recipe] = await db
    .select()
    .from(recipesTable)
    .where(eq(recipesTable.id, params.data.id))
    .limit(1);
  if (!recipe) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }
  res.json(GetRecipeResponse.parse(recipe));
});

export default router;