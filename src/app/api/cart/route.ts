import { NextResponse } from "next/server";
import { db } from "@/db";
import { carts, cartItems, foodItems, offers } from "@/db/schema";
import { parseSelectedAddons, parseSelectedCustomizations } from "@/lib/addons";
import { validateFoodAddons } from "@/lib/services/CartAddonHelper";
import { eq, and, or } from "drizzle-orm";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { getSession } from "@/lib/session";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "q1-bowl-artisan-super-secret-key-2026"
);

async function getUserIdFromToken(): Promise<string | null> {
  try {
    const session = await getSession();
    if (session?.userId) return session.userId;

    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;
    if (!token) return null;
    const verified = await jwtVerify(token, JWT_SECRET);
    return (verified.payload.id as string) || null;
  } catch {
    return null;
  }
}

async function getOrCreateCartId(userId: string | null, sessionKey: string): Promise<string> {
  if (userId) {
    const existing = await db.select().from(carts).where(eq(carts.userId, userId)).limit(1);
    if (existing.length > 0) return existing[0].id;
    const newId = `cart-usr-${userId}`;
    await db.insert(carts).values({
      id: newId,
      userId,
      sessionKey,
    });
    return newId;
  }

  const existing = await db.select().from(carts).where(eq(carts.sessionKey, sessionKey)).limit(1);
  if (existing.length > 0) return existing[0].id;
  const newId = `cart-ses-${sessionKey}`;
  await db.insert(carts).values({
    id: newId,
    sessionKey,
  });
  return newId;
}

