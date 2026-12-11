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
  console.log("Seeding Protine Bowl dishes, add-ons, and customization options...");

  try {
    // 1. Find Protine Bowl category
    const cats = await sql`
      SELECT id, name FROM categories
      WHERE lower(name) LIKE '%prot%' AND lower(name) LIKE '%bowl%'
      LIMIT 1;
    `;

    let categoryId: string;
    if (cats.length > 0) {
      categoryId = cats[0].id;
      await sql`UPDATE categories SET allow_addons = true, updated_at = now() WHERE id = ${categoryId};`;
      console.log(`✓ Using category "${cats[0].name}" (${categoryId}).`);
    } else {
      categoryId = "cat-hckM7eLi";
      await sql`
        INSERT INTO categories (id, name, allow_addons, is_active)
        VALUES (${categoryId}, 'Protine Bowl', true, true)
        ON CONFLICT (id) DO UPDATE SET allow_addons = true;
      `;
      console.log(`✓ Created category "Protine Bowl" (${categoryId}).`);
    }

    // 2. Seed the 2 initial Protein Bowl dishes
    const bowls = [
      {
        id: "item-classic-protein-bowl",
        name: "Classical Protein Bowl",
        description:
          "Build Your Own Bowl • Chicken 150g, Veggies 150g, Rice 150g. Customize your rice, style, seasoning & sauce, plus optional add-ons.",
        imageUrl: "/protein_bowl.png",
        price: 150,
        calories: 560,
        protein: "42g",
        isVeg: false,
      },
      {
        id: "item-veg-protein-bowl",
        name: "Veg Protein Bowl",
        description:
          "Build Your Own Bowl • Paneer 100g, Rice 100g, Veggies 150g, Rajma / Chole 50g. Customize your rice, style, seasoning & sauce, plus optional add-ons.",
        imageUrl: "/paneer_bowl_new.png",
        price: 150,
        calories: 510,
        protein: "28g",
        isVeg: true,
      },
    ];

    for (const bowl of bowls) {
      const existing = await sql`
        SELECT id FROM food_items
        WHERE category_id = ${categoryId} AND lower(name) = ${bowl.name.toLowerCase()}
        LIMIT 1;
      `;
      if (existing.length === 0) {
        await sql`
          INSERT INTO food_items (
            id, category_id, name, description, image_url, price, delivery_charge,
            calories, protein, rating, is_veg, meal_type, is_available
          )
          VALUES (
            ${bowl.id}, ${categoryId}, ${bowl.name}, ${bowl.description}, ${bowl.imageUrl},
            ${bowl.price}, 0, ${bowl.calories}, ${bowl.protein}, 4.9, ${bowl.isVeg}, 'LUNCH', true
          )
          ON CONFLICT (id) DO NOTHING;
        `;
        console.log(`✓ Created dish: ${bowl.name} (₹${bowl.price})`);
      } else {
        bowl.id = existing[0].id;
        console.log(`• Dish already exists: ${bowl.name} (${bowl.id})`);
      }
    }

    // 3. Seed Add-ons from poster
    const posterAddons = [
      { id: "addon-brown-rice-100g", name: "Brown Rice (100g)", price: 30, protein: "3g", calories: 112, isVeg: true, description: "100g wholesome steamed brown rice" },
      { id: "addon-mixed-veg-100g", name: "Mixed Vegetables (100g)", price: 25, protein: "3g", calories: 65, isVeg: true, description: "100g fresh seasonal mixed veggies" },
      { id: "addon-paneer-50g", name: "Paneer (50g)", price: 50, protein: "9g", calories: 132, isVeg: true, description: "50g grilled cottage cheese cubes" },
      { id: "addon-paneer-100g", name: "Paneer (100g)", price: 90, protein: "18g", calories: 265, isVeg: true, description: "100g grilled cottage cheese cubes" },
      { id: "addon-chicken-100g", name: "Chicken (100g)", price: 50, protein: "24g", calories: 165, isVeg: false, description: "100g tender spiced chicken" },
      { id: "addon-rajma-100g", name: "Rajma (100g)", price: 40, protein: "9g", calories: 127, isVeg: true, description: "100g protein-rich red kidney beans" },
      { id: "addon-channa-100g", name: "Channa / Chole (100g)", price: 40, protein: "9g", calories: 164, isVeg: true, description: "100g boiled spiced chickpeas" },
      { id: "addon-broccoli-50g", name: "Broccoli (50g)", price: 50, protein: "1.5g", calories: 17, isVeg: true, description: "50g steamed fresh broccoli florets" },
      { id: "addon-broccoli-100g", name: "Broccoli (100g)", price: 80, protein: "3g", calories: 34, isVeg: true, description: "100g steamed fresh broccoli florets" },
      { id: "addon-breast-chicken-100g", name: "Breast Chicken (100g)", price: 70, protein: "31g", calories: 165, isVeg: false, description: "100g lean grilled chicken breast" },
    ];

    const existingAddons = await sql`SELECT id, name FROM addons WHERE category_id = ${categoryId};`;

    const allCategoryBowlIds = (
      await sql`SELECT id, is_veg FROM food_items WHERE category_id = ${categoryId};`
    );

    for (const a of posterAddons) {
      // Match either exact name or "Brown Rice" for Brown Rice (100g)
      const match = existingAddons.find(
        (ea) =>
          String(ea.name).toLowerCase() === a.name.toLowerCase() ||
          (a.name.startsWith("Brown Rice") && String(ea.name).toLowerCase() === "brown rice")
      );

      let addonId = a.id;
      if (match) {
        addonId = match.id;
        await sql`
          UPDATE addons
          SET name = ${a.name}, price = ${a.price}, protein = ${a.protein},
              calories = ${a.calories}, is_veg = ${a.isVeg}, description = ${a.description},
              updated_at = now()
          WHERE id = ${addonId};
        `;
        console.log(`✓ Updated existing add-on: ${a.name} (₹${a.price})`);
      } else {
        await sql`
          INSERT INTO addons (id, category_id, name, description, price, protein, calories, is_veg, is_available)
          VALUES (${addonId}, ${categoryId}, ${a.name}, ${a.description}, ${a.price}, ${a.protein}, ${a.calories}, ${a.isVeg}, true)
          ON CONFLICT (id) DO NOTHING;
        `;
        console.log(`✓ Created add-on: ${a.name} (₹${a.price})`);
      }

      // Link Veg add-ons to all bowls; Non-Veg add-ons to non-veg bowls
      for (const dish of allCategoryBowlIds) {
        if (!a.isVeg && dish.is_veg) continue;
        await sql`
          INSERT INTO food_item_addons (id, food_item_id, addon_id)
          VALUES (${`fia-${dish.id}-${addonId}`}, ${dish.id}, ${addonId})
          ON CONFLICT DO NOTHING;
        `;
      }
    }

    // 4. Seed Customization Groups from poster
    const groups = [
      {
        id: "cg-rice",
        name: "Choose Your Rice",
        stepOrder: 1,
        selectionType: "SINGLE",
        isRequired: true,
        options: [
          { id: "opt-rice-brown", name: "Brown Rice", price: 0, isVeg: true, isDefault: true },
          { id: "opt-rice-white", name: "White Rice", price: 0, isVeg: true, isDefault: false },
          { id: "opt-rice-basmati", name: "Basmati Rice", price: 0, isVeg: true, isDefault: false },
        ],
      },
      {
        id: "cg-protein",
        name: "Choose Your Protein",
        stepOrder: 2,
        selectionType: "SINGLE",
        isRequired: false,
        options: [
          { id: "opt-prot-chicken", name: "Chicken", price: 0, isVeg: false, isDefault: false },
          { id: "opt-prot-paneer", name: "Paneer", price: 0, isVeg: true, isDefault: true },
          { id: "opt-prot-rajma", name: "Rajma", price: 0, isVeg: true, isDefault: false },
          { id: "opt-prot-soya", name: "Soya", price: 0, isVeg: true, isDefault: false },
          { id: "opt-prot-chole", name: "Chole", price: 0, isVeg: true, isDefault: false },
        ],
      },
      {
        id: "cg-style",
        name: "Choose Your Style",
        stepOrder: 3,
        selectionType: "SINGLE",
        isRequired: true,
        options: [
          { id: "opt-style-dressed", name: "Dressed", price: 0, isVeg: true, isDefault: true },
          { id: "opt-style-tossed", name: "Tossed", price: 0, isVeg: true, isDefault: false },
          { id: "opt-style-boiled", name: "Boiled", price: 0, isVeg: true, isDefault: false },
        ],
      },
      {
        id: "cg-veggies",
        name: "Choose Your Veggies",
        stepOrder: 4,
        selectionType: "SINGLE",
        isRequired: false,
        options: [
          { id: "opt-veg-standard", name: "Fresh Veggies Mix (150g Included)", price: 0, isVeg: true, isDefault: true },
          { id: "opt-veg-roasted", name: "Roasted Seasonal Veggies", price: 0, isVeg: true, isDefault: false },
          { id: "opt-veg-steamed", name: "Steamed / Boiled Veggies", price: 0, isVeg: true, isDefault: false },
        ],
      },
      {
        id: "cg-seasoning",
        name: "Choose Your Seasoning",
        stepOrder: 5,
        selectionType: "MULTIPLE",
        isRequired: false,
        options: [
          { id: "opt-seas-chat", name: "Chat Masala", price: 0, isVeg: true, isDefault: false },
          { id: "opt-seas-periperi", name: "Peri-Peri", price: 0, isVeg: true, isDefault: false },
          { id: "opt-seas-oregano", name: "Oregano", price: 0, isVeg: true, isDefault: false },
        ],
      },
      {
        id: "cg-sauce",
        name: "Choose Your Sauce",
        stepOrder: 6,
        selectionType: "MULTIPLE",
        isRequired: false,
        options: [
          { id: "opt-sauce-mayo", name: "Veg Mayo", price: 0, isVeg: true, isDefault: false },
          { id: "opt-sauce-bbq", name: "Smoked Barbeque", price: 0, isVeg: true, isDefault: false },
        ],
      },
    ];

    for (const g of groups) {
      await sql`
        INSERT INTO customization_groups (
          id, category_id, name, step_order, selection_type, is_required, options, is_available
        )
        VALUES (
          ${g.id}, ${categoryId}, ${g.name}, ${g.stepOrder}, ${g.selectionType},
          ${g.isRequired}, ${JSON.stringify(g.options)}, true
        )
        ON CONFLICT (id) DO NOTHING;
      `;
    }
    console.log("✓ Customization groups seeded.");

    console.log("All Protine Bowl dishes, add-ons, and customization options seeded!");
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

main();
