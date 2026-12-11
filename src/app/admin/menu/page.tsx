"use client";

import { useState, useEffect } from "react";
import { AdminSidebar } from "../components/AdminSidebar";
import { AdminNavbar } from "../components/AdminNavbar";
import { CustomizationGroup, CustomizationOption, FoodVariant, isProteinBowlCategoryName } from "@/lib/addons";
import {
  UtensilsCrossed,
  Calendar,
  Clock,
  Plus,
  Edit2,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  Search,
  Sun,
  Sunrise,
  Moon,
  Upload,
  X,
  Sparkles,
  Tag,
  Check,
  Trash2,
  Layers,
} from "lucide-react";

interface Category {
  id: string;
  name: string;
  allowAddons?: boolean;
  isActive: boolean;
}

interface AddonItem {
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

interface FoodItem {
  id: string;
  categoryId: string;
  categoryName?: string;
  allowAddons?: boolean;
  addonIds?: string[];
  addons?: AddonItem[];
  variants?: FoodVariant[];
  name: string;
  description?: string;
  imageUrl?: string;
  price: number;
  deliveryCharge?: number;
  calories: number;
  protein: string;
  isVeg: boolean;
  mealType: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK" | "OTHER";
  isAvailable: boolean;
}

interface DailyMenuItem {
  id: string;
  foodItemId: string;
  name: string;
  price: number;
  imageUrl?: string;
  isVeg: boolean;
  mealType: string;
}

export default function AdminMenuPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"SCHEDULER" | "CATALOG" | "CATEGORIES" | "ADDONS">("SCHEDULER");

  // Date & Meal Timing Slot Filter States for Scheduler
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [selectedSlot, setSelectedSlot] = useState<string>("ALL");

  // Data States
  const [foodItemsList, setFoodItemsList] = useState<FoodItem[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [addonsList, setAddonsList] = useState<AddonItem[]>([]);
  const [customizationGroupsList, setCustomizationGroupsList] = useState<CustomizationGroup[]>([]);
  const [dailyMenuItems, setDailyMenuItems] = useState<DailyMenuItem[]>([]);
  const [dailyMenuActive, setDailyMenuActive] = useState<boolean>(true);
  const [selectedFoodIds, setSelectedFoodIds] = useState<string[]>([]);
  const [savingMenu, setSavingMenu] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("ALL");

  // Create/Edit Food Item Modal
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemForm, setItemForm] = useState({
    id: "",
    categoryId: "",
    name: "",
    description: "",
    imageUrl: "",
    price: "",
    deliveryCharge: "",
    calories: "520",
    protein: "32g",
    isVeg: true,
    mealType: "LUNCH",
    isAvailable: true,
    addonIds: [] as string[],
    hasHalfFull: false,
    halfPrice: "",
    fullPrice: "",
  });

  // Inline Quick Add-on inside Dish Modal
  const [showInlineAddonForm, setShowInlineAddonForm] = useState(false);
  const [inlineAddonForm, setInlineAddonForm] = useState({
    name: "",
    price: "",
    protein: "",
    calories: "",
    isVeg: true,
  });
  const [savingInlineAddon, setSavingInlineAddon] = useState(false);

  // Create/Edit Add-on Modal (in Add-ons section)
  const [showAddonModal, setShowAddonModal] = useState(false);
  const [addonForm, setAddonForm] = useState({
    id: "",
    name: "",
    description: "",
    price: "",
    protein: "",
    calories: "",
    isVeg: true,
    isAvailable: true,
    applyToAllCategoryItems: true,
    foodItemIds: [] as string[],
  });
  const [savingAddon, setSavingAddon] = useState(false);

