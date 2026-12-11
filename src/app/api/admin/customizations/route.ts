import { NextRequest, NextResponse } from "next/server";
import { db, withDbRetry } from "@/db";
import { categories, customizationGroups } from "@/db/schema";
import { CustomizationOption, isAddonEnabledCategory } from "@/lib/addons";
import { requireAdminApi } from "@/lib/auth-guard";
import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

function normalizeOptions(raw: unknown): CustomizationOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (o): o is Record<string, unknown> =>
        Boolean(o) && typeof o === "object" && Boolean(String((o as Record<string, unknown>).name || "").trim())
    )
    .map((o) => ({
      id: typeof o.id === "string" && o.id ? o.id : `opt-${nanoid(6)}`,
      name: String(o.name).trim(),
      price: Math.max(0, Number(o.price) || 0),
      isVeg: typeof o.isVeg === "boolean" ? o.isVeg : true,
      isDefault: Boolean(o.isDefault),
    }));
}
function parseOptions(raw: string): CustomizationOption[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const rows = await withDbRetry(async () => {
      return await db
        .select()
        .from(customizationGroups)
        .orderBy(asc(customizationGroups.stepOrder), asc(customizationGroups.createdAt));
    }, 2);

    return NextResponse.json(
      rows.map((r) => ({
        ...r,
        options: parseOptions(r.options),
      }))
    );
  } catch (error) {
    console.error("Error fetching customization groups:", error);
    return NextResponse.json({ error: "Failed to fetch customization groups." }, { status: 500 });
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
      stepOrder = 1,
      selectionType = "SINGLE",
      isRequired = false,
      options = [],
      isAvailable = true,
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Customization step name is required." }, { status: 400 });
    }

    let targetCategoryId = categoryId || null;
    if (!targetCategoryId) {
      const cats = await db.select().from(categories);
      const proteinCat = cats.find((c) => isAddonEnabledCategory(c));
      targetCategoryId = proteinCat?.id || null;
    }

    const normalizedOptions = normalizeOptions(options);

    const id = `cg-${nanoid(8)}`;
    const [created] = await db
      .insert(customizationGroups)
      .values({
        id,
        categoryId: targetCategoryId,
        name: String(name).trim(),
        stepOrder: Number(stepOrder) || 1,
        selectionType: selectionType === "MULTIPLE" ? "MULTIPLE" : "SINGLE",
        isRequired: Boolean(isRequired),
        options: JSON.stringify(normalizedOptions),
        isAvailable: Boolean(isAvailable),
      })
      .returning();

    return NextResponse.json({
      success: true,
      group: { ...created, options: normalizedOptions },
    });
  } catch (error) {
    console.error("Error creating customization group:", error);
    return NextResponse.json({ error: "Failed to create customization group." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const { id, name, stepOrder, selectionType, isRequired, options, isAvailable } = body;

    if (!id) {
      return NextResponse.json({ error: "Customization group ID is required." }, { status: 400 });
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (name !== undefined && String(name).trim()) updateData.name = String(name).trim();
    if (stepOrder !== undefined) updateData.stepOrder = Number(stepOrder) || 1;
    if (selectionType !== undefined) {
      updateData.selectionType = selectionType === "MULTIPLE" ? "MULTIPLE" : "SINGLE";
    }
    if (typeof isRequired === "boolean") updateData.isRequired = isRequired;
    if (typeof isAvailable === "boolean") updateData.isAvailable = isAvailable;
    if (Array.isArray(options)) {
      updateData.options = JSON.stringify(normalizeOptions(options));
    }

    await db.update(customizationGroups).set(updateData).where(eq(customizationGroups.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating customization group:", error);
    return NextResponse.json({ error: "Failed to update customization group." }, { status: 500 });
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
      return NextResponse.json({ error: "Customization group ID is required." }, { status: 400 });
    }

    await db.delete(customizationGroups).where(eq(customizationGroups.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting customization group:", error);
    return NextResponse.json({ error: "Failed to delete customization group." }, { status: 500 });
  }
}
