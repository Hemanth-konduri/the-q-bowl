import postgres from "postgres";
import fs from "fs";
import path from "path";

const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  const envConfig = fs.readFileSync(envPath, "utf8");
  for (const line of envConfig.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const [key, ...vals] = trimmed.split("=");
      const val = vals.join("=").replace(/^["']|["']$/g, "");
      process.env[key.trim()] = val.trim();
    }
  }
}

async function main() {
  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("DATABASE_URL / DIRECT_URL not found!");
    process.exit(1);
  }

  const sql = postgres(dbUrl, { ssl: { rejectUnauthorized: false } });
  console.log("Syncing add-ons schema...");

  try {
    // 1. Add allow_addons to categories
    await sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS allow_addons boolean DEFAULT false NOT NULL;`;
    console.log("✓ categories.allow_addons verified/created.");

    // Auto-enable allow_addons on any existing Protine Bowl / Protein Bowl category
    const cats = await sql`SELECT id, name, allow_addons FROM categories;`;
    for (const c of cats) {
      const normalized = String(c.name || "").trim().toLowerCase().replace(/\s+/g, " ");
      if (/\bprot(?:ei|ie|in)e?\s*bowls?\b/i.test(normalized) && !c.allow_addons) {
        await sql`UPDATE categories SET allow_addons = true, updated_at = now() WHERE id = ${c.id};`;
        console.log(`✓ Enabled allow_addons on category "${c.name}" (${c.id}).`);
      }
    }

    // 2. Create addons table
    await sql`
      CREATE TABLE IF NOT EXISTS addons (
        id text PRIMARY KEY,
        category_id text REFERENCES categories(id) ON DELETE CASCADE,
        name text NOT NULL,
        description text,
        price real DEFAULT 0 NOT NULL,
        protein text,
        calories integer,
        is_veg boolean DEFAULT true NOT NULL,
        is_available boolean DEFAULT true NOT NULL,
        created_at timestamp DEFAULT now() NOT NULL,
        updated_at timestamp DEFAULT now() NOT NULL
      );
    `;
    console.log("✓ Table 'addons' verified/created.");

    // 3. Create food_item_addons table
    await sql`
      CREATE TABLE IF NOT EXISTS food_item_addons (
        id text PRIMARY KEY,
        food_item_id text NOT NULL REFERENCES food_items(id) ON DELETE CASCADE,
        addon_id text NOT NULL REFERENCES addons(id) ON DELETE CASCADE,
        created_at timestamp DEFAULT now() NOT NULL,
        UNIQUE(food_item_id, addon_id)
      );
    `;
    console.log("✓ Table 'food_item_addons' verified/created.");

    // 4. Add selected_addons and addons_signature to cart_items and update unique constraint
    await sql`ALTER TABLE cart_items ADD COLUMN IF NOT EXISTS selected_addons text;`;
    await sql`ALTER TABLE cart_items ADD COLUMN IF NOT EXISTS addons_signature text DEFAULT '' NOT NULL;`;

    // Drop old unique constraint on (cart_id, food_item_id) if present
    await sql`ALTER TABLE cart_items DROP CONSTRAINT IF EXISTS cart_item_unique;`;
    await sql`ALTER TABLE cart_items DROP CONSTRAINT IF EXISTS cart_items_cart_id_food_item_id_unique;`;
    await sql`ALTER TABLE cart_items DROP CONSTRAINT IF EXISTS cart_items_cart_id_food_item_id_key;`;

    // Create new unique constraint if not exists
    await sql`
      DO $$ BEGIN
        ALTER TABLE cart_items ADD CONSTRAINT cart_items_cart_id_food_item_id_addons_signature_unique UNIQUE (cart_id, food_item_id, addons_signature);
      EXCEPTION
        WHEN duplicate_table THEN null;
        WHEN duplicate_object THEN null;
      END $$;
    `;
    console.log("✓ cart_items columns & unique constraint synced.");

    // 5. Add base_price, addons, and customizations to order_items
    await sql`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS base_price real;`;
    await sql`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS addons text;`;
    await sql`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS customizations text;`;
    await sql`ALTER TABLE cart_items ADD COLUMN IF NOT EXISTS selected_customizations text;`;
    console.log("✓ order_items & cart_items customization columns synced.");

    // 6. Create customization_groups table
    await sql`
      CREATE TABLE IF NOT EXISTS customization_groups (
        id text PRIMARY KEY,
        category_id text REFERENCES categories(id) ON DELETE CASCADE,
        name text NOT NULL,
        step_order integer DEFAULT 1 NOT NULL,
        selection_type text DEFAULT 'SINGLE' NOT NULL,
        is_required boolean DEFAULT false NOT NULL,
        options text NOT NULL,
        is_available boolean DEFAULT true NOT NULL,
        created_at timestamp DEFAULT now() NOT NULL,
        updated_at timestamp DEFAULT now() NOT NULL
      );
    `;
    console.log("✓ Table 'customization_groups' verified/created.");

    // 7. Add variants column to food_items (for Half Plate / Full Plate options)
    await sql`ALTER TABLE food_items ADD COLUMN IF NOT EXISTS variants text;`;
    console.log("✓ food_items.variants column verified/created.");

    console.log("All add-ons schema changes synced successfully!");
  } catch (err) {
    console.error("Schema sync error:", err);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

main();
