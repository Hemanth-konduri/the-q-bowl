import { NextRequest, NextResponse } from "next/server";
import { db, withDbRetry } from "@/db";
import { addons, categories, foodItems, foodItemAddons } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { isAddonEnabledCategory } from "@/lib/addons";
import { desc, eq, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";

async function resolveTargetCategoryIds(explicitCategoryId?: string | null): Promise<string[]> {
  if (explicitCategoryId) return [explicitCategoryId];

  const allCats = await db.select().from(categories);
  return allCats.filter((c) => isAddonEnabledCategory(c)).map((c) => c.id);
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const categoryId = searchParams.get("categoryId");

    const rows = await withDbRetry(async () => {
      const query = db
        .select()
        .from(addons)
        .orderBy(desc(addons.createdAt));

      if (categoryId) {
        return await db
          .select()
          .from(addons)
          .where(eq(addons.categoryId, categoryId))
          .orderBy(desc(addons.createdAt));
      }
      return await query;
    }, 2);

    const links = await withDbRetry(async () => {
      return await db.select().from(foodItemAddons);
    }, 2);

    const foodIdsByAddon = new Map<string, string[]>();
    for (const link of links) {
      const arr = foodIdsByAddon.get(link.addonId) || [];
      arr.push(link.foodItemId);
      foodIdsByAddon.set(link.addonId, arr);
    }

    const enriched = rows.map((addon) => ({
      ...addon,
      foodItemIds: foodIdsByAddon.get(addon.id) || [],
    }));

    return NextResponse.json(enriched);
  } catch (error) {
    console.error("Error fetching add-ons:", error);
    return NextResponse.json({ error: "Failed to fetch add-ons." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const {
      name,
      description,
      price,
      protein,
      calories,
      isVeg,
      isAvailable,
      categoryId,
      applyToAllCategoryItems = true,
      foodItemIds,
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Add-on name is required." }, { status: 400 });
    }

    const numericPrice = price !== undefined && price !== "" ? Number(price) : 0;
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      return NextResponse.json({ error: "Valid add-on price is required." }, { status: 400 });
    }

    const targetCategoryIds = await resolveTargetCategoryIds(categoryId);
    const primaryCategoryId = categoryId || targetCategoryIds[0] || null;

    const id = `addon-${nanoid(8)}`;
    const [created] = await db
      .insert(addons)
      .values({
        id,
        categoryId: primaryCategoryId,
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        price: numericPrice,
        protein: protein ? String(protein).trim() : null,
        calories: calories !== undefined && calories !== "" && calories !== null ? Number(calories) : null,
        isVeg: typeof isVeg === "boolean" ? isVeg : true,
        isAvailable: typeof isAvailable === "boolean" ? isAvailable : true,
      })
      .returning();

    let linkedFoodIds: string[] = [];

    if (Array.isArray(foodItemIds) && foodItemIds.length > 0) {
      linkedFoodIds = foodItemIds.map((fid: string) => String(fid));
    } else if (applyToAllCategoryItems !== false && targetCategoryIds.length > 0) {
      const categoryFoodItems = await db
        .select({ id: foodItems.id })
        .from(foodItems)
        .where(inArray(foodItems.categoryId, targetCategoryIds));
      linkedFoodIds = categoryFoodItems.map((f) => f.id);
    }

    if (linkedFoodIds.length > 0) {
      await db
        .insert(foodItemAddons)
        .values(
          linkedFoodIds.map((fid) => ({
            id: `fia-${nanoid(8)}`,
            foodItemId: fid,
            addonId: id,
          }))
        )
        .onConflictDoNothing();
    }

    return NextResponse.json({
      success: true,
      addon: {
        ...created,
        foodItemIds: linkedFoodIds,
      },
    });
  } catch (error) {
    console.error("Error creating add-on:", error);
    return NextResponse.json({ error: "Failed to create add-on." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const {
      id,
      name,
      description,
      price,
      protein,
      calories,
      isVeg,
      isAvailable,
      categoryId,
      foodItemIds,
    } = body;

    if (!id) {
      return NextResponse.json({ error: "Add-on ID is required." }, { status: 400 });
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (name !== undefined && String(name).trim()) updateData.name = String(name).trim();
    if (description !== undefined) updateData.description = description ? String(description).trim() : null;
    if (price !== undefined && price !== "") {
      const num = Number(price);
      if (Number.isNaN(num) || num < 0) {
        return NextResponse.json({ error: "Price must be 0 or greater." }, { status: 400 });
      }
      updateData.price = num;
    }
    if (protein !== undefined) updateData.protein = protein ? String(protein).trim() : null;
    if (calories !== undefined) {
      updateData.calories = calories !== "" && calories !== null ? Number(calories) : null;
    }
    if (typeof isVeg === "boolean") updateData.isVeg = isVeg;
    if (typeof isAvailable === "boolean") updateData.isAvailable = isAvailable;
    if (categoryId !== undefined) updateData.categoryId = categoryId;

    await db.update(addons).set(updateData).where(eq(addons.id, id));

    if (Array.isArray(foodItemIds)) {
      await db.delete(foodItemAddons).where(eq(foodItemAddons.addonId, id));
      if (foodItemIds.length > 0) {
        await db
          .insert(foodItemAddons)
          .values(
            foodItemIds.map((fid: string) => ({
              id: `fia-${nanoid(8)}`,
              foodItemId: String(fid),
              addonId: id,
            }))
          )
          .onConflictDoNothing();
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating add-on:", error);
    return NextResponse.json({ error: "Failed to update add-on." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");
    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return NextResponse.json({ error: "Add-on ID is required." }, { status: 400 });
    }

    await db.delete(foodItemAddons).where(eq(foodItemAddons.addonId, id)).catch(() => {});
    await db.delete(addons).where(eq(addons.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting add-on:", error);
    return NextResponse.json({ error: "Failed to delete add-on." }, { status: 500 });
  }
}
