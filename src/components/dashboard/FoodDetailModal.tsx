"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  AddonItem,
  CustomizationGroup,
  FoodVariant,
  SelectedAddon,
  SelectedCustomization,
} from "@/lib/addons";
import {
  X,
  Star,
  Heart,
  ShoppingBag,
  Flame,
  Dumbbell,
  Clock,
  Sparkles,
  CheckCircle2,
  ChefHat,
  Plus,
  Minus,
  UtensilsCrossed,
  Layers,
} from "lucide-react";

export interface FoodDetailItem {
  id: string;
  name: string;
  category: string;
  tag?: string;
  tagType?: "NON-VEG" | "ROYAL NON-VEG" | "CRAFT NON-VEG" | "PURE VEG" | string;
  rating?: number;
  specs?: string;
  calories?: string;
  protein?: string;
  description?: string;
  price: number;
  image?: string;
  allowAddons?: boolean;
  addons?: AddonItem[];
  customizations?: CustomizationGroup[];
  variants?: FoodVariant[];
}

interface FoodDetailModalProps {
  food: FoodDetailItem | null;
  isOpen: boolean;
  onClose: () => void;
  currentQuantity: number;
  onUpdateQuantity: (food: FoodDetailItem, delta: number) => void;
  onAddWithAddons?: (
    food: FoodDetailItem,
    selectedAddons: SelectedAddon[],
    quantity: number,
    selectedCustomizations?: SelectedCustomization[]
  ) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (foodId: string) => void;
  isKitchenClosed?: boolean;
  onOpenKitchenModal?: () => void;
}

