import { db } from "@/db";
import {
  addons,
  cartItems,
  categories,
  customizationGroups,
  foodItemAddons,
  foodItems,
} from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import {
  buildAddonsSignature,
  CustomizationOption,
  isAddonEnabledCategory,
  parseFoodVariants,
  SelectedAddon,
  SelectedCustomization,
} from "@/lib/addons";

export interface RawAddonInput {
  id: string;
  quantity?: number;
}

export interface RawCustomizationInput {
  groupId: string;
  optionId: string;
}

export async function validateFoodAddons(
  foodItemId: string,
  rawAddons?: Array<RawAddonInput | string> | null,
  rawCustomizations?: RawCustomizationInput[] | null,
  rawVariantId?: string | null
): Promise<{
  foodItem: typeof foodItems.$inferSelect;
  allowAddons: boolean;
  validatedAddons: SelectedAddon[];
  validatedCustomizations: SelectedCustomization[];
  addonsSignature: string;
  addonsUnitTotal: number;
  selectedAddonsJson: string | null;
  selectedCustomizationsJson: string | null;
}> {
  const rows = await db
    .select({
      foodItem: foodItems,
      categoryName: categories.name,
      categoryAllowAddons: categories.allowAddons,
    })
    .from(foodItems)
    .leftJoin(categories, eq(foodItems.categoryId, categories.id))
    .where(eq(foodItems.id, foodItemId))
    .limit(1);

  if (rows.length === 0) {
    throw new Error("Food item not found.");
  }

  const { foodItem, categoryName, categoryAllowAddons } = rows[0];
  const allowAddons = isAddonEnabledCategory({
    name: categoryName,
    allowAddons: categoryAllowAddons,
  });

  const validatedCustomizations: SelectedCustomization[] = [];

  // 0. Validate Food Portion Variant (e.g., Half Plate / Full Plate) regardless of category
  const foodVariants = parseFoodVariants(foodItem.variants);
  if (foodVariants.length > 0) {
    const requestedVariantId =
      (rawVariantId && String(rawVariantId).trim()) ||
      (Array.isArray(rawCustomizations)
        ? rawCustomizations.find((c) => c?.groupId === "__portion__")?.optionId
        : undefined) ||
      foodVariants[0].id;
    const chosenVariant =
      foodVariants.find((v) => v.id === requestedVariantId) || foodVariants[0];
    const portionDelta = chosenVariant.price - Number(foodItem.price);
    validatedCustomizations.push({
      groupId: "__portion__",
      groupName: "Portion",
      optionId: chosenVariant.id,
      optionName: chosenVariant.name,
      price: portionDelta,
    });
  }

  if (!allowAddons) {
    const addonsSignature = buildAddonsSignature([], validatedCustomizations);
    const addonsUnitTotal = validatedCustomizations.reduce((sum, c) => sum + c.price, 0);
    const selectedCustomizationsJson =
      validatedCustomizations.length > 0 ? JSON.stringify(validatedCustomizations) : null;
    return {
      foodItem,
      allowAddons,
      validatedAddons: [],
      validatedCustomizations,
      addonsSignature,
      addonsUnitTotal,
      selectedAddonsJson: null,
      selectedCustomizationsJson,
    };
  }

  // 1. Validate Add-ons
  let validatedAddons: SelectedAddon[] = [];
  if (Array.isArray(rawAddons) && rawAddons.length > 0) {
    const requestedQtyMap = new Map<string, number>();
    for (const entry of rawAddons) {
      const id = typeof entry === "string" ? entry : String(entry?.id || "").trim();
      if (!id) continue;
      const qty =
        typeof entry === "string"
          ? 1
          : Math.max(1, Math.min(10, Math.floor(Number(entry?.quantity) || 1)));
      requestedQtyMap.set(id, (requestedQtyMap.get(id) || 0) + qty);
    }

    const requestedIds = Array.from(requestedQtyMap.keys());
    if (requestedIds.length > 0) {
      const allowedRows = await db
        .select({
          id: addons.id,
          name: addons.name,
          price: addons.price,
          isVeg: addons.isVeg,
          protein: addons.protein,
        })
        .from(foodItemAddons)
        .innerJoin(addons, eq(foodItemAddons.addonId, addons.id))
        .where(
          and(
            eq(foodItemAddons.foodItemId, foodItemId),
            inArray(addons.id, requestedIds),
            eq(addons.isAvailable, true)
          )
        );

      validatedAddons = allowedRows
        .map((a) => ({
          id: a.id,
          name: a.name,
          price: Number(a.price) || 0,
          quantity: Math.max(1, Math.min(10, requestedQtyMap.get(a.id) || 1)),
          isVeg: a.isVeg,
          protein: a.protein,
        }))
        .sort((a, b) => a.id.localeCompare(b.id));
    }
  }

  // 2. Validate Customizations
  if (Array.isArray(rawCustomizations) && rawCustomizations.length > 0) {
    const groups = await db
      .select()
      .from(customizationGroups)
      .where(
        and(
          eq(customizationGroups.categoryId, foodItem.categoryId),
          eq(customizationGroups.isAvailable, true)
        )
      );

    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const seenPairs = new Set<string>();

    for (const sel of rawCustomizations) {
      const gId = String(sel?.groupId || "").trim();
      const oId = String(sel?.optionId || "").trim();
      if (!gId || !oId || gId === "__portion__" || seenPairs.has(`${gId}:${oId}`)) continue;

      const group = groupMap.get(gId);
      if (!group) continue;

      let opts: CustomizationOption[] = [];
      try {
        const parsed = JSON.parse(group.options);
        if (Array.isArray(parsed)) opts = parsed;
      } catch {
        opts = [];
      }

      const matchedOpt = opts.find((o) => o.id === oId);
      if (!matchedOpt) continue;
      if (foodItem.isVeg && matchedOpt.isVeg === false) continue;

      seenPairs.add(`${gId}:${oId}`);
      validatedCustomizations.push({
        groupId: group.id,
        groupName: group.name,
        optionId: matchedOpt.id,
        optionName: matchedOpt.name,
        price: Math.max(0, Number(matchedOpt.price) || 0),
      });
    }
  }

  const addonsSignature = buildAddonsSignature(validatedAddons, validatedCustomizations);
  const addonsUnitTotal =
    validatedAddons.reduce((sum, a) => sum + a.price * a.quantity, 0) +
    validatedCustomizations.reduce((sum, c) => sum + c.price, 0);

  const selectedAddonsJson =
    validatedAddons.length > 0 ? JSON.stringify(validatedAddons) : null;
  const selectedCustomizationsJson =
    validatedCustomizations.length > 0 ? JSON.stringify(validatedCustomizations) : null;

  return {
    foodItem,
    allowAddons,
    validatedAddons,
    validatedCustomizations,
    addonsSignature,
    addonsUnitTotal,
    selectedAddonsJson,
    selectedCustomizationsJson,
  };
}

