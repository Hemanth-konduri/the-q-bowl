import { NextResponse } from "next/server";
import { db } from "@/db";
import { foodItems, categories, addons, foodItemAddons, customizationGroups } from "@/db/schema";
import { CustomizationOption, isAddonEnabledCategory, parseFoodVariants } from "@/lib/addons";
import { asc, eq } from "drizzle-orm";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const categoryId = searchParams.get("categoryId");
    const isVeg = searchParams.get("isVeg");
    const mealType = searchParams.get("mealType");

    const allCategoriesRaw = await db.select().from(categories).where(eq(categories.isActive, true));
    const allCategories = allCategoriesRaw.map((c) => ({
      ...c,
      allowAddons: isAddonEnabledCategory(c),
    }));

    const items = await db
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
      })
      .from(foodItems)
      .leftJoin(categories, eq(foodItems.categoryId, categories.id))
      .where(eq(foodItems.isAvailable, true));

    // Fetch active add-ons linked to food items
    const addonLinks = await db
      .select({
        foodItemId: foodItemAddons.foodItemId,
        id: addons.id,
        categoryId: addons.categoryId,
        name: addons.name,
        description: addons.description,
        price: addons.price,
        protein: addons.protein,
        calories: addons.calories,
        isVeg: addons.isVeg,
        isAvailable: addons.isAvailable,
      })
      .from(foodItemAddons)
      .innerJoin(addons, eq(foodItemAddons.addonId, addons.id))
      .where(eq(addons.isAvailable, true));

    const addonsByFoodId = new Map<string, typeof addonLinks>();
    for (const row of addonLinks) {
      const arr = addonsByFoodId.get(row.foodItemId) || [];
      arr.push(row);
      addonsByFoodId.set(row.foodItemId, arr);
    }

    // Fetch active customization groups
    const rawCustomGroups = await db
      .select()
      .from(customizationGroups)
      .where(eq(customizationGroups.isAvailable, true))
      .orderBy(asc(customizationGroups.stepOrder), asc(customizationGroups.createdAt));

    const customGroupsByCat = new Map<string, typeof rawCustomGroups>();
    for (const g of rawCustomGroups) {
      if (!g.categoryId) continue;
      const arr = customGroupsByCat.get(g.categoryId) || [];
      arr.push(g);
      customGroupsByCat.set(g.categoryId, arr);
    }

    let filteredItems = items.map((item) => {
      const allowAddons = isAddonEnabledCategory({
        name: item.categoryName,
        allowAddons: item.categoryAllowAddons,
      });
      const catCustomGroups = allowAddons
        ? (customGroupsByCat.get(item.categoryId) || []).map((g) => {
            let parsedOpts: CustomizationOption[] = [];
            try {
              const p = JSON.parse(g.options);
              if (Array.isArray(p)) parsedOpts = p;
            } catch {
              parsedOpts = [];
            }
            const visibleOpts = item.isVeg
              ? parsedOpts.filter((o) => o.isVeg !== false)
              : parsedOpts;
            return {
              id: g.id,
              categoryId: g.categoryId,
              name: g.name,
              stepOrder: g.stepOrder,
              selectionType: g.selectionType as "SINGLE" | "MULTIPLE",
              isRequired: g.isRequired,
              options: visibleOpts,
              isAvailable: g.isAvailable,
            };
          }).filter((g) => g.options.length > 0)
        : [];

      return {
        ...item,
        variants: parseFoodVariants(item.variants),
        allowAddons,
        addons: allowAddons
          ? (addonsByFoodId.get(item.id) || []).map((a) => ({
              id: a.id,
              categoryId: a.categoryId,
              name: a.name,
              description: a.description,
              price: a.price,
              protein: a.protein,
              calories: a.calories,
              isVeg: a.isVeg,
              isAvailable: a.isAvailable,
            }))
          : [],
        customizations: catCustomGroups,
      };
    });

    if (search) {
      const q = search.toLowerCase();
      filteredItems = filteredItems.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.description?.toLowerCase().includes(q) ||
          item.categoryName?.toLowerCase().includes(q)
      );
    }

    if (categoryId && categoryId !== "ALL") {
      filteredItems = filteredItems.filter((item) => item.categoryId === categoryId);
    }

    if (isVeg !== null && isVeg !== undefined && isVeg !== "") {
      const vegBool = isVeg === "true";
      filteredItems = filteredItems.filter((item) => item.isVeg === vegBool);
    }

    if (mealType && mealType !== "ALL") {
      filteredItems = filteredItems.filter((item) => item.mealType === mealType);
    }

    return NextResponse.json({
      categories: allCategories,
      meals: filteredItems,
    });
  } catch (error) {
    console.error("Meals GET Error:", error);
    return NextResponse.json({ error: "Failed to fetch meals" }, { status: 500 });
  }
}