export function FoodDetailModal({
  food,
  isOpen,
  onClose,
  currentQuantity,
  onUpdateQuantity,
  onAddWithAddons,
  isFavorite = false,
  onToggleFavorite,
  isKitchenClosed = false,
  onOpenKitchenModal,
}: FoodDetailModalProps) {
  const [addedToast, setAddedToast] = useState(false);
  const [fetchedAddons, setFetchedAddons] = useState<{
    allowAddons: boolean;
    addons: AddonItem[];
    customizations: CustomizationGroup[];
    variants: FoodVariant[];
  } | null>(null);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>({});
  const [customSelections, setCustomSelections] = useState<Record<string, string[]>>({});
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [modalBowlQty, setModalBowlQty] = useState(1);
  const [lastModalKey, setLastModalKey] = useState<string>("");

  const currentModalKey = isOpen && food ? `${food.id}:${isOpen}` : "";
  if (currentModalKey !== lastModalKey) {
    setLastModalKey(currentModalKey);
    setAddonQuantities({});
    setCustomSelections({});
    setSelectedVariantId("");
    setModalBowlQty(1);
    setFetchedAddons(null);
  }

  // Ensure add-ons, customizations & variants are loaded even if modal was opened from search/landing redirect
  useEffect(() => {
    if (!isOpen || !food) return;
    if (
      food.addons !== undefined &&
      food.allowAddons !== undefined &&
      food.customizations !== undefined &&
      food.variants !== undefined
    ) {
      return;
    }
    let cancelled = false;
    fetch(`/api/meals/${encodeURIComponent(food.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.meal) {
          setFetchedAddons({
            allowAddons: Boolean(data.meal.allowAddons),
            addons: Array.isArray(data.meal.addons) ? data.meal.addons : [],
            customizations: Array.isArray(data.meal.customizations)
              ? data.meal.customizations
              : [],
            variants: Array.isArray(data.meal.variants) ? data.meal.variants : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, food]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !food) return null;

  const isVeg =
    food.tagType === "PURE VEG" ||
    food.tag?.toLowerCase().includes("veg") ||
    food.category?.toLowerCase().includes("veg");

  const displayImage = food.image || "/chicken_dum_biryani.png";
  const displayRating = food.rating || 4.9;
  const displaySpecs = food.specs || "Handcrafted • Fresh Dum Prep";
  const displayCalories = food.calories || "550 kcal";
  const displayProtein = food.protein || "28g protein";

  const resolvedVariants = food.variants ?? fetchedAddons?.variants ?? [];
  const hasVariantsOption = resolvedVariants.length > 0;
  const activeVariant = hasVariantsOption
    ? resolvedVariants.find((v) => v.id === selectedVariantId) || resolvedVariants[0]
    : null;

  const resolvedAllowAddons = food.allowAddons ?? fetchedAddons?.allowAddons ?? false;
  const resolvedAddons = (food.addons ?? fetchedAddons?.addons ?? []).filter(
    (a) => a.isAvailable !== false
  );
  const resolvedCustomizations = (
    food.customizations ??
    fetchedAddons?.customizations ??
    []
  ).filter((g) => g.isAvailable !== false && g.options.length > 0);

  const hasCustomizationsOption = resolvedAllowAddons && resolvedCustomizations.length > 0;
  const hasAddonsOption =
    hasVariantsOption ||
    (resolvedAllowAddons && (resolvedAddons.length > 0 || resolvedCustomizations.length > 0));

  // Compute effective selections per customization group (with sensible defaults)
  const getGroupSelectedOptionIds = (group: CustomizationGroup): string[] => {
    if (customSelections[group.id] !== undefined) {
      return customSelections[group.id];
    }
    if (group.selectionType === "SINGLE") {
      // For Classical (non-veg) bowl on protein step, default to Chicken if present
      if (!isVeg && group.name.toLowerCase().includes("protein")) {
        const chickenOpt = group.options.find((o) =>
          o.name.toLowerCase().includes("chicken")
        );
        if (chickenOpt) return [chickenOpt.id];
      }
      const defOpt = group.options.find((o) => o.isDefault);
      if (defOpt) return [defOpt.id];
      if (group.isRequired && group.options[0]) return [group.options[0].id];
    }
    return [];
  };

  const selectedCustomizationsList: SelectedCustomization[] = [];
  if (activeVariant) {
    selectedCustomizationsList.push({
      groupId: "__portion__",
      groupName: "Portion",
      optionId: activeVariant.id,
      optionName: activeVariant.name,
      price: activeVariant.price - Number(food.price),
    });
  }
  for (const group of resolvedCustomizations) {
    const chosenIds = getGroupSelectedOptionIds(group);
    for (const opt of group.options) {
      if (chosenIds.includes(opt.id)) {
        selectedCustomizationsList.push({
          groupId: group.id,
          groupName: group.name,
          optionId: opt.id,
          optionName: opt.name,
          price: Number(opt.price) || 0,
        });
      }
    }
  }

  const toggleCustomOption = (group: CustomizationGroup, optionId: string) => {
    const current = getGroupSelectedOptionIds(group);
    if (group.selectionType === "SINGLE") {
      const next =
        current.includes(optionId) && !group.isRequired ? [] : [optionId];
      setCustomSelections((prev) => ({ ...prev, [group.id]: next }));
    } else {
      const next = current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      setCustomSelections((prev) => ({ ...prev, [group.id]: next }));
    }
  };

  const selectedAddonsList: SelectedAddon[] = resolvedAddons
    .filter((a) => (addonQuantities[a.id] || 0) > 0)
    .map((a) => ({
      id: a.id,
      name: a.name,
      price: Number(a.price) || 0,
      quantity: addonQuantities[a.id],
      isVeg: a.isVeg,
      protein: a.protein,
    }));

  const addonsUnitTotal =
    selectedAddonsList.reduce((sum, a) => sum + a.price * a.quantity, 0) +
    selectedCustomizationsList.reduce((sum, c) => sum + c.price, 0);
  const unitBowlPrice = Number(food.price) + addonsUnitTotal;

  const toggleAddon = (addonId: string) => {
    setAddonQuantities((prev) => {
      const current = prev[addonId] || 0;
      if (current > 0) {
        const next = { ...prev };
        delete next[addonId];
        return next;
      }
      return { ...prev, [addonId]: 1 };
    });
  };

  const changeAddonQty = (addonId: string, delta: number) => {
    setAddonQuantities((prev) => {
      const nextQty = Math.max(0, Math.min(10, (prev[addonId] || 0) + delta));
      const next = { ...prev };
      if (nextQty === 0) delete next[addonId];
      else next[addonId] = nextQty;
      return next;
    });
  };

  const handleAddOne = () => {
    if (isKitchenClosed) {
      if (onOpenKitchenModal) onOpenKitchenModal();
      return;
    }
    if (hasAddonsOption && onAddWithAddons) {
      onAddWithAddons(food, selectedAddonsList, modalBowlQty, selectedCustomizationsList);
      setAddedToast(true);
      setTimeout(() => setAddedToast(false), 1800);
      return;
    }
    onUpdateQuantity(food, 1);
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 1800);
  };

  const handleMinusOne = () => {
    if (hasAddonsOption) {
      setModalBowlQty((q) => Math.max(1, q - 1));
      return;
    }
    onUpdateQuantity(food, -1);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      {/* Backdrop click dismiss */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Modal Container */}
      <div
        className="relative z-10 w-full max-w-2xl bg-[#FFF8EE] rounded-3xl border-3 border-black shadow-[8px_8px_0px_#000000] overflow-hidden animate-in zoom-in-95 duration-200 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar with Close Button */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b-2 border-black">
          <div className="flex items-center gap-2">
            <span
              className={`h-3 w-3 rounded-full border-2 border-black ${
                isVeg ? "bg-emerald-500" : "bg-red-500"
              }`}
            />
            <span className="font-outfit font-black text-xs sm:text-sm uppercase tracking-wider text-black">
              {food.category || "Artisan Food Bowl"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onToggleFavorite && (
              <button
                onClick={() => onToggleFavorite(food.id)}
                className={`p-2 rounded-full border-2 border-black transition-all shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 ${
                  isFavorite
                    ? "bg-red-100 text-red-600"
                    : "bg-white text-zinc-400 hover:text-red-500"
                }`}
                title={isFavorite ? "Remove from favourites" : "Add to favourites"}
              >
                <Heart size={16} className={isFavorite ? "fill-red-600" : ""} />
              </button>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-full border-2 border-black bg-white hover:bg-black hover:text-white transition-all shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5"
              aria-label="Close dialog"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Main Visual & Key Badges */}
          <div className="relative h-56 sm:h-72 w-full rounded-2xl border-2 border-black overflow-hidden shadow-[4px_4px_0_#000] bg-zinc-100">
            <Image
              src={displayImage}
              alt={food.name}
              fill
              priority
              className="object-cover transition-transform duration-500 hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

            {/* Tag Badges Overlay */}
            <div className="absolute top-3 left-3 flex flex-wrap gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border border-black shadow-sm ${
                  isVeg ? "bg-emerald-500 text-white" : "bg-red-600 text-white"
                }`}
              >
                {isVeg ? "🌱 Pure Veg" : "🍖 Non-Veg Special"}
              </span>

              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-black text-[#E5A00D] border border-black shadow-sm flex items-center gap-1">
                <ChefHat size={12} />
                <span>Chef&apos;s Signature</span>
              </span>
            </div>

            {/* Bottom Floating Stats */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/80 backdrop-blur-md border border-white/20 text-xs font-black">
                <Star size={14} className="fill-amber-400 text-amber-400" />
                <span>{displayRating}</span>
                <span className="text-zinc-300 font-normal">• 1.2k+ ratings</span>
              </div>

              <span className="font-outfit text-xl sm:text-2xl font-black text-[#E5A00D] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                {resolvedVariants.length > 1
                  ? resolvedVariants.map((v) => `₹${v.price}`).join(" / ")
                  : `₹${food.price}`}
              </span>
            </div>
          </div>

          {/* Title and Pricing Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-black/10 pb-4">
            <div>
              <h3 className="font-outfit text-2xl sm:text-3xl font-black text-black leading-tight">
                {food.name}
              </h3>
              <p className="text-xs text-zinc-600 font-bold uppercase tracking-wider mt-1 flex items-center gap-1.5">
                <UtensilsCrossed size={13} className="text-[#E5A00D]" />
                <span>{displaySpecs}</span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[10px] text-zinc-500 uppercase font-black tracking-wider">
                  {activeVariant ? activeVariant.name : "Price per Bowl"}
                </p>
                <p className="font-outfit text-2xl font-black text-black">
                  ₹{activeVariant ? activeVariant.price : food.price}
                </p>
              </div>
            </div>
          </div>

          {/* Nutrition Highlights Grid */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3 rounded-2xl bg-white border-2 border-black shadow-[2px_2px_0_#000] text-center">
              <div className="flex items-center justify-center text-amber-500 mb-1">
                <Flame size={18} />
              </div>
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
                Calories
              </p>
              <p className="font-outfit font-black text-xs sm:text-sm text-black">
                {displayCalories}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-white border-2 border-black shadow-[2px_2px_0_#000] text-center">
              <div className="flex items-center justify-center text-emerald-600 mb-1">
                <Dumbbell size={18} />
              </div>
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
                Protein
              </p>
              <p className="font-outfit font-black text-xs sm:text-sm text-black">
                {displayProtein}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-white border-2 border-black shadow-[2px_2px_0_#000] text-center">
              <div className="flex items-center justify-center text-blue-500 mb-1">
                <Clock size={18} />
              </div>
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
                Prep Time
              </p>
              <p className="font-outfit font-black text-xs sm:text-sm text-black">
                15-25 Mins
              </p>
            </div>
          </div>

          {/* Full Description & Preparation Details */}
          <div className="p-4 rounded-2xl bg-white border-2 border-black shadow-[3px_3px_0_#000] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#E5A00D]">
              <Sparkles size={14} />
              <span>Chef&apos;s Description &amp; Recipe Notes</span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed font-medium">
              {food.description ||
                "Crafted fresh per order in authentic sealed terracotta handis & wood ovens with premium farm-sourced ingredients and aromatic artisanal spice blends."}
            </p>
          </div>

          {/* Half Plate / Full Plate Portion Selector */}
          {hasVariantsOption && (
            <div className="p-4 rounded-2xl bg-white border-2 border-black shadow-[3px_3px_0_#000] space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-black block">
                    Choose Plate Size
                  </span>
                  <p className="text-[11px] text-zinc-500 font-semibold">
                    Select Half Plate or Full Plate portion
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-black text-[#E5A00D] text-[10px] font-black uppercase">
                  Required
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {resolvedVariants.map((variant) => {
                  const isActive = activeVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        isActive
                          ? "bg-[#E5A00D] text-black border-black shadow-[3px_3px_0_#000]"
                          : "bg-[#FFF8EE]/60 text-zinc-700 border-zinc-200 hover:border-black"
                      }`}
                    >
                      <span className="font-outfit font-black text-xs sm:text-sm uppercase">
                        {variant.name}
                      </span>
                      <span className="font-outfit font-black text-sm sm:text-base text-black">
                        ₹{variant.price}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Build Your Own Bowl: Customization Steps */}
          {hasCustomizationsOption && (
            <div className="p-4 rounded-2xl bg-white border-2 border-black shadow-[3px_3px_0_#000] space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-black">
                    <ChefHat size={14} className="text-[#E5A00D]" />
                    <span>Build Your Own Bowl • Customization</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 font-semibold mt-0.5">
                    Choose your rice, protein, style, seasoning &amp; sauce
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-black text-[#E5A00D] text-[10px] font-black uppercase">
                  Included
                </span>
              </div>

              <div className="space-y-3">
                {resolvedCustomizations.map((group) => {
                  const chosenIds = getGroupSelectedOptionIds(group);
                  return (
                    <div key={group.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-black uppercase tracking-wide flex items-center gap-1.5">
                          <span className="h-4 w-4 rounded-full bg-[#E5A00D] border border-black text-[10px] font-black flex items-center justify-center">
                            {group.stepOrder}
                          </span>
                          {group.name}
                        </span>
                        <span className="text-[10px] font-bold text-zinc-500 uppercase">
                          {group.selectionType === "MULTIPLE"
                            ? "Pick any"
                            : group.isRequired
                              ? "Required"
                              : "Optional"}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {group.options.map((opt) => {
                          const active = chosenIds.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => toggleCustomOption(group, opt.id)}
                              className={`px-3 py-1.5 rounded-xl border-2 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                active
                                  ? "bg-[#E5A00D] text-black border-black shadow-[2px_2px_0_#000]"
                                  : "bg-[#FFF8EE]/60 text-zinc-700 border-zinc-200 hover:border-black"
                              }`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  opt.isVeg === false ? "bg-red-600" : "bg-emerald-600"
                                }`}
                              />
                              <span>{opt.name}</span>
                              {opt.price > 0 && (
                                <span className="font-black text-[10px]">+₹{opt.price}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Protine Bowl Add-ons Customization Section */}
          {resolvedAllowAddons && resolvedAddons.length > 0 && (
            <div className="p-4 rounded-2xl bg-white border-2 border-black shadow-[3px_3px_0_#000] space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-black">
                    <Layers size={14} className="text-[#E5A00D]" />
                    <span>Customize with Add-ons</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 font-semibold mt-0.5">
                    Boost your {food.category} with extra protein &amp; toppings
                  </p>
                </div>
                {selectedAddonsList.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E5A00D] text-black border border-black text-[10px] font-black uppercase">
                    {selectedAddonsList.length} Selected (+₹{addonsUnitTotal})
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {resolvedAddons.map((addon) => {
                  const addonQty = addonQuantities[addon.id] || 0;
                  const isSelected = addonQty > 0;
                  return (
                    <div
                      key={addon.id}
                      onClick={() => toggleAddon(addon.id)}
                      className={`p-3 rounded-xl border-2 cursor-pointer flex items-center justify-between gap-3 transition-all ${
                        isSelected
                          ? "bg-[#FFF8EE] border-black shadow-[2px_2px_0_#000]"
                          : "bg-zinc-50/70 border-zinc-200 hover:border-black/40"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-1 h-3 w-3 rounded-sm border flex items-center justify-center shrink-0 ${
                            addon.isVeg ? "border-emerald-600" : "border-red-600"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              addon.isVeg ? "bg-emerald-600" : "bg-red-600"
                            }`}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-xs sm:text-sm text-black truncate">
                            {addon.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-zinc-500">
                            {addon.protein && (
                              <span className="text-emerald-700 font-bold">
                                +{addon.protein} protein
                              </span>
                            )}
                            {addon.calories ? <span>{addon.calories} kcal</span> : null}
                            {addon.description && (
                              <span className="truncate">{addon.description}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="font-outfit font-black text-xs text-black">
                          {addon.price > 0 ? `+₹${addon.price}` : "Free"}
                        </span>

                        {isSelected ? (
                          <div className="flex items-center gap-1 bg-white border-2 border-black rounded-lg px-1 py-0.5">
                            <button
                              type="button"
                              onClick={() => changeAddonQty(addon.id, -1)}
                              className="h-5 w-5 rounded bg-zinc-100 hover:bg-black hover:text-white flex items-center justify-center text-black font-black text-xs"
                              aria-label="Decrease add-on quantity"
                            >
                              <Minus size={11} />
                            </button>
                            <span className="font-outfit font-black text-xs text-black min-w-[14px] text-center">
                              {addonQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeAddonQty(addon.id, 1)}
                              className="h-5 w-5 rounded bg-[#E5A00D] hover:bg-black hover:text-[#E5A00D] flex items-center justify-center text-black font-black text-xs"
                              aria-label="Increase add-on quantity"
                            >
                              <Plus size={11} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleAddon(addon.id)}
                            className="px-2.5 py-1 rounded-lg bg-white border-2 border-black hover:bg-[#E5A00D] text-black font-black text-[10px] uppercase tracking-wider transition-colors"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Kitchen Status Notice (if offline) */}
          {isKitchenClosed && (
            <div className="p-3 rounded-xl bg-red-100 border-2 border-red-400 text-red-800 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
                <span>Kitchen is currently closed / offline for new orders.</span>
              </div>
              {onOpenKitchenModal && (
                <button
                  onClick={onOpenKitchenModal}
                  className="underline uppercase tracking-wider font-black text-[11px]"
                >
                  View Hours
                </button>
              )}
            </div>
          )}

          {/* Toast Notification when Added */}
          {addedToast && (
            <div className="p-2.5 rounded-xl bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 border-2 border-black shadow-[3px_3px_0_#000] animate-in slide-in-from-bottom-2 duration-150">
              <CheckCircle2 size={16} />
              <span>Added to your bowl cart!</span>
            </div>
          )}

          {/* Action Footer: Quantity & Add to Cart */}
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
            {/* Quantity Controller */}
            <div className="flex items-center justify-between w-full sm:w-auto gap-3 bg-white border-2 border-black rounded-2xl px-4 py-2.5 shadow-[3px_3px_0_#000]">
              <span className="text-xs font-black uppercase tracking-wider text-zinc-500">
                Quantity
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleMinusOne}
                  disabled={hasAddonsOption ? modalBowlQty <= 1 : currentQuantity <= 0}
                  className="h-8 w-8 rounded-xl bg-[#FFF8EE] border-2 border-black flex items-center justify-center text-black font-black hover:bg-black hover:text-white transition-colors disabled:opacity-40 disabled:hover:bg-[#FFF8EE] disabled:hover:text-black"
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="font-outfit font-black text-base text-black min-w-[20px] text-center">
                  {hasAddonsOption ? modalBowlQty : currentQuantity}
                </span>
                <button
                  onClick={() => {
                    if (hasAddonsOption) {
                      setModalBowlQty((q) => q + 1);
                    } else {
                      handleAddOne();
                    }
                  }}
                  className="h-8 w-8 rounded-xl bg-[#E5A00D] border-2 border-black flex items-center justify-center text-black font-black hover:bg-black hover:text-[#E5A00D] transition-colors shadow-sm"
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Add / Update Cart CTA Button */}
            <button
              onClick={handleAddOne}
              className="w-full sm:flex-1 py-3.5 px-6 rounded-2xl border-2 border-black bg-[#E5A00D] hover:bg-black text-black hover:text-[#E5A00D] font-outfit font-black text-sm uppercase tracking-wider shadow-[4px_4px_0_#000] hover:shadow-none hover:translate-x-0.5 hover:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag size={18} />
              <span>
                {hasAddonsOption
                  ? `Add To Bowl • ₹${unitBowlPrice * modalBowlQty}`
                  : currentQuantity > 0
                    ? `Update Bowl (₹${food.price * Math.max(1, currentQuantity)})`
                    : `Add To Bowl • ₹${food.price}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