  // Create/Edit Customization Step Modal
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customForm, setCustomForm] = useState<{
    id: string;
    name: string;
    stepOrder: string;
    selectionType: "SINGLE" | "MULTIPLE";
    isRequired: boolean;
    isAvailable: boolean;
    options: CustomizationOption[];
  }>({
    id: "",
    name: "",
    stepOrder: "1",
    selectionType: "SINGLE",
    isRequired: false,
    isAvailable: true,
    options: [{ id: "opt-1", name: "", price: 0, isVeg: true, isDefault: false }],
  });
  const [savingCustom, setSavingCustom] = useState(false);

  // Create Category Modal
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryNameInput, setCategoryNameInput] = useState("");

  // Helpers for Protine Bowl / Add-on Enabled Categories
  const isCategoryAddonEnabled = (cat?: Category | null) =>
    Boolean(cat && (cat.allowAddons || isProteinBowlCategoryName(cat.name)));

  const addonEnabledCategories = categoriesList.filter(isCategoryAddonEnabled);
  const primaryAddonCategory = addonEnabledCategories[0] || null;
  const addonCategoryDishes = foodItemsList.filter((item) => {
    const cat = categoriesList.find((c) => c.id === item.categoryId);
    return isCategoryAddonEnabled(cat) || Boolean(item.allowAddons);
  });

  const isSelectedItemCategoryAddonEnabled = (catId: string) => {
    const cat = categoriesList.find((c) => c.id === catId);
    return isCategoryAddonEnabled(cat);
  };

  // 1. Fetch Food Catalog, Categories, Add-ons & Customizations
  async function fetchCatalogAndCategories() {
    try {
      const [itemsResult, catResult, addonsResult, customResult] = await Promise.allSettled([
        fetch("/api/admin/food-items", { cache: "no-store" }),
        fetch("/api/admin/categories", { cache: "no-store" }),
        fetch("/api/admin/addons", { cache: "no-store" }),
        fetch("/api/admin/customizations", { cache: "no-store" }),
      ]);

      if (itemsResult.status === "fulfilled" && itemsResult.value.ok) {
        const data = await itemsResult.value.json();
        setFoodItemsList(Array.isArray(data) ? data : []);
      }
      if (catResult.status === "fulfilled" && catResult.value.ok) {
        const catData = await catResult.value.json();
        const cats = Array.isArray(catData) ? catData : [];
        setCategoriesList(cats);
        if (cats.length > 0 && !itemForm.categoryId) {
          setItemForm((prev) => ({ ...prev, categoryId: cats[0].id }));
        }
      }
      if (addonsResult.status === "fulfilled" && addonsResult.value.ok) {
        const addonsData = await addonsResult.value.json();
        setAddonsList(Array.isArray(addonsData) ? addonsData : []);
      }
      if (customResult.status === "fulfilled" && customResult.value.ok) {
        const customData = await customResult.value.json();
        setCustomizationGroupsList(Array.isArray(customData) ? customData : []);
      }
    } catch (err) {
      console.error("Error fetching catalog:", err);
    }
  }

  // 2. Fetch Daily Menu Availability for Selected Date
  async function fetchDailyMenu(dateStr: string) {
    try {
      const res = await fetch(`/api/admin/menu?date=${dateStr}`);
      if (res.ok) {
        const data = await res.json();
        const items: DailyMenuItem[] = data.items || [];
        setDailyMenuItems(items);
        setDailyMenuActive(data.isActive !== undefined ? data.isActive : true);
        setSelectedFoodIds(items.map((i) => i.foodItemId));
      }
    } catch (err) {
      console.error("Error fetching daily menu:", err);
    }
  }

  async function loadInitialData(isManual = false) {
    if (isManual) setRefreshing(true);
    if (isManual) {
      await Promise.all([fetchCatalogAndCategories(), fetchDailyMenu(selectedDate)]);
    } else {
      await fetchCatalogAndCategories();
    }
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    fetchDailyMenu(selectedDate);
  }, [selectedDate]);

  // Save Daily Scheduled Menu (Date & Slot Availability)
  async function handleSaveDailyMenu() {
    setSavingMenu(true);
    try {
      const res = await fetch("/api/admin/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          isActive: dailyMenuActive,
          selectedFoodItemIds: selectedFoodIds,
        }),
      });
      if (res.ok) {
        await fetchDailyMenu(selectedDate);
      }
    } catch (err) {
      console.error("Error saving daily menu:", err);
    } finally {
      setSavingMenu(false);
    }
  }

  function toggleFoodSelection(foodId: string) {
    setSelectedFoodIds((prev) =>
      prev.includes(foodId) ? prev.filter((id) => id !== foodId) : [...prev, foodId]
    );
  }

  // Save Food Item (Create or Edit)
  async function handleSaveFoodItem(e: React.FormEvent) {
    e.preventDefault();
    const effectivePrice = itemForm.hasHalfFull ? itemForm.halfPrice || itemForm.price : itemForm.price;
    if (!itemForm.name || !itemForm.categoryId || !effectivePrice) return;

    const variantsPayload: FoodVariant[] =
      itemForm.hasHalfFull && itemForm.halfPrice && itemForm.fullPrice
        ? [
            { id: "half", name: "Half Plate", price: Number(itemForm.halfPrice) },
            { id: "full", name: "Full Plate", price: Number(itemForm.fullPrice) },
          ]
        : [];

    try {
      const isEdit = Boolean(itemForm.id);
      const url = "/api/admin/food-items";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: itemForm.id || undefined,
          categoryId: itemForm.categoryId,
          name: itemForm.name,
          description: itemForm.description,
          imageUrl: itemForm.imageUrl,
          price: Number(effectivePrice),
          deliveryCharge: itemForm.deliveryCharge !== "" ? Number(itemForm.deliveryCharge) : 0,
          calories: Number(itemForm.calories) || 520,
          protein: itemForm.protein || "30g",
          isVeg: itemForm.isVeg,
          mealType: itemForm.mealType || "LUNCH",
          isAvailable: itemForm.isAvailable,
          addonIds: isSelectedItemCategoryAddonEnabled(itemForm.categoryId) ? itemForm.addonIds : [],
          variants: variantsPayload,
        }),
      });

      if (res.ok) {
        setShowItemModal(false);
        setShowInlineAddonForm(false);
        setItemForm({
          id: "",
          categoryId: categoriesList[0]?.id || "",
          name: "",
          description: "",
          imageUrl: "",
          price: "",
          deliveryCharge: "",
          calories: "520",
          protein: "32g",
          isVeg: true,
          mealType: "LUNCH",
          isAvailable: true,
          addonIds: [],
          hasHalfFull: false,
          halfPrice: "",
          fullPrice: "",
        });
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error saving food item:", err);
    }
  }

  // Inline Create Add-on inside Dish Modal
  async function handleSaveInlineAddon() {
    if (!inlineAddonForm.name.trim()) return;
    setSavingInlineAddon(true);
    try {
      const res = await fetch("/api/admin/addons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: inlineAddonForm.name.trim(),
          price: inlineAddonForm.price !== "" ? Number(inlineAddonForm.price) : 0,
          protein: inlineAddonForm.protein.trim() || null,
          calories: inlineAddonForm.calories !== "" ? Number(inlineAddonForm.calories) : null,
          isVeg: inlineAddonForm.isVeg,
          isAvailable: true,
          categoryId: itemForm.categoryId || primaryAddonCategory?.id || null,
          applyToAllCategoryItems: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const createdAddon = data.addon;
        if (createdAddon) {
          setAddonsList((prev) => [createdAddon, ...prev]);
          setItemForm((prev) => ({
            ...prev,
            addonIds: Array.from(new Set([...prev.addonIds, createdAddon.id])),
          }));
        }
        setInlineAddonForm({ name: "", price: "", protein: "", calories: "", isVeg: true });
        setShowInlineAddonForm(false);
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error creating inline add-on:", err);
    } finally {
      setSavingInlineAddon(false);
    }
  }

  // Save Add-on (Create or Edit in Add-ons Section)
  async function handleSaveAddon(e: React.FormEvent) {
    e.preventDefault();
    if (!addonForm.name.trim()) return;
    setSavingAddon(true);
    try {
      const isEdit = Boolean(addonForm.id);
      const res = await fetch("/api/admin/addons", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: addonForm.id || undefined,
          categoryId: primaryAddonCategory?.id || null,
          name: addonForm.name.trim(),
          description: addonForm.description.trim() || null,
          price: addonForm.price !== "" ? Number(addonForm.price) : 0,
          protein: addonForm.protein.trim() || null,
          calories: addonForm.calories !== "" ? Number(addonForm.calories) : null,
          isVeg: addonForm.isVeg,
          isAvailable: addonForm.isAvailable,
          applyToAllCategoryItems: isEdit ? undefined : addonForm.applyToAllCategoryItems,
          foodItemIds: isEdit
            ? addonForm.foodItemIds
            : addonForm.applyToAllCategoryItems
              ? undefined
              : addonForm.foodItemIds,
        }),
      });

      if (res.ok) {
        setShowAddonModal(false);
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error saving add-on:", err);
    } finally {
      setSavingAddon(false);
    }
  }

  async function handleToggleAddonAvailability(addon: AddonItem) {
    try {
      const res = await fetch("/api/admin/addons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: addon.id, isAvailable: !addon.isAvailable }),
      });
      if (res.ok) {
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error toggling add-on:", err);
    }
  }

  async function handleDeleteAddon(addon: AddonItem) {
    if (!confirm(`Delete add-on "${addon.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/addons?id=${encodeURIComponent(addon.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error deleting add-on:", err);
    }
  }

  async function handleSaveCustomGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!customForm.name.trim()) return;
    setSavingCustom(true);
    try {
      const isEdit = Boolean(customForm.id);
      const validOptions = customForm.options.filter((o) => o.name.trim());
      const res = await fetch("/api/admin/customizations", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: customForm.id || undefined,
          categoryId: primaryAddonCategory?.id || null,
          name: customForm.name.trim(),
          stepOrder: Number(customForm.stepOrder) || 1,
          selectionType: customForm.selectionType,
          isRequired: customForm.isRequired,
          isAvailable: customForm.isAvailable,
          options: validOptions,
        }),
      });
      if (res.ok) {
        setShowCustomModal(false);
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error saving customization group:", err);
    } finally {
      setSavingCustom(false);
    }
  }

  async function handleToggleCustomGroup(group: CustomizationGroup) {
    try {
      const res = await fetch("/api/admin/customizations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: group.id, isAvailable: !group.isAvailable }),
      });
      if (res.ok) fetchCatalogAndCategories();
    } catch (err) {
      console.error("Error toggling customization step:", err);
    }
  }

  async function handleDeleteCustomGroup(group: CustomizationGroup) {
    if (!confirm(`Delete customization step "${group.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/customizations?id=${encodeURIComponent(group.id)}`, {
        method: "DELETE",
      });
      if (res.ok) fetchCatalogAndCategories();
    } catch (err) {
      console.error("Error deleting customization step:", err);
    }
  }

  // Save Category
  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryNameInput.trim()) return;

    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: categoryNameInput.trim(), isActive: true }),
      });
      if (res.ok) {
        setShowCategoryModal(false);
        setCategoryNameInput("");
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error saving category:", err);
    }
  }

  // Toggle Food Item Availability
  async function handleToggleItemAvailability(id: string, currentStatus: boolean) {
    try {
      const res = await fetch("/api/admin/food-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isAvailable: !currentStatus }),
      });
      if (res.ok) {
        fetchCatalogAndCategories();
      }
    } catch (err) {
      console.error("Error toggling item availability:", err);
    }
  }

  // Filter Catalog List
  const filteredCatalog = foodItemsList.filter((item) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.name.toLowerCase().includes(q) ||
      (item.description && item.description.toLowerCase().includes(q));

    const matchesCategory =
      selectedCategoryFilter === "ALL" || item.categoryId === selectedCategoryFilter;

    return matchesSearch && matchesCategory;
  });

  // Filter Scheduler Catalog List by selectedSlot
  const filteredSchedulerCatalog = foodItemsList.filter((item) => {
    if (selectedSlot === "ALL") return true;
    return item.mealType === selectedSlot;
  });

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans relative">
      {/* ── Fixed Left Sidebar ── */}
      <AdminSidebar />

      {/* ── Main Content Area ── */}
      <div className="lg:pl-64 pl-0 flex flex-col min-h-screen bg-white transition-all duration-300">
        {/* ── Sticky Top Navbar ── */}
        <AdminNavbar />

        {/* ── Page Body ── */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8 bg-white max-w-full overflow-x-hidden">
          {/* Top Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-black tracking-tight uppercase">
                Menu Management &amp; Daily Availability Scheduler
              </h1>
              <p className="text-xs sm:text-sm font-bold text-slate-600 mt-1">
                Schedule date-wise &amp; meal timing availability for breakfast, lunch, and dinner.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => loadInitialData(true)}
                disabled={refreshing}
                className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-slate-100 hover:bg-slate-200 text-black font-bold text-xs rounded-xl border border-slate-300 transition-colors shadow-sm disabled:opacity-50"
              >
                <RefreshCw size={14} className={refreshing ? "animate-spin text-[#E5A00D]" : ""} />
                {refreshing ? "Syncing..." : "Sync Catalog"}
              </button>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════ */}
          {/* SUMMARY KPI CARDS                                            */}
          {/* ════════════════════════════════════════════════════════════ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:border-[#E5A00D] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Total Catalog Dishes
                </span>
                <div className="h-10 w-10 rounded-xl bg-[#E5A00D] text-black flex items-center justify-center font-bold">
                  <UtensilsCrossed className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-3xl font-black text-black">{foodItemsList.length}</span>
                <span className="text-xs font-bold text-slate-500">Master Items</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:border-[#E5A00D] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Scheduled Today
                </span>
                <div className="h-10 w-10 rounded-xl bg-black text-[#E5A00D] flex items-center justify-center font-bold">
                  <Calendar className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-3xl font-black text-black">{dailyMenuItems.length}</span>
                <span className="text-xs font-bold text-[#E5A00D] bg-amber-50 px-2 py-0.5 rounded-full">
                  {selectedDate}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:border-[#E5A00D] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Breakfast Items
                </span>
                <div className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-center font-bold">
                  <Sunrise className="w-5 h-5 text-[#E5A00D]" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-3xl font-black text-black">
                  {foodItemsList.filter((i) => i.mealType === "BREAKFAST").length}
                </span>
                <span className="text-xs font-bold text-slate-500">Morning Slot</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:border-[#E5A00D] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Lunch &amp; Dinner Items
                </span>
                <div className="h-10 w-10 rounded-xl bg-black text-white flex items-center justify-center font-bold">
                  <Moon className="w-5 h-5 text-[#E5A00D]" />
                </div>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-3xl font-black text-black">
                  {foodItemsList.filter((i) => i.mealType === "LUNCH" || i.mealType === "DINNER").length}
                </span>
                <span className="text-xs font-bold text-slate-500">Peak Slots</span>
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════ */}
          {/* MAIN TABS: DAILY SCHEDULER vs MASTER CATALOG vs CATEGORIES   */}
          {/* ════════════════════════════════════════════════════════════ */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setActiveTab("SCHEDULER")}
                  className={`px-4 py-2 text-xs font-black rounded-xl transition-colors ${activeTab === "SCHEDULER"
                      ? "bg-[#E5A00D] text-black shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                >
                  Date &amp; Timing Availability Planner
                </button>

                <button
                  onClick={() => setActiveTab("CATALOG")}
                  className={`px-4 py-2 text-xs font-black rounded-xl transition-colors ${activeTab === "CATALOG"
                      ? "bg-[#E5A00D] text-black shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                >
                  Master Food Catalog ({foodItemsList.length})
                </button>

                <button
                  onClick={() => setActiveTab("CATEGORIES")}
                  className={`px-4 py-2 text-xs font-black rounded-xl transition-colors ${activeTab === "CATEGORIES"
                      ? "bg-[#E5A00D] text-black shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                >
                  Categories ({categoriesList.length})
                </button>

                <button
                  onClick={() => setActiveTab("ADDONS")}
                  className={`px-4 py-2 text-xs font-black rounded-xl transition-colors flex items-center gap-1.5 ${activeTab === "ADDONS"
                      ? "bg-[#E5A00D] text-black shadow-sm"
                      : "bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
                    }`}
                >
                  <Layers size={14} />
                  {primaryAddonCategory?.name || "Protine Bowl"} Add-ons ({addonsList.length})
                </button>
              </div>

              {activeTab === "CATALOG" && (
                <button
                  onClick={() => {
                    const defaultCatId = categoriesList[0]?.id || "";
                    const defaultAddons = isSelectedItemCategoryAddonEnabled(defaultCatId)
                      ? addonsList.filter((a) => a.isAvailable).map((a) => a.id)
                      : [];
                    setShowInlineAddonForm(false);
                    setItemForm({
                      id: "",
                      categoryId: defaultCatId,
                      name: "",
                      description: "",
                      imageUrl: "",
                      price: "",
                      deliveryCharge: "",
                      calories: "520",
                      protein: "32g",
                      isVeg: true,
                      mealType: "LUNCH",
                      isAvailable: true,
                      addonIds: defaultAddons,
                      hasHalfFull: false,
                      halfPrice: "",
                      fullPrice: "",
                    });
                    setShowItemModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black text-xs rounded-xl shadow-sm transition-colors"
                >
                  <Plus size={16} /> Add New Dish Item
                </button>
              )}

              {activeTab === "CATEGORIES" && (
                <button
                  onClick={() => {
                    setCategoryNameInput("");
                    setShowCategoryModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black text-xs rounded-xl shadow-sm transition-colors"
                >
                  <Plus size={16} /> Add Category
                </button>
              )}

              {activeTab === "ADDONS" && (
                <button
                  onClick={() => {
                    setAddonForm({
                      id: "",
                      name: "",
                      description: "",
                      price: "",
                      protein: "",
                      calories: "",
                      isVeg: true,
                      isAvailable: true,
                      applyToAllCategoryItems: true,
                      foodItemIds: addonCategoryDishes.map((d) => d.id),
                    });
                    setShowAddonModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black text-xs rounded-xl shadow-sm transition-colors"
                >
                  <Plus size={16} /> Add New Add-on Item
                </button>
              )}
            </div>

            {/* ════════════════════════════════════════════════════════════ */}
            {/* TAB 1: DATE & MEAL TIMINGS AVAILABILITY SCHEDULER            */}
            {/* ════════════════════════════════════════════════════════════ */}
            {activeTab === "SCHEDULER" && (
              <div className="space-y-6">
                {/* Date Picker & Slot Filters Header Bar */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Calendar size={18} className="text-[#E5A00D]" />
                    <span className="font-black text-xs text-black uppercase">Select Menu Date:</span>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl font-bold text-xs text-black outline-none focus:border-[#E5A00D]"
                    />
                  </div>

                  {/* Meal Slot Timing Filters */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-500 mr-1">Meal Timing Slot:</span>
                    {[
                      { id: "ALL", label: "All Slots" },
                      { id: "BREAKFAST", label: "Sunrise Breakfast" },
                      { id: "LUNCH", label: "Midday Lunch" },
                      { id: "DINNER", label: "Night Dinner" },
                      { id: "SNACK", label: "Snacks" },
                    ].map((slot) => (
                      <button
                        key={slot.id}
                        onClick={() => setSelectedSlot(slot.id)}
                        className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors ${selectedSlot === slot.id
                            ? "bg-black text-[#E5A00D]"
                            : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200"
                          }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>

                  {/* Save Schedule Action Button */}
                  <button
                    onClick={handleSaveDailyMenu}
                    disabled={savingMenu}
                    className="flex items-center gap-1.5 px-5 py-2 bg-[#E5A00D] hover:bg-amber-500 text-black font-black text-xs rounded-xl shadow-md transition-colors disabled:opacity-50"
                  >
                    {savingMenu ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                    Save Schedule for {selectedDate}
                  </button>
                </div>

                {/* Available Dishes Checklist */}
                {loading ? (
                  <div className="flex justify-center py-12 text-[#E5A00D]">
                    <Loader2 size={32} className="animate-spin" />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-black uppercase tracking-wider">
                        Toggle Available Dishes for {selectedDate} ({selectedFoodIds.length} Selected)
                      </span>
                      <button
                        onClick={() =>
                          setSelectedFoodIds(
                            selectedFoodIds.length === foodItemsList.length
                              ? []
                              : foodItemsList.map((i) => i.id)
                          )
                        }
                        className="text-xs font-bold text-black hover:text-[#E5A00D]"
                      >
                        {selectedFoodIds.length === foodItemsList.length ? "Deselect All" : "Select All Dishes"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredSchedulerCatalog.map((dish) => {
                        const isSelected = selectedFoodIds.includes(dish.id);

                        return (
                          <div
                            key={dish.id}
                            onClick={() => toggleFoodSelection(dish.id)}
                            className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${isSelected
                                ? "border-[#E5A00D] bg-amber-50/40 shadow-sm"
                                : "border-slate-200 bg-white hover:bg-slate-50"
                              }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`h-6 w-6 rounded-md flex items-center justify-center font-bold text-xs border transition-colors ${isSelected
                                    ? "bg-[#E5A00D] text-black border-amber-400"
                                    : "bg-white border-slate-300 text-transparent"
                                  }`}
                              >
                                ✓
                              </div>
                              <div>
                                <p className="font-extrabold text-xs text-black">{dish.name}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] font-bold text-slate-500">₹{dish.price}</span>
                                  <span className="text-[9px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                    {dish.mealType}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${isSelected ? "bg-black text-[#E5A00D]" : "bg-slate-100 text-slate-500"
                                }`}
                            >
                              {isSelected ? "Available" : "Off"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ════════════════════════════════════════════════════════════ */}
            {/* TAB 2: MASTER FOOD CATALOG DISH ITEMS                        */}
            {/* ════════════════════════════════════════════════════════════ */}
            {activeTab === "CATALOG" && (
              <div className="space-y-4">
                {/* Search & Category Filter Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="relative w-full sm:w-72">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search dish name, description..."
                      className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#E5A00D] focus:bg-white text-black font-medium"
                    />
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto">
                    <button
                      onClick={() => setSelectedCategoryFilter("ALL")}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg ${selectedCategoryFilter === "ALL"
                          ? "bg-black text-[#E5A00D]"
                          : "bg-slate-100 text-slate-700"
                        }`}
                    >
                      All Categories
                    </button>
                    {categoriesList.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategoryFilter(cat.id)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap ${selectedCategoryFilter === cat.id
                            ? "bg-black text-[#E5A00D]"
                            : "bg-slate-100 text-slate-700"
                          }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Catalog Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredCatalog.length > 0 ? (
                    filteredCatalog.map((item) => (
                      <div
                        key={item.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3 shadow-sm hover:border-[#E5A00D] transition-colors relative flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-black px-2 py-0.5 rounded-full">
                                  {item.categoryName || "Dish"}
                                </span>
                                {item.allowAddons && (
                                  <span className="text-[10px] font-black uppercase tracking-wider bg-black text-[#E5A00D] px-2 py-0.5 rounded-full flex items-center gap-1">
                                    <Layers size={10} />
                                    {item.addonIds?.length || 0} Add-ons
                                  </span>
                                )}
                              </div>
                              <h4 className="font-black text-base text-black mt-1">{item.name}</h4>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${item.isVeg ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                                }`}
                            >
                              {item.isVeg ? "VEG" : "NON-VEG"}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 line-clamp-2">{item.description || "Fresh crafted recipe bowl."}</p>
                        </div>

                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-500">{item.calories} kcal • {item.protein}</span>
                            <div className="text-right">
                              <span className="text-black font-black text-base">
                                {item.variants && item.variants.length > 1
                                  ? item.variants.map((v) => `₹${v.price}`).join(" / ")
                                  : `₹${item.price}`}
                              </span>
                              {item.variants && item.variants.length > 1 && (
                                <span className="block text-[10px] text-amber-700 font-bold">
                                  Half / Full Plate
                                </span>
                              )}
                              {item.deliveryCharge !== undefined && Number(item.deliveryCharge) > 0 && (
                                <span className="block text-[10px] text-amber-600 font-semibold">+₹{item.deliveryCharge} delivery</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              onClick={() => {
                                setShowInlineAddonForm(false);
                                setItemForm({
                                  id: item.id,
                                  categoryId: item.categoryId,
                                  name: item.name,
                                  description: item.description || "",
                                  imageUrl: item.imageUrl || "",
                                  price: String(item.price),
                                  deliveryCharge: item.deliveryCharge !== undefined && item.deliveryCharge !== null ? String(item.deliveryCharge) : "",
                                  calories: String(item.calories || 520),
                                  protein: item.protein || "32g",
                                  isVeg: item.isVeg,
                                  mealType: item.mealType || "LUNCH",
                                  isAvailable: item.isAvailable,
                                  addonIds: item.addonIds || [],
                                  hasHalfFull: Boolean(item.variants && item.variants.length >= 2),
                                  halfPrice:
                                    item.variants && item.variants.length >= 2
                                      ? String(item.variants[0].price)
                                      : "",
                                  fullPrice:
                                    item.variants && item.variants.length >= 2
                                      ? String(item.variants[1].price)
                                      : "",
                                });
                                setShowItemModal(true);
                              }}
                              className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 text-black font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1"
                            >
                              <Edit2 size={14} /> Edit
                            </button>

                            <button
                              onClick={() => handleToggleItemAvailability(item.id, item.isAvailable)}
                              className={`px-3 py-1.5 font-bold text-xs rounded-xl transition-colors ${item.isAvailable
                                  ? "bg-black text-[#E5A00D]"
                                  : "bg-slate-200 text-slate-600"
                                }`}
                            >
                              {item.isAvailable ? "Available" : "Disabled"}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full text-center py-12 text-slate-500 font-medium">
                      No food catalog items found. Click &quot;Add New Dish Item&quot; to create menu items.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ════════════════════════════════════════════════════════════ */}
            {/* TAB 3: CATEGORIES MANAGER                                    */}
            {/* ════════════════════════════════════════════════════════════ */}
            {activeTab === "CATEGORIES" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categoriesList.map((cat) => {
                    const hasAddons = isCategoryAddonEnabled(cat);
                    return (
                      <div
                        key={cat.id}
                        className={`p-4 rounded-xl border bg-white flex items-center justify-between gap-3 shadow-sm ${
                          hasAddons ? "border-[#E5A00D] bg-amber-50/30" : "border-slate-200"
                        }`}
                      >
                        <div className="space-y-1">
                          <span className="font-black text-sm text-black block">{cat.name}</span>
                          {hasAddons && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-black text-[#E5A00D]">
                              <Layers size={10} /> Add-ons Enabled
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {hasAddons && (
                            <button
                              onClick={() => setActiveTab("ADDONS")}
                              className="px-2.5 py-1 rounded-lg bg-[#E5A00D] hover:bg-amber-400 text-black font-black text-[10px] uppercase transition-colors"
                            >
                              Manage Add-ons
                            </button>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${cat.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"
                              }`}
                          >
                            {cat.isActive ? "Active" : "Hidden"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ════════════════════════════════════════════════════════════ */}
            {/* TAB 4: PROTINE BOWL ADD-ONS SECTION                          */}
            {/* ════════════════════════════════════════════════════════════ */}
            {activeTab === "ADDONS" && (
              <div className="space-y-6">
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-black text-sm text-black uppercase tracking-wide flex items-center gap-2">
                      <Layers size={16} className="text-[#E5A00D]" />
                      {primaryAddonCategory
                        ? `${primaryAddonCategory.name} — Customer Add-on Options`
                        : "Protein Bowl Add-on Options"}
                    </h3>
                    <p className="text-xs text-slate-600 font-medium mt-1">
                      {primaryAddonCategory
                        ? `Add extra toppings, protein boosters, or sides here. Only dishes under "${primaryAddonCategory.name}" will display these add-ons to customers.`
                        : 'Create a "Protine Bowl" category in the Categories tab to link add-ons exclusively to its dishes.'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setAddonForm({
                        id: "",
                        name: "",
                        description: "",
                        price: "",
                        protein: "",
                        calories: "",
                        isVeg: true,
                        isAvailable: true,
                        applyToAllCategoryItems: true,
                        foodItemIds: addonCategoryDishes.map((d) => d.id),
                      });
                      setShowAddonModal(true);
                    }}
                    className="shrink-0 flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black text-xs rounded-xl shadow-sm transition-colors"
                  >
                    <Plus size={15} /> Add More Add-on Items
                  </button>
                </div>

                {addonsList.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {addonsList.map((addon) => (
                      <div
                        key={addon.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3 shadow-sm hover:border-[#E5A00D] transition-colors flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-black text-sm text-black">{addon.name}</h4>
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="text-xs font-black text-black bg-amber-100 px-2 py-0.5 rounded-full">
                                  {addon.price > 0 ? `+₹${addon.price}` : "Free"}
                                </span>
                                {addon.protein && (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                    +{addon.protein} protein
                                  </span>
                                )}
                                {addon.calories ? (
                                  <span className="text-[10px] font-bold text-slate-500">
                                    {addon.calories} kcal
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                                addon.isVeg
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              {addon.isVeg ? "VEG" : "NON-VEG"}
                            </span>
                          </div>
                          {addon.description && (
                            <p className="text-xs text-slate-500 line-clamp-2">{addon.description}</p>
                          )}
                          <p className="text-[11px] font-bold text-slate-500">
                            Active on {addon.foodItemIds?.length || 0} {primaryAddonCategory?.name || "Protine Bowl"} dish(es)
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                          <button
                            onClick={() => {
                              setAddonForm({
                                id: addon.id,
                                name: addon.name,
                                description: addon.description || "",
                                price: String(addon.price),
                                protein: addon.protein || "",
                                calories: addon.calories ? String(addon.calories) : "",
                                isVeg: addon.isVeg,
                                isAvailable: addon.isAvailable,
                                applyToAllCategoryItems: false,
                                foodItemIds: addon.foodItemIds || [],
                              });
                              setShowAddonModal(true);
                            }}
                            className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 text-black font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          <button
                            onClick={() => handleToggleAddonAvailability(addon)}
                            className={`px-3 py-1.5 font-bold text-xs rounded-xl transition-colors ${
                              addon.isAvailable
                                ? "bg-black text-[#E5A00D]"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {addon.isAvailable ? "Available" : "Disabled"}
                          </button>
                          <button
                            onClick={() => handleDeleteAddon(addon)}
                            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
                            title="Delete add-on"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-2xl space-y-3">
                    <Layers size={32} className="mx-auto text-[#E5A00D]" />
                    <p className="font-black text-sm text-black">No Add-on Items Added Yet</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Add items like Extra Grilled Chicken, Boiled Eggs, Paneer Cubes, Peanut Butter, or Sauces for your {primaryAddonCategory?.name || "Protine Bowl"} dishes.
                    </p>
                    <button
                      onClick={() => {
                        setAddonForm({
                          id: "",
                          name: "",
                          description: "",
                          price: "",
                          protein: "",
                          calories: "",
                          isVeg: true,
                          isAvailable: true,
                          applyToAllCategoryItems: true,
                          foodItemIds: addonCategoryDishes.map((d) => d.id),
                        });
                        setShowAddonModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black text-xs rounded-xl"
                    >
                      <Plus size={15} /> Add First Add-on Item
                    </button>
                  </div>
                )}

                {/* ── Section 2: Bowl Customization Steps (Rice, Protein, Style, Veggies, Seasoning, Sauce) ── */}
                <div className="pt-6 border-t border-slate-200 space-y-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-black text-sm text-black uppercase tracking-wide flex items-center gap-2">
                        <Sparkles size={16} className="text-[#E5A00D]" />
                        Build Your Own Bowl — Customization Options
                      </h3>
                      <p className="text-xs text-slate-600 font-medium mt-1">
                        Customize choices customers select when ordering a {primaryAddonCategory?.name || "Protine Bowl"} (Rice, Protein, Style, Veggies, Seasoning, Sauce).
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setCustomForm({
                          id: "",
                          name: "",
                          stepOrder: String(customizationGroupsList.length + 1),
                          selectionType: "SINGLE",
                          isRequired: false,
                          isAvailable: true,
                          options: [
                            { id: `opt-${Date.now()}`, name: "", price: 0, isVeg: true, isDefault: true },
                          ],
                        });
                        setShowCustomModal(true);
                      }}
                      className="shrink-0 flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black text-xs rounded-xl shadow-sm transition-colors"
                    >
                      <Plus size={15} /> Add Customization Step
                    </button>
                  </div>

                  {customizationGroupsList.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {customizationGroupsList.map((group) => (
                        <div
                          key={group.id}
                          className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3 shadow-sm hover:border-[#E5A00D] transition-colors flex flex-col justify-between"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="h-5 w-5 rounded-full bg-black text-[#E5A00D] text-[10px] font-black flex items-center justify-center">
                                    {group.stepOrder}
                                  </span>
                                  <h4 className="font-black text-sm text-black">{group.name}</h4>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                    {group.selectionType === "MULTIPLE" ? "Multi-Select" : "Single Choice"}
                                  </span>
                                  {group.isRequired && (
                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                                      Required
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {group.options.map((opt) => (
                                <span
                                  key={opt.id}
                                  className="px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700"
                                >
                                  {opt.name}
                                  {opt.price > 0 ? ` (+₹${opt.price})` : ""}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                            <button
                              onClick={() => {
                                setCustomForm({
                                  id: group.id,
                                  name: group.name,
                                  stepOrder: String(group.stepOrder),
                                  selectionType: group.selectionType,
                                  isRequired: group.isRequired,
                                  isAvailable: group.isAvailable,
                                  options:
                                    group.options.length > 0
                                      ? group.options
                                      : [{ id: `opt-${Date.now()}`, name: "", price: 0, isVeg: true, isDefault: false }],
                                });
                                setShowCustomModal(true);
                              }}
                              className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 text-black font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1"
                            >
                              <Edit2 size={13} /> Edit
                            </button>
                            <button
                              onClick={() => handleToggleCustomGroup(group)}
                              className={`px-3 py-1.5 font-bold text-xs rounded-xl transition-colors ${
                                group.isAvailable
                                  ? "bg-black text-[#E5A00D]"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {group.isAvailable ? "Active" : "Hidden"}
                            </button>
                            <button
                              onClick={() => handleDeleteCustomGroup(group)}
                              className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
                              title="Delete customization step"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ════════════════════════════════════════════════════════════ */}
      {/* MODAL: CREATE / EDIT FOOD ITEM                               */}
      {/* ════════════════════════════════════════════════════════════ */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-slate-300 w-full max-w-lg rounded-2xl shadow-2xl p-6 space-y-4 relative text-slate-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-black text-black">
                {itemForm.id ? "Edit Dish Item" : "Create New Dish Item"}
              </h3>
              <button onClick={() => setShowItemModal(false)} className="text-slate-400 hover:text-black">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveFoodItem} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Dish Name
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Paneer Tikka Bowl"
                    value={itemForm.name}
                    onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    required
                    value={itemForm.categoryId}
                    onChange={(e) => {
                      const nextCatId = e.target.value;
                      const nextIsAddonCat = isSelectedItemCategoryAddonEnabled(nextCatId);
                      setItemForm((prev) => ({
                        ...prev,
                        categoryId: nextCatId,
                        addonIds:
                          nextIsAddonCat && prev.addonIds.length === 0 && !prev.id
                            ? addonsList.filter((a) => a.isAvailable).map((a) => a.id)
                            : nextIsAddonCat
                              ? prev.addonIds
                              : [],
                      }));
                    }}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  >
                    {categoriesList.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    {itemForm.hasHalfFull ? "Starting Price (₹)" : "Price (₹)"}
                  </label>
                  <input
                    required={!itemForm.hasHalfFull}
                    type="number"
                    placeholder="180"
                    value={itemForm.hasHalfFull ? itemForm.halfPrice : itemForm.price}
                    onChange={(e) =>
                      itemForm.hasHalfFull
                        ? setItemForm({ ...itemForm, halfPrice: e.target.value, price: e.target.value })
                        : setItemForm({ ...itemForm, price: e.target.value })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1 flex items-center justify-between">
                    <span>Delivery (₹)</span>
                    <span className="text-[10px] text-slate-400 font-semibold lowercase">optional</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={itemForm.deliveryCharge}
                    onChange={(e) => setItemForm({ ...itemForm, deliveryCharge: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Calories (kcal)
                  </label>
                  <input
                    type="number"
                    placeholder="520"
                    value={itemForm.calories}
                    onChange={(e) => setItemForm({ ...itemForm, calories: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>
              </div>

              {/* Half / Full Plate Option */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="flex items-center gap-2 font-black text-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.hasHalfFull}
                    onChange={(e) =>
                      setItemForm((prev) => ({
                        ...prev,
                        hasHalfFull: e.target.checked,
                        halfPrice: prev.halfPrice || prev.price,
                      }))
                    }
                    className="h-4 w-4 accent-[#E5A00D]"
                  />
                  <span>Enable Half Plate / Full Plate Options (e.g. Biryani)</span>
                </label>

                {itemForm.hasHalfFull && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">
                        Half Plate Price (₹)
                      </label>
                      <input
                        required
                        type="number"
                        min="1"
                        placeholder="150"
                        value={itemForm.halfPrice}
                        onChange={(e) =>
                          setItemForm({ ...itemForm, halfPrice: e.target.value, price: e.target.value })
                        }
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg font-bold text-black outline-none focus:border-[#E5A00D]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">
                        Full Plate Price (₹)
                      </label>
                      <input
                        required
                        type="number"
                        min="1"
                        placeholder="200"
                        value={itemForm.fullPrice}
                        onChange={(e) => setItemForm({ ...itemForm, fullPrice: e.target.value })}
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg font-bold text-black outline-none focus:border-[#E5A00D]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-black uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Fresh ingredients, high protein bowl recipe..."
                  value={itemForm.description}
                  onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-black outline-none focus:border-[#E5A00D]"
                />
              </div>

              <div>
                <label className="block font-bold text-black uppercase tracking-wider mb-1">
                  Image URL
                </label>
                <input
                  type="text"
                  placeholder="/paneer_bowl_new.png or public URL"
                  value={itemForm.imageUrl}
                  onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-black outline-none focus:border-[#E5A00D]"
                />
              </div>

              {/* Add-ons Section (ONLY shown when Category is Protine Bowl / Add-on enabled) */}
              {isSelectedItemCategoryAddonEnabled(itemForm.categoryId) && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-300 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-black text-black uppercase tracking-wider flex items-center gap-1.5">
                        <Layers size={14} className="text-[#E5A00D]" />
                        Add-ons Option (Protine Bowl)
                      </span>
                      <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                        Select add-ons customers can pick for this dish, or add new ones below.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {addonsList.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItemForm((prev) => ({
                              ...prev,
                              addonIds:
                                prev.addonIds.length === addonsList.length
                                  ? []
                                  : addonsList.map((a) => a.id),
                            }))
                          }
                          className="text-[11px] font-black text-slate-700 hover:text-black underline"
                        >
                          {itemForm.addonIds.length === addonsList.length ? "Clear All" : "Select All"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowInlineAddonForm((v) => !v)}
                        className="px-2.5 py-1 rounded-lg bg-black text-[#E5A00D] font-black text-[10px] uppercase flex items-center gap-1"
                      >
                        <Plus size={12} /> Add More Add-on
                      </button>
                    </div>
                  </div>

                  {/* Inline Quick Add-on Creator */}
                  {showInlineAddonForm && (
                    <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                      <p className="text-[11px] font-black uppercase text-black">
                        New Add-on Item
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Name (e.g. Extra Chicken)"
                          value={inlineAddonForm.name}
                          onChange={(e) =>
                            setInlineAddonForm({ ...inlineAddonForm, name: e.target.value })
                          }
                          className="sm:col-span-2 p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-black outline-none focus:border-[#E5A00D]"
                        />
                        <input
                          type="number"
                          min="0"
                          placeholder="Price (₹)"
                          value={inlineAddonForm.price}
                          onChange={(e) =>
                            setInlineAddonForm({ ...inlineAddonForm, price: e.target.value })
                          }
                          className="p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-black outline-none focus:border-[#E5A00D]"
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-center">
                        <input
                          type="text"
                          placeholder="Protein (e.g. 15g)"
                          value={inlineAddonForm.protein}
                          onChange={(e) =>
                            setInlineAddonForm({ ...inlineAddonForm, protein: e.target.value })
                          }
                          className="p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-black outline-none focus:border-[#E5A00D]"
                        />
                        <label className="flex items-center gap-1.5 font-bold text-black cursor-pointer">
                          <input
                            type="checkbox"
                            checked={inlineAddonForm.isVeg}
                            onChange={(e) =>
                              setInlineAddonForm({ ...inlineAddonForm, isVeg: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-[#E5A00D]"
                          />
                          <span>Veg Add-on</span>
                        </label>
                        <button
                          type="button"
                          disabled={savingInlineAddon || !inlineAddonForm.name.trim()}
                          onClick={handleSaveInlineAddon}
                          className="px-3 py-1.5 rounded-lg bg-[#E5A00D] hover:bg-amber-500 text-black font-black text-[11px] disabled:opacity-50"
                        >
                          {savingInlineAddon ? "Saving..." : "Save & Attach"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Existing Add-ons Checklist */}
                  {addonsList.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                      {addonsList.map((addon) => {
                        const checked = itemForm.addonIds.includes(addon.id);
                        return (
                          <label
                            key={addon.id}
                            className={`p-2 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                              checked
                                ? "bg-white border-[#E5A00D] shadow-xs"
                                : "bg-white/60 border-slate-200 hover:bg-white"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setItemForm((prev) => ({
                                    ...prev,
                                    addonIds: checked
                                      ? prev.addonIds.filter((id) => id !== addon.id)
                                      : [...prev.addonIds, addon.id],
                                  }))
                                }
                                className="h-3.5 w-3.5 accent-[#E5A00D] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-bold text-black truncate">{addon.name}</p>
                                <p className="text-[10px] text-slate-500">
                                  {addon.isVeg ? "Veg" : "Non-Veg"}
                                  {addon.protein ? ` • +${addon.protein}` : ""}
                                </p>
                              </div>
                            </div>
                            <span className="font-black text-black shrink-0">
                              {addon.price > 0 ? `+₹${addon.price}` : "Free"}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-600 font-semibold italic">
                      No add-on items created yet. Click &quot;Add More Add-on&quot; above to create one!
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isVegCheck"
                    checked={itemForm.isVeg}
                    onChange={(e) => setItemForm({ ...itemForm, isVeg: e.target.checked })}
                    className="h-4 w-4 accent-[#E5A00D]"
                  />
                  <label htmlFor="isVegCheck" className="font-bold text-black">
                    Vegetarian Dish
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isAvailableCheck"
                    checked={itemForm.isAvailable}
                    onChange={(e) => setItemForm({ ...itemForm, isAvailable: e.target.checked })}
                    className="h-4 w-4 accent-[#E5A00D]"
                  />
                  <label htmlFor="isAvailableCheck" className="font-bold text-black">
                    Available in Catalog
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-black font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black rounded-xl shadow-sm"
                >
                  Save Dish Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════ */}
      {/* MODAL: CREATE CATEGORY                                       */}
      {/* ════════════════════════════════════════════════════════════ */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-slate-300 w-full max-w-sm rounded-2xl shadow-2xl p-6 space-y-4 relative text-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-black text-black">Add Food Category</h3>
              <button onClick={() => setShowCategoryModal(false)} className="text-slate-400 hover:text-black">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-black uppercase tracking-wider mb-1">
                  Category Name
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Protein Bowls, Biryani, Salads"
                  value={categoryNameInput}
                  onChange={(e) => setCategoryNameInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-black font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black rounded-xl shadow-sm"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════ */}
      {/* MODAL: CREATE / EDIT ADD-ON ITEM                             */}
      {/* ════════════════════════════════════════════════════════════ */}
      {showAddonModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-slate-300 w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 relative text-slate-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-black text-black">
                {addonForm.id ? "Edit Add-on Item" : "Add New Add-on Item"}
              </h3>
              <button onClick={() => setShowAddonModal(false)} className="text-slate-400 hover:text-black">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAddon} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Add-on Name
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Extra Grilled Chicken, Boiled Egg"
                    value={addonForm.name}
                    onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Price (₹)
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    placeholder="50"
                    value={addonForm.price}
                    onChange={(e) => setAddonForm({ ...addonForm, price: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Extra Protein (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 15g"
                    value={addonForm.protein}
                    onChange={(e) => setAddonForm({ ...addonForm, protein: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Calories (optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="120"
                    value={addonForm.calories}
                    onChange={(e) => setAddonForm({ ...addonForm, calories: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-black uppercase tracking-wider mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 100g tender char-grilled chicken breast"
                  value={addonForm.description}
                  onChange={(e) => setAddonForm({ ...addonForm, description: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-black outline-none focus:border-[#E5A00D]"
                />
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 font-bold text-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addonForm.isVeg}
                    onChange={(e) => setAddonForm({ ...addonForm, isVeg: e.target.checked })}
                    className="h-4 w-4 accent-[#E5A00D]"
                  />
                  <span>Vegetarian Add-on</span>
                </label>

                <label className="flex items-center gap-2 font-bold text-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addonForm.isAvailable}
                    onChange={(e) => setAddonForm({ ...addonForm, isAvailable: e.target.checked })}
                    className="h-4 w-4 accent-[#E5A00D]"
                  />
                  <span>Available</span>
                </label>
              </div>

              {/* Assign to Protine Bowl Dishes */}
              {addonCategoryDishes.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                  {!addonForm.id && (
                    <label className="flex items-center gap-2 font-black text-black cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addonForm.applyToAllCategoryItems}
                        onChange={(e) =>
                          setAddonForm({
                            ...addonForm,
                            applyToAllCategoryItems: e.target.checked,
                            foodItemIds: e.target.checked
                              ? addonCategoryDishes.map((d) => d.id)
                              : addonForm.foodItemIds,
                          })
                        }
                        className="h-4 w-4 accent-[#E5A00D]"
                      />
                      <span>
                        Enable for all {primaryAddonCategory?.name || "Protine Bowl"} dishes
                      </span>
                    </label>
                  )}

                  {(addonForm.id || !addonForm.applyToAllCategoryItems) && (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                      <p className="text-[11px] font-bold text-slate-600">
                        Select {primaryAddonCategory?.name || "Protine Bowl"} dishes for this add-on:
                      </p>
                      {addonCategoryDishes.map((dish) => {
                        const checked = addonForm.foodItemIds.includes(dish.id);
                        return (
                          <label
                            key={dish.id}
                            className="flex items-center gap-2 p-1.5 rounded-lg bg-white border border-slate-200 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setAddonForm((prev) => ({
                                  ...prev,
                                  foodItemIds: checked
                                    ? prev.foodItemIds.filter((id) => id !== dish.id)
                                    : [...prev.foodItemIds, dish.id],
                                }))
                              }
                              className="h-3.5 w-3.5 accent-[#E5A00D]"
                            />
                            <span className="font-bold text-black">{dish.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddonModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-black font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAddon}
                  className="px-5 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black rounded-xl shadow-sm disabled:opacity-50"
                >
                  {savingAddon ? "Saving..." : "Save Add-on"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════ */}
      {/* MODAL: CREATE / EDIT CUSTOMIZATION STEP                      */}
      {/* ════════════════════════════════════════════════════════════ */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-slate-300 w-full max-w-lg rounded-2xl shadow-2xl p-6 space-y-4 relative text-slate-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-black text-black">
                {customForm.id ? "Edit Customization Step" : "Add Customization Step"}
              </h3>
              <button onClick={() => setShowCustomModal(false)} className="text-slate-400 hover:text-black">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCustomGroup} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Step Title
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Choose Your Rice, Choose Your Sauce"
                    value={customForm.name}
                    onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Step Order
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={customForm.stepOrder}
                    onChange={(e) => setCustomForm({ ...customForm, stepOrder: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-bold text-black uppercase tracking-wider mb-1">
                    Selection Mode
                  </label>
                  <select
                    value={customForm.selectionType}
                    onChange={(e) =>
                      setCustomForm({
                        ...customForm,
                        selectionType: e.target.value === "MULTIPLE" ? "MULTIPLE" : "SINGLE",
                      })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-black outline-none focus:border-[#E5A00D]"
                  >
                    <option value="SINGLE">Single Choice (Radio)</option>
                    <option value="MULTIPLE">Multi-Select (Checkboxes)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-2 pt-4">
                  <label className="flex items-center gap-2 font-bold text-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customForm.isRequired}
                      onChange={(e) => setCustomForm({ ...customForm, isRequired: e.target.checked })}
                      className="h-4 w-4 accent-[#E5A00D]"
                    />
                    <span>Required Choice</span>
                  </label>
                  <label className="flex items-center gap-2 font-bold text-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customForm.isAvailable}
                      onChange={(e) => setCustomForm({ ...customForm, isAvailable: e.target.checked })}
                      className="h-4 w-4 accent-[#E5A00D]"
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>

              {/* Options List */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-black uppercase tracking-wider">
                    Customer Options
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomForm((prev) => ({
                        ...prev,
                        options: [
                          ...prev.options,
                          { id: `opt-${Date.now()}-${prev.options.length}`, name: "", price: 0, isVeg: true, isDefault: false },
                        ],
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-black text-[#E5A00D] font-black text-[10px] uppercase flex items-center gap-1"
                  >
                    <Plus size={12} /> Add Option
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {customForm.options.map((opt, idx) => (
                    <div
                      key={opt.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Option name (e.g. Brown Rice)"
                        value={opt.name}
                        onChange={(e) =>
                          setCustomForm((prev) => ({
                            ...prev,
                            options: prev.options.map((o, i) =>
                              i === idx ? { ...o, name: e.target.value } : o
                            ),
                          }))
                        }
                        className="col-span-5 p-2 bg-white border border-slate-200 rounded-lg font-bold text-black outline-none focus:border-[#E5A00D]"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="₹0"
                        value={opt.price}
                        onChange={(e) =>
                          setCustomForm((prev) => ({
                            ...prev,
                            options: prev.options.map((o, i) =>
                              i === idx ? { ...o, price: Number(e.target.value) || 0 } : o
                            ),
                          }))
                        }
                        className="col-span-2 p-2 bg-white border border-slate-200 rounded-lg font-bold text-black outline-none focus:border-[#E5A00D]"
                        title="Extra price (₹)"
                      />
                      <label className="col-span-2 flex items-center gap-1 font-bold text-[11px] text-black cursor-pointer">
                        <input
                          type="checkbox"
                          checked={opt.isVeg}
                          onChange={(e) =>
                            setCustomForm((prev) => ({
                              ...prev,
                              options: prev.options.map((o, i) =>
                                i === idx ? { ...o, isVeg: e.target.checked } : o
                              ),
                            }))
                          }
                          className="h-3.5 w-3.5 accent-[#E5A00D]"
                        />
                        <span>Veg</span>
                      </label>
                      <label className="col-span-2 flex items-center gap-1 font-bold text-[11px] text-black cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(opt.isDefault)}
                          onChange={(e) =>
                            setCustomForm((prev) => ({
                              ...prev,
                              options: prev.options.map((o, i) =>
                                i === idx ? { ...o, isDefault: e.target.checked } : o
                              ),
                            }))
                          }
                          className="h-3.5 w-3.5 accent-[#E5A00D]"
                        />
                        <span>Def</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomForm((prev) => ({
                            ...prev,
                            options: prev.options.filter((_, i) => i !== idx),
                          }))
                        }
                        disabled={customForm.options.length <= 1}
                        className="col-span-1 p-1 text-rose-500 hover:text-rose-700 disabled:opacity-30 flex justify-center"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-black font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCustom}
                  className="px-5 py-2 bg-black hover:bg-neutral-800 text-[#E5A00D] font-black rounded-xl shadow-sm disabled:opacity-50"
                >
                  {savingCustom ? "Saving..." : "Save Step"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
