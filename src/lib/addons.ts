export interface AddonItem {
  id: string;
  categoryId: string | null;
  name: string;
  description?: string | null;
  price: number;
  protein?: string | null;
  calories?: number | null;
  isVeg: boolean;
  isAvailable: boolean;
  foodItemIds?: string[];
}

export interface SelectedAddon {
  id: string;
  name: string;
  price: number;
  quantity: number;
  isVeg?: boolean;
  protein?: string | null;
}

export interface CustomizationOption {
  id: string;
  name: string;
  price: number;
  isVeg: boolean;
  isDefault?: boolean;
}

export interface CustomizationGroup {
  id: string;
  categoryId: string | null;
  name: string;
  stepOrder: number;
  selectionType: "SINGLE" | "MULTIPLE";
  isRequired: boolean;
  options: CustomizationOption[];
  isAvailable: boolean;
}

export interface SelectedCustomization {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  price: number;
}

export interface FoodVariant {
  id: string;
  name: string;
  price: number;
}

/**
 * Matches the Protein Bowl / Protine Bowl category name flexibly (case-insensitive).
 */
export function isProteinBowlCategoryName(name?: string | null): boolean {
  if (!name) return false;
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (
    normalized === "protine bowl" ||
    normalized === "protein bowl" ||
    normalized === "protine bowls" ||
    normalized === "protein bowls"
  ) {
    return true;
  }
  return /\bprot(?:ei|ie|in)e?\s*bowls?\b/i.test(normalized);
}

/**
 * Determines whether a category supports add-ons (either via DB flag or category name).
 */
export function isAddonEnabledCategory(category?: {
  name?: string | null;
  allowAddons?: boolean | null;
} | null): boolean {
  if (!category) return false;
  return Boolean(category.allowAddons) || isProteinBowlCategoryName(category.name);
}

/**
 * Normalizes and builds a deterministic signature string for a list of selected add-ons
 * and optional bowl customization choices.
 */
export function buildAddonsSignature(
  addons?: Array<{ id: string; quantity?: number | null }> | null,
  customizations?: Array<{ groupId: string; optionId: string }> | null
): string {
  const addonParts = Array.isArray(addons)
    ? addons
        .map((a) => ({
          id: String(a.id || "").trim(),
          quantity: Math.max(1, Math.min(10, Math.floor(Number(a.quantity) || 1))),
        }))
        .filter((a) => a.id.length > 0)
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((a) => `${a.id}:${a.quantity}`)
    : [];

  const customParts = Array.isArray(customizations)
    ? customizations
        .map((c) => `${String(c.groupId || "").trim()}=${String(c.optionId || "").trim()}`)
        .filter((s) => !s.startsWith("=") && !s.endsWith("="))
        .sort()
    : [];

  if (addonParts.length === 0 && customParts.length === 0) return "";
  if (customParts.length === 0) return addonParts.join(",");
  return `${addonParts.join(",")}|${customParts.join(";")}`;
}

/**
 * Builds the client cart key combining foodItemId and optional variant signature.
 */
export function buildCartKey(foodItemId: string, addonsSignature?: string): string {
  return addonsSignature ? `${foodItemId}__${addonsSignature}` : foodItemId;
}

/**
 * Parses selected add-ons stored as JSON text in cart_items / order_items.
 */
export function parseSelectedAddons(raw?: string | SelectedAddon[] | null): SelectedAddon[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Parses selected customizations stored as JSON text in cart_items / order_items.
 */
export function parseSelectedCustomizations(
  raw?: string | SelectedCustomization[] | null
): SelectedCustomization[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Formats selected add-ons into a concise human-readable summary.
 */
export function formatAddonsSummary(addons?: SelectedAddon[] | string | null): string {
  const list = parseSelectedAddons(addons);
  if (list.length === 0) return "";
  return list
    .map((a) => (a.quantity > 1 ? `${a.quantity}x ${a.name}` : a.name))
    .join(", ");
}

/**
 * Parses food variants (e.g., Half Plate / Full Plate) stored as JSON text.
 */
export function parseFoodVariants(raw?: string | FoodVariant[] | null): FoodVariant[] {
  if (!raw) return [];
  const list = Array.isArray(raw)
    ? raw
    : (() => {
        try {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })();
  return list
    .filter((v) => v && String(v.name || "").trim() && Number(v.price) >= 0)
    .map((v) => ({
      id: String(v.id || v.name).trim().toLowerCase().replace(/\s+/g, "-"),
      name: String(v.name).trim(),
      price: Number(v.price),
    }));
}

/**
 * Formats selected customizations into a concise human-readable summary.
 */
export function formatCustomizationsSummary(
  customizations?: SelectedCustomization[] | string | null
): string {
  const list = parseSelectedCustomizations(customizations);
  if (list.length === 0) return "";
  const grouped = new Map<string, string[]>();
  for (const item of list) {
    const label = item.groupName.replace(/^Choose Your\s+/i, "").trim();
    const arr = grouped.get(label) || [];
    arr.push(item.optionName);
    grouped.set(label, arr);
  }
  return Array.from(grouped.entries())
    .map(([label, opts]) => `${label}: ${opts.join(" + ")}`)
    .join(" • ");
}