export async function syncClientItemsToDbCart(
  cartId: string,
  clientItems: Array<{
    id?: string;
    foodItemId?: string;
    quantity: number;
    addons?: Array<RawAddonInput | string>;
    addonIds?: string[];
    customizations?: RawCustomizationInput[];
  }>
) {
  if (!Array.isArray(clientItems) || clientItems.length === 0) return;

  await db.delete(cartItems).where(eq(cartItems.cartId, cartId));

  const merged = new Map<
    string,
    {
      foodItemId: string;
      quantity: number;
      addonsSignature: string;
      selectedAddonsJson: string | null;
      selectedCustomizationsJson: string | null;
    }
  >();

  for (const item of clientItems) {
    const rawFoodId = String(item.foodItemId || item.id || "").split("__")[0].trim();
    const qty = Math.floor(Number(item.quantity) || 0);
    if (!rawFoodId || qty <= 0) continue;

    const rawAddons = item.addons || item.addonIds || [];
    const rawCustomizations = item.customizations || [];
    const rawVariantId = (item as { variantId?: string }).variantId || null;
    const { addonsSignature, selectedAddonsJson, selectedCustomizationsJson } =
      await validateFoodAddons(rawFoodId, rawAddons, rawCustomizations, rawVariantId);

    const key = `${rawFoodId}__${addonsSignature}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += qty;
    } else {
      merged.set(key, {
        foodItemId: rawFoodId,
        quantity: qty,
        addonsSignature,
        selectedAddonsJson,
        selectedCustomizationsJson,
      });
    }
  }

  for (const entry of merged.values()) {
    const sigSuffix = entry.addonsSignature
      ? `-${Buffer.from(entry.addonsSignature).toString("base64url").slice(0, 12)}`
      : "";
    await db.insert(cartItems).values({
      id: `ci-${cartId}-${entry.foodItemId}${sigSuffix}`,
      cartId,
      foodItemId: entry.foodItemId,
      quantity: entry.quantity,
      selectedAddons: entry.selectedAddonsJson,
      selectedCustomizations: entry.selectedCustomizationsJson,
      addonsSignature: entry.addonsSignature,
    });
  }
}
