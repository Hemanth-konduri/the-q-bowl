import { NextResponse } from "next/server";
import { db } from "@/db";
import { foodItems, categories, addons, foodItemAddons, customizationGroups } from "@/db/schema";
import { CustomizationOption, isAddonEnabledCategory, parseFoodVariants } from "@/lib/addons";
import { eq, ne, and, asc } from "drizzle-orm";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const mealRows = await db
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
      .where(eq(foodItems.id, id))
      .limit(1);

    if (mealRows.length === 0) {
      return NextResponse.json({ error: "Meal not found" }, { status: 404 });
    }

    const rawMeal = mealRows[0];
    const allowAddons = isAddonEnabledCategory({
      name: rawMeal.categoryName,
      allowAddons: rawMeal.categoryAllowAddons,
    });

    const mealAddons = allowAddons
      ? await db
          .select({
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
          .where(and(eq(foodItemAddons.foodItemId, id), eq(addons.isAvailable, true)))
      : [];

    const rawCustomGroups = allowAddons
      ? await db
          .select()
          .from(customizationGroups)
          .where(
            and(
              eq(customizationGroups.categoryId, rawMeal.categoryId),
              eq(customizationGroups.isAvailable, true)
            )
          )
          .orderBy(asc(customizationGroups.stepOrder), asc(customizationGroups.createdAt))
      : [];

    const mealCustomizations = rawCustomGroups
      .map((g) => {
        let parsedOpts: CustomizationOption[] = [];
        try {
          const p = JSON.parse(g.options);
          if (Array.isArray(p)) parsedOpts = p;
        } catch {
          parsedOpts = [];
        }
        const visibleOpts = rawMeal.isVeg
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
      })
      .filter((g) => g.options.length > 0);

    const meal = {
      ...rawMeal,
      variants: parseFoodVariants(rawMeal.variants),
      allowAddons,
      addons: mealAddons,
      customizations: mealCustomizations,
    };

    // Synthetic nutrition and ingredients based on food type
    const ingredients = [
      "Organic Grain Base (Quinoa & Brown Rice)",
      "Farm-Fresh Flame Roasted Vegetables",
      "Hand-pressed Artisanal Sauce",
      "Micro-greens & Cold-pressed Olive Drizzle",
      "Himalayan Pink Salt & Roasted Seeds",
    ];

    const nutrition = {
      calories: meal.calories || 520,
      protein: meal.protein || "32g",
      carbs: "58g",
      fat: "14g",
      fiber: "8g",
    };

    // Recommended meals in same category or generally available
    const recommended = await db
      .select({
        id: foodItems.id,
        name: foodItems.name,
        description: foodItems.description,
        imageUrl: foodItems.imageUrl,
        price: foodItems.price,
        calories: foodItems.calories,
        rating: foodItems.rating,
        isVeg: foodItems.isVeg,
      })
      .from(foodItems)
      .where(and(ne(foodItems.id, id), eq(foodItems.isAvailable, true)))
      .limit(3);

    return NextResponse.json({
      meal,
      ingredients,
      nutrition,
      recommended,
    });
  } catch (error) {
    console.error("Meal Detail GET Error:", error);
    return NextResponse.json({ error: "Failed to fetch meal details" }, { status: 500 });
  }
}