export async function GET(req: Request) {
  try {
    const userId = await getUserIdFromToken();
    const { searchParams } = new URL(req.url);
    const sessionKey = searchParams.get("sessionKey") || "guest-session";

    const cartId = await getOrCreateCartId(userId, sessionKey);

    const cartData = await db.select().from(carts).where(eq(carts.id, cartId)).limit(1);
    const currentCart = cartData[0];

    const rawItems = await db
      .select({
        id: cartItems.id,
        foodItemId: cartItems.foodItemId,
        quantity: cartItems.quantity,
        selectedAddons: cartItems.selectedAddons,
        selectedCustomizations: cartItems.selectedCustomizations,
        addonsSignature: cartItems.addonsSignature,
        name: foodItems.name,
        basePrice: foodItems.price,
        imageUrl: foodItems.imageUrl,
        isVeg: foodItems.isVeg,
        calories: foodItems.calories,
        protein: foodItems.protein,
        rating: foodItems.rating,
      })
      .from(cartItems)
      .innerJoin(foodItems, eq(cartItems.foodItemId, foodItems.id))
      .where(eq(cartItems.cartId, cartId));

    const items = rawItems.map((item) => {
      const parsedAddons = parseSelectedAddons(item.selectedAddons);
      const parsedCustomizations = parseSelectedCustomizations(item.selectedCustomizations);
      const addonsTotal =
        parsedAddons.reduce(
          (sum, a) => sum + (Number(a.price) || 0) * (Number(a.quantity) || 1),
          0
        ) +
        parsedCustomizations.reduce((sum, c) => sum + (Number(c.price) || 0), 0);
      return {
        ...item,
        addons: parsedAddons,
        customizations: parsedCustomizations,
        price: Number(item.basePrice) + addonsTotal,
      };
    });

    let offer = null;
    let discount = 0;
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    if (currentCart?.offerId) {
      const offerRows = await db.select().from(offers).where(eq(offers.id, currentCart.offerId)).limit(1);
      if (offerRows.length > 0) {
        offer = offerRows[0];
        if (!offer.minOrderAmount || subtotal >= offer.minOrderAmount) {
          if (offer.discountType === "PERCENTAGE") {
            discount = (subtotal * offer.discountValue) / 100;
            if (offer.maxDiscount) discount = Math.min(discount, offer.maxDiscount);
          } else {
            discount = offer.discountValue;
          }
        }
      }
    }

    const deliveryFee = 0; // Free delivery - exact food price charged
    const total = Math.max(0, subtotal + deliveryFee - discount);

    return NextResponse.json({
      cartId,
      items,
      subtotal,
      deliveryFee,
      discount,
      total,
      offer,
      notes: currentCart?.notes || "",
    });
  } catch (error) {
    console.error("Cart GET Error:", error);
    return NextResponse.json({ error: "Failed to fetch cart" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const userId = await getUserIdFromToken();
    const body = await req.json();
    const {
      foodItemId: rawFoodItemId,
      quantity = 1,
      addons: rawAddons,
      addonIds,
      customizations: rawCustomizations,
      variantId: rawVariantId,
      sessionKey = "guest-session",
    } = body;

    const foodItemId = String(rawFoodItemId || "").split("__")[0].trim();

    if (!foodItemId) {
      return NextResponse.json({ error: "Food item ID is required" }, { status: 400 });
    }

    const {
      foodItem,
      addonsSignature,
      selectedAddonsJson,
      selectedCustomizationsJson,
    } = await validateFoodAddons(
      foodItemId,
      rawAddons || addonIds || [],
      rawCustomizations || [],
      rawVariantId || null
    );

    if (quantity > 0 && !foodItem.isAvailable) {
      return NextResponse.json(
        { error: "This item is currently unavailable and cannot be ordered." },
        { status: 400 }
      );
    }

    const cartId = await getOrCreateCartId(userId, sessionKey);

    const existing = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cartId),
          eq(cartItems.foodItemId, foodItemId),
          eq(cartItems.addonsSignature, addonsSignature)
        )
      )
      .limit(1);

    if (quantity <= 0) {
      if (existing.length > 0) {
        await db.delete(cartItems).where(eq(cartItems.id, existing[0].id));
      }
    } else if (existing.length > 0) {
      await db
        .update(cartItems)
        .set({
          quantity,
          selectedAddons: selectedAddonsJson,
          selectedCustomizations: selectedCustomizationsJson,
          updatedAt: new Date(),
        })
        .where(eq(cartItems.id, existing[0].id));
    } else {
      const sigSuffix = addonsSignature
        ? `-${Buffer.from(addonsSignature).toString("base64url").slice(0, 12)}`
        : "";
      await db.insert(cartItems).values({
        id: `ci-${cartId}-${foodItemId}${sigSuffix}`,
        cartId,
        foodItemId,
        quantity,
        selectedAddons: selectedAddonsJson,
        selectedCustomizations: selectedCustomizationsJson,
        addonsSignature,
      });
    }

    return NextResponse.json({ success: true, cartId });
  } catch (error: unknown) {
    console.error("Cart POST Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update cart" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await getUserIdFromToken();
    const { searchParams } = new URL(req.url);
    const foodItemId = searchParams.get("foodItemId");
    const sessionKey = searchParams.get("sessionKey") || "guest-session";

    const cartId = await getOrCreateCartId(userId, sessionKey);

    if (foodItemId) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.cartId, cartId), eq(cartItems.foodItemId, foodItemId)));
    } else {
      await db.delete(cartItems).where(eq(cartItems.cartId, cartId));
      await db.update(carts).set({ offerId: null, notes: null }).where(eq(carts.id, cartId));
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cart DELETE Error:", error);
    return NextResponse.json({ error: "Failed to delete cart item" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const userId = await getUserIdFromToken();
    const body = await req.json();
    const { couponCode, sessionKey = "guest-session", notes } = body;

    const cartId = await getOrCreateCartId(userId, sessionKey);

    if (notes !== undefined) {
      await db.update(carts).set({ notes }).where(eq(carts.id, cartId));
    }

    if (couponCode !== undefined) {
      if (!couponCode) {
        await db.update(carts).set({ offerId: null }).where(eq(carts.id, cartId));
        return NextResponse.json({ success: true, message: "Coupon removed" });
      }

      const cleanCode = couponCode.trim().toUpperCase();
      const offerRows = await db
        .select()
        .from(offers)
        .where(
          and(
            or(eq(offers.name, cleanCode), eq(offers.code, cleanCode)),
            eq(offers.isActive, true)
          )
        )
        .limit(1);

      if (offerRows.length === 0) {
        return NextResponse.json({ error: "Invalid or expired coupon code" }, { status: 400 });
      }

      await db.update(carts).set({ offerId: offerRows[0].id }).where(eq(carts.id, cartId));
      return NextResponse.json({ success: true, offer: offerRows[0] });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cart PUT Error:", error);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}
