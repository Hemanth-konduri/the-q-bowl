import { NextRequest, NextResponse } from "next/server";
import { db, withDbRetry } from "@/db";
import { foodItems, categories, menuItems, addons, foodItemAddons } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth-guard";
import { deleteStorageFile } from "@/lib/supabase-storage";
import { isAddonEnabledCategory, parseFoodVariants } from "@/lib/addons";
import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const list = await withDbRetry(async () => {
      return await db
        .select({
          id: foodItems.id,
          categoryId: foodItems.categoryId,
          categoryName: categories.name,
          categoryAllowAddons: categories.allowAddons,
          name: foodItems.name,
          description: foodItems.description,
          imageUrl: foodItems.imageUrl,
          price: foodItems.price,
          deliveryCharge: foodItems.deliveryCharge,
          calories: foodItems.calories,
          protein: foodItems.protein,
          rating: foodItems.rating,
          isVeg: foodItems.isVeg,
          mealType: foodItems.mealType,
          isAvailable: foodItems.isAvailable,
          variants: foodItems.variants,
          createdAt: foodItems.createdAt,
        })
        .from(foodItems)
        .leftJoin(categories, eq(foodItems.categoryId, categories.id))
        .orderBy(desc(foodItems.createdAt));
    }, 2);

    const links = await withDbRetry(async () => {
      return await db
        .select({
          foodItemId: foodItemAddons.foodItemId,
          addonId: addons.id,
          name: addons.name,
          price: addons.price,
          protein: addons.protein,
          calories: addons.calories,
          isVeg: addons.isVeg,
          isAvailable: addons.isAvailable,
        })
        .from(foodItemAddons)
        .innerJoin(addons, eq(foodItemAddons.addonId, addons.id));
    }, 2);

    const addonsByFood = new Map<string, typeof links>();
    for (const row of links) {
      const arr = addonsByFood.get(row.foodItemId) || [];
      arr.push(row);
      addonsByFood.set(row.foodItemId, arr);
    }

    const enriched = list.map((item) => {
      const allowAddons = isAddonEnabledCategory({
        name: item.categoryName,
        allowAddons: item.categoryAllowAddons,
      });
      const itemAddons = allowAddons ? addonsByFood.get(item.id) || [] : [];
      return {
        ...item,
        variants: parseFoodVariants(item.variants),
        allowAddons,
        addonIds: itemAddons.map((a) => a.addonId),
        addons: itemAddons.map((a) => ({
          id: a.addonId,
          name: a.name,
          price: a.price,
          protein: a.protein,
          calories: a.calories,
          isVeg: a.isVeg,
          isAvailable: a.isAvailable,
        })),
      };
    });

    return NextResponse.json(enriched);
  } catch (error) {
    console.error("Error fetching food items:", error);
    return NextResponse.json({ error: "Failed to fetch food items" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const {
      categoryId,
      name,
      description,
      imageUrl,
      price,
      deliveryCharge,
      calories,
      protein,
      isVeg,
      mealType,
      isAvailable,
      addonIds,
      variants,
    } = body;

    if (!categoryId || !name || price === undefined) {
      return NextResponse.json(
        { error: "Category, Name, and Price are required." },
        { status: 400 }
      );
    }

    const parsedVariants = Array.isArray(variants) ? parseFoodVariants(variants) : [];

    const id = `item-${nanoid(8)}`;
    await db.insert(foodItems).values({
      id,
      categoryId,
      name: name.trim(),
      description: description || null,
      imageUrl: imageUrl || null,
      price: Number(price),
      deliveryCharge: deliveryCharge !== undefined && deliveryCharge !== "" ? Number(deliveryCharge) : 0,
      calories: calories ? Number(calories) : 520,
      protein: protein || "30g",
      isVeg: Boolean(isVeg),
      mealType: (mealType || "LUNCH") as "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK" | "OTHER",
      isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
      variants: parsedVariants.length > 0 ? JSON.stringify(parsedVariants) : null,
    });

    // Attach add-ons if this category supports add-ons (e.g. Protine Bowl)
    const catRows = await db.select().from(categories).where(eq(categories.id, categoryId)).limit(1);
    const cat = catRows[0];
    if (isAddonEnabledCategory(cat)) {
      let targetAddonIds: string[] = [];
      if (Array.isArray(addonIds)) {
        targetAddonIds = addonIds.map((aid: string) => String(aid));
      } else {
        const catAddons = await db
          .select({ id: addons.id })
          .from(addons)
          .where(eq(addons.categoryId, categoryId));
        targetAddonIds = catAddons.map((a) => a.id);
      }

      if (targetAddonIds.length > 0) {
        await db
          .insert(foodItemAddons)
          .values(
            targetAddonIds.map((aid) => ({
              id: `fia-${nanoid(8)}`,
              foodItemId: id,
              addonId: aid,
            }))
          )
          .onConflictDoNothing();
      }
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Error creating food item:", error);
    return NextResponse.json({ error: "Failed to create food item." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();

    // Handle batch update array
    if (Array.isArray(body.items)) {
      for (const item of body.items) {
        if (item.id && typeof item.isAvailable === "boolean") {
          await db
            .update(foodItems)
            .set({ isAvailable: item.isAvailable, updatedAt: new Date() })
            .where(eq(foodItems.id, item.id));
        }
      }
      return NextResponse.json({ success: true, count: body.items.length });
    }

    const { id, isAvailable, price, deliveryCharge, categoryId, name, description, imageUrl, calories, protein, isVeg, mealType, addonIds, variants } = body;

    if (!id) return NextResponse.json({ error: "Food item ID is required." }, { status: 400 });

    const updateData: Record<string, unknown> = {};
    if (typeof isAvailable === "boolean") updateData.isAvailable = isAvailable;
    if (price !== undefined) updateData.price = Number(price);
    if (deliveryCharge !== undefined) updateData.deliveryCharge = deliveryCharge !== "" ? Number(deliveryCharge) : 0;
    if (categoryId) updateData.categoryId = categoryId;
    if (name) updateData.name = name.trim();
    if (description !== undefined) updateData.description = description;
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
    if (calories !== undefined) updateData.calories = Number(calories);
    if (protein !== undefined) updateData.protein = protein;
    if (typeof isVeg === "boolean") updateData.isVeg = isVeg;
    if (mealType) updateData.mealType = mealType;
    if (variants !== undefined) {
      const parsedVariants = Array.isArray(variants) ? parseFoodVariants(variants) : [];
      updateData.variants = parsedVariants.length > 0 ? JSON.stringify(parsedVariants) : null;
    }

    updateData.updatedAt = new Date();

    await db.update(foodItems).set(updateData).where(eq(foodItems.id, id));

    if (Array.isArray(addonIds) || categoryId) {
      const targetCatId = categoryId || (await db.select({ categoryId: foodItems.categoryId }).from(foodItems).where(eq(foodItems.id, id)).limit(1))[0]?.categoryId;
      const catRows = targetCatId
        ? await db.select().from(categories).where(eq(categories.id, targetCatId)).limit(1)
        : [];
      const catAllowsAddons = isAddonEnabledCategory(catRows[0]);

      if (!catAllowsAddons) {
        await db.delete(foodItemAddons).where(eq(foodItemAddons.foodItemId, id));
      } else if (Array.isArray(addonIds)) {
        await db.delete(foodItemAddons).where(eq(foodItemAddons.foodItemId, id));
        if (addonIds.length > 0) {
          await db
            .insert(foodItemAddons)
            .values(
              addonIds.map((aid: string) => ({
                id: `fia-${nanoid(8)}`,
                foodItemId: id,
                addonId: String(aid),
              }))
            )
            .onConflictDoNothing();
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating food item:", error);
    return NextResponse.json({ error: "Failed to update food item." }, { status: 500 });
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

    if (!id) return NextResponse.json({ error: "Food item ID is required." }, { status: 400 });

    const existing = await db.select().from(foodItems).where(eq(foodItems.id, id)).limit(1);
    if (existing.length === 0) {
      return NextResponse.json({ error: "Food item not found." }, { status: 404 });
    }

    const item = existing[0];

    // Remove from Supabase storage if image exists
    if (item.imageUrl) {
      await deleteStorageFile(item.imageUrl);
    }

    // Delete foreign key references in menuItems table if present
    await db.delete(menuItems).where(eq(menuItems.foodItemId, id)).catch(() => {});

    // Delete item permanently from food_items table
    await db.delete(foodItems).where(eq(foodItems.id, id));

    return NextResponse.json({ success: true, message: `Successfully deleted ${item.name}` });
  } catch (error: any) {
    console.error("Error deleting food item:", error);
    return NextResponse.json(
      { error: "Failed to delete food item: " + (error?.message || "") },
      { status: 500 }
    );
  }
}

