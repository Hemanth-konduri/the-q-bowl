"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Search,
  Bell,
  User,
  LogOut,
  UtensilsCrossed,
  Package,
  CheckCircle2,
  ChevronRight,
  X,
  Loader2,
  Sparkles,
  ShoppingBag,
  ShoppingCart,
  MapPin,
  CreditCard,
  Landmark,
  QrCode,
  Smartphone,
  Banknote,
  ShieldCheck,
  ShieldAlert,
  Tag,
  FileText,
  RotateCcw,
} from "lucide-react";
import { AddressModal, AddressItem } from "./AddressModal";
import {
  SelectedAddon,
  SelectedCustomization,
  formatAddonsSummary,
  formatCustomizationsSummary,
} from "@/lib/addons";
import { formatOrderId } from "@/lib/utils/orderIdFormatter";
import { openRazorpayModal } from "@/lib/razorpay-client";

interface CustomerUser {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  avatarUrl?: string | null;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  time: string;
  isRead: boolean;
  actionUrl?: string;
}

interface SearchResult {
  meals: Array<{
    id: string;
    name: string;
    price: number;
    isVeg: boolean;
    description?: string | null;
  }>;
  orders: Array<{
    id: string;
    total: number;
    status: string;
    createdAt: string;
  }>;
}

export function CustomerNavbar() {
  const router = useRouter();

  // User State
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Notification State
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  // Monitor page scroll to give navbar distinct visibility and backdrop
  useEffect(() => {
    function handleScroll() {
      setIsScrolled(window.scrollY > 15);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Fetch user profile on mount
  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch("/api/user/profile");
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
          }
        }
      } catch (err) {
        console.error("Failed to load customer profile:", err);
      }
    }
    loadUser();
  }, []);

  // Helper to read local viewed IDs
  const getViewedNotificationIds = (): string[] => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem("qbowl_viewed_notif_ids");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  };

  // Helper to save local viewed IDs
  const addViewedNotificationId = (id: string) => {
    if (typeof window === "undefined") return;
    try {
      const current = getViewedNotificationIds();
      if (!current.includes(id)) {
        const updated = [...current, id];
        localStorage.setItem("qbowl_viewed_notif_ids", JSON.stringify(updated));
      }
    } catch {
      // Ignore
    }
  };

  // Fetch notifications
  async function loadNotifications() {
    setLoadingNotifs(true);
    try {
      const res = await fetch("/api/user/notifications");
      if (res.ok) {
        const data = await res.json();
        const rawNotifs: NotificationItem[] = data.notifications || [];
        const viewedIds = getViewedNotificationIds();

        // Mark items as read if in DB or in local storage
        const processed = rawNotifs.map((n) => ({
          ...n,
          isRead: n.isRead || viewedIds.includes(n.id),
        }));

        const unread = processed.filter((n) => !n.isRead).length;
        setNotifications(processed);
        setUnreadCount(unread);
      }
    } catch (err) {
      console.error("Failed to load notifications:", err);
    } finally {
      setLoadingNotifs(false);
    }
  }

  // Handle single notification click: mark as read and optionally navigate
  const handleNotificationClick = async (notif: NotificationItem) => {
    if (!notif.isRead) {
      // Optimistically update UI
      addViewedNotificationId(notif.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      // Sync with backend
      try {
        await fetch("/api/user/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId: notif.id }),
        });
      } catch {
        // Silently handled
      }
    }

    if (notif.actionUrl) {
      setNotifOpen(false);
      router.push(notif.actionUrl);
    }
  };

  // Mark all notifications as read
  const handleMarkAllAsRead = () => {
    notifications.forEach((n) => addViewedNotificationId(n.id));
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  // Load initial notification count
  useEffect(() => {
    loadNotifications();
  }, []);

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      setSearchOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/user/search?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results || { meals: [], orders: [] });
          setSearchOpen(true);
        }
      } catch (err) {
        console.error("Search error:", err);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Cart State
  const [cartOpen, setCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [cartItemsList, setCartItemsList] = useState<
    Array<{
      id: string;
      foodItemId?: string;
      name: string;
      basePrice?: number;
      price: number;
      addons?: SelectedAddon[];
      customizations?: SelectedCustomization[];
      addonsSignature?: string;
      image?: string;
      specs?: string;
      quantity: number;
    }>
  >([]);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderSuccessMsg, setOrderSuccessMsg] = useState<string | null>(null);

  // Sync cart count & cart items from localStorage & custom event
  useEffect(() => {
    function syncCart() {
      try {
        const savedCount = localStorage.getItem("qbowl_cart_count");
        if (savedCount !== null) {
          setCartCount(Number(savedCount));
        } else {
          setCartCount(0);
        }

        const detailsStr = localStorage.getItem("qbowl_cart_details");
        if (detailsStr) {
          const detailsMap = JSON.parse(detailsStr);
          setCartItemsList(Object.values(detailsMap));
        } else {
          setCartItemsList([]);
        }
      } catch (err) {
        console.error("Failed to read cart data from localStorage:", err);
      }
    }
    syncCart();

    window.addEventListener("qbowl-cart-updated", syncCart);
    return () => window.removeEventListener("qbowl-cart-updated", syncCart);
  }, []);

  function handleNavbarQtyChange(item: any, delta: number) {
    try {
      const detailsStr = localStorage.getItem("qbowl_cart_details");
      const detailsMap: Record<string, any> = detailsStr ? JSON.parse(detailsStr) : {};

      const currentQty = detailsMap[item.id]?.quantity || item.quantity || 0;
      const nextQty = Math.max(0, currentQty + delta);

      const itemsStr = localStorage.getItem("qbowl_cart_items");
      const itemsMap: Record<string, number> = itemsStr ? JSON.parse(itemsStr) : {};

      if (nextQty === 0) {
        delete detailsMap[item.id];
        delete itemsMap[item.id];
      } else {
        detailsMap[item.id] = { ...item, quantity: nextQty };
        itemsMap[item.id] = nextQty;
      }

      const totalCount = Object.values(itemsMap).reduce((a, b) => a + b, 0);

      localStorage.setItem("qbowl_cart_details", JSON.stringify(detailsMap));
      localStorage.setItem("qbowl_cart_items", JSON.stringify(itemsMap));
      localStorage.setItem("qbowl_cart_count", String(totalCount));

      setCartCount(totalCount);
      setCartItemsList(Object.values(detailsMap));

      window.dispatchEvent(new Event("qbowl-cart-updated"));

      fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          foodItemId: item.foodItemId || String(item.id).split("__")[0],
          quantity: nextQty,
          addons: item.addons || [],
          customizations: item.customizations || [],
        }),
      }).catch((e) => console.error("Cart API update error:", e));
    } catch (e) {
      console.error("Navbar qty change error:", e);
    }
  }

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<"UPI" | "CARD" | "NETBANKING" | "COD">("UPI");
  const [paymentErrorMsg, setPaymentErrorMsg] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  // Address modal state during checkout
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [checkoutPending, setCheckoutPending] = useState(false);

  // Kitchen operational state
  const [kitchenClosed, setKitchenClosed] = useState(false);

  useEffect(() => {
    async function checkKitchenStatus() {
      try {
        const res = await fetch(`/api/kitchen/status?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const status = data.settings?.kitchenStatus || data.kitchenStatus || "OPEN";
          const isPaused = Boolean(data.settings?.isOrderingPaused ?? data.isOrderingPaused);
          const isClosed = (typeof data.isOpenNow === "boolean") ? !data.isOpenNow : (status !== "OPEN" || isPaused);
          setKitchenClosed(isClosed);
        }
      } catch (err) { }
    }
    checkKitchenStatus();
    const interval = setInterval(checkKitchenStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  // Listen for open-cart event
  useEffect(() => {
    function handleOpenCart() {
      setCartOpen(true);
      setProfileOpen(false);
      setNotifOpen(false);
      setSearchOpen(false);
    }
    window.addEventListener("qbowl-open-cart", handleOpenCart);
    return () => window.removeEventListener("qbowl-open-cart", handleOpenCart);
  }, []);

  async function handleCheckout(overrideAddressId?: string) {
    if (cartItemsList.length === 0) return;
    if (isSubmittingRef.current || isPlacingOrder) return;
    isSubmittingRef.current = true;
    setIsPlacingOrder(true);
    setOrderSuccessMsg(null);
    setPaymentErrorMsg(null);

    try {
      // First ensure user has an active session
      const userRes = await fetch("/api/auth/me");
      if (!userRes.ok) {
        isSubmittingRef.current = false;
        alert("Please log in to complete your order.");
        router.push("/login");
        return;
      }

      // Check user addresses
      const addrRes = await fetch("/api/user/addresses");
      let targetAddressId = overrideAddressId;

      if (addrRes.ok) {
        const addrData = await addrRes.json();
        const userAddrs: AddressItem[] = addrData.addresses || [];
        if (userAddrs.length === 0 && !targetAddressId) {
          // Open Address Modal to add first address
          setIsPlacingOrder(false);
          setCheckoutPending(true);
          setAddressModalOpen(true);
          return;
        } else if (!targetAddressId && userAddrs.length > 0) {
          const def = userAddrs.find((a) => a.isDefault) || userAddrs[0];
          targetAddressId = def.id;
        }
      }

      const cartItemsPayload = cartItemsList.map((item) => ({
        id: item.foodItemId || String(item.id).split("__")[0],
        quantity: item.quantity,
        price: item.price,
        addons: (item.addons || []).map((a) => ({
          id: a.id,
          quantity: a.quantity || 1,
        })),
        customizations: (item.customizations || []).map((c) => ({
          groupId: c.groupId,
          optionId: c.optionId,
        })),
      }));

      // ==========================================
      // FLOW 1: CASH ON DELIVERY (COD)
      // ==========================================
      if (selectedPaymentMethod === "COD") {
        const payload = {
          addressId: targetAddressId,
          paymentMethod: "COD",
          notes: "Placed via Customer Dashboard Cart (Cash on Delivery)",
          items: cartItemsPayload,
        };

        const res = await fetch("/api/user/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          handleOrderSuccess(data.orderId);
        } else if (data.code === "NO_ADDRESS") {
          setCheckoutPending(true);
          setAddressModalOpen(true);
        } else {
          setPaymentErrorMsg(data.error || "Unable to place order. Please check delivery address.");
        }
        return;
      }

      // ==========================================
      // FLOW 2: RAZORPAY ONLINE (UPI / CARD / NETBANKING)
      // ==========================================
      const createOrderRes = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "ORDER",
          addressId: targetAddressId,
          notes: `Food Order via ${selectedPaymentMethod}`,
          items: cartItemsPayload,
        }),
      });

      const createOrderData = await createOrderRes.json();
      if (!createOrderRes.ok || !createOrderData.success) {
        if (createOrderData.error?.includes("delivery zone")) {
          setPaymentErrorMsg(createOrderData.error);
        } else {
          setPaymentErrorMsg(createOrderData.error || "Unable to initialize Razorpay checkout. Please try again.");
        }
        setIsPlacingOrder(false);
        return;
      }

      // Open Razorpay Modal with preselected method (UPI, CARD, or NETBANKING)
      await openRazorpayModal({
        keyId: createOrderData.keyId,
        razorpayOrderId: createOrderData.razorpayOrderId,
        amount: createOrderData.amount,
        currency: createOrderData.currency || "INR",
        name: "The Q Bowl",
        description: "Fresh Food Bowl Delivery Order",
        preferredMethod: selectedPaymentMethod.toLowerCase(),
        userName: createOrderData.customer?.name || user?.name || "",
        userEmail: createOrderData.customer?.email || user?.email || "",
        userPhone: createOrderData.customer?.phone || user?.phone || "",
        onSuccess: (verifyResult) => {
          isSubmittingRef.current = false;
          const finalOrderId = verifyResult.orderId || createOrderData.orderId;
          handleOrderSuccess(finalOrderId);
        },
        onError: (errMsg) => {
          isSubmittingRef.current = false;
          setIsPlacingOrder(false);
          setPaymentErrorMsg(errMsg || "Payment was not completed.");
        },
      });

    } catch (err: any) {
      isSubmittingRef.current = false;
      console.error("Checkout error:", err);
      setPaymentErrorMsg(err?.message || "Order could not be processed. Please try again.");
      setIsPlacingOrder(false);
    }
  }

  function handleOrderSuccess(orderId: string) {
    setIsPlacingOrder(false);
    setPaymentErrorMsg(null);
    setOrderSuccessMsg(`Order ${formatOrderId(orderId)} Placed! Awaiting Kitchen Acceptance`);

    // Clear cart
    localStorage.removeItem("qbowl_cart_items");
    localStorage.removeItem("qbowl_cart_details");
    localStorage.setItem("qbowl_cart_count", "0");
    setCartCount(0);
    setCartItemsList([]);
    window.dispatchEvent(new Event("qbowl-cart-updated"));
    window.dispatchEvent(new Event("qbowl-order-placed"));

    setTimeout(() => {
      setCartOpen(false);
      setOrderSuccessMsg(null);
      // Redirect to active order live tracking section
      window.location.hash = "active-order";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }, 1200);
  }

  // Calculate cart subtotal
  const cartSubtotal = cartItemsList.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // Click outside to close dropdowns
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setNotifOpen(false);
        setSearchOpen(false);
        setCartOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      // Clear cookie on client side as well for immediate effect across paths
      document.cookie = "session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0";
      // Perform full page redirect to completely purge all memory state and react cache
      window.location.replace("/login");
    }
  }

  function handleSelectMeal(meal: any) {
    setSearchOpen(false);
    const isDashboard = typeof window !== "undefined" && (window.location.pathname === "/dashboard" || window.location.pathname.startsWith("/dashboard"));

    let fallbackImg = meal.imageUrl;
    if (!fallbackImg || fallbackImg === "") {
      if (meal.name?.toLowerCase().includes("biryani")) fallbackImg = "/biryani_handi_slider.jpg";
      else if (meal.name?.toLowerCase().includes("burger")) fallbackImg = "/truffle_burger.jpg";
      else if (meal.name?.toLowerCase().includes("pizza")) fallbackImg = "/margherita_pizza.jpg";
      else if (meal.isVeg) fallbackImg = "/paneer_bowl_new.png";
      else fallbackImg = "/chicken_dum_biryani.png";
    }

    const fullMealData = {
      id: meal.id,
      name: meal.name,
      category: meal.categoryName || (meal.isVeg ? "Veg Delights" : "Artisan Non-Veg"),
      tag: meal.isVeg ? "PURE VEG" : "NON-VEG",
      tagType: meal.isVeg ? "PURE VEG" : "NON-VEG",
      rating: meal.rating ? Number(meal.rating) : 4.9,
      specs: meal.mealType ? `${meal.mealType} • Fresh Prep` : "Kitchen Special • Slow Dum",
      calories: meal.calories ? `${meal.calories} kcal` : "580 kcal",
      protein: meal.protein || "30g protein",
      description: meal.description || "Crafted fresh per order in authentic sealed terracotta handis & wood ovens.",
      price: Number(meal.price),
      image: fallbackImg,
    };

    if (isDashboard) {
      window.dispatchEvent(
        new CustomEvent("qbowl-select-meal", {
          detail: {
            mealId: meal.id,
            mealData: fullMealData,
          },
        })
      );
    } else {
      try {
        sessionStorage.setItem("qbowl_selected_meal", JSON.stringify(fullMealData));
      } catch (e) {
        console.error("Storage error:", e);
      }
      router.push(`/dashboard#meal-${meal.id}`);
    }
  }

  function handleSelectOrder(ord: { id: string; status: string }) {
    setSearchOpen(false);
    const isDashboard = typeof window !== "undefined" && (window.location.pathname === "/dashboard" || window.location.pathname.startsWith("/dashboard"));
    const isCompleted = ord.status === "DELIVERED" || ord.status === "CANCELLED";
    const targetHash = isCompleted ? "history" : "active-order";

    if (isDashboard) {
      window.location.hash = targetHash;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      setTimeout(() => {
        const targetEl = document.getElementById(targetHash);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
    } else {
      router.push(`/dashboard#${targetHash}`);
    }
  }

  const initials = user?.name
    ? user.name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
    : user?.email
      ? user.email.slice(0, 2).toUpperCase()
      : "QB";

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${isScrolled
        ? "bg-[#f5e3cd]/95 backdrop-blur-md py-3 shadow-[0_4px_20px_rgba(0,0,0,0.08)] border-b-2 border-black/10"
        : "bg-transparent py-4 border-b-2 border-transparent"
        }`}
      ref={containerRef}
    >
      <div className="w-full px-4 sm:px-8 lg:px-12 flex items-center justify-between gap-4 sm:gap-8">

        {/* 1. Website Logo (Left - Matching Landing Page) */}
        <Link
          href="/"
          className="flex items-center gap-2.5 sm:gap-3 shrink-0 group transition-transform duration-300 hover:scale-105"
        >
          <div className="p-1 rounded-xl border-2 bg-[#FFF8EE] border-black shadow-[2px_2px_0px_#000000]">
            <Image
              src="/the_q_bowl_logo.png"
              alt="The Q Bowl Logo"
              width={48}
              height={48}
              priority
              className="w-7 h-7 sm:w-9 sm:h-9 object-contain rounded-lg"
            />
          </div>
          <span className="font-outfit text-2xl sm:text-4xl font-black uppercase tracking-wider text-black text-stroke-small">
            The Q BOWL
          </span>
        </Link>

        {/* 2. Middle Search Bar */}
        <div className="relative flex-1 max-w-xl lg:max-w-2xl mx-auto hidden sm:block">
          <div className="flex items-center gap-3 rounded-full border-2 border-black bg-white px-5 py-2.5 shadow-[2px_2px_0px_#000000] focus-within:shadow-[4px_4px_0px_#000000] focus-within:border-black transition-all">
            {isSearching ? (
              <Loader2 size={18} className="text-[#E5A00D] animate-spin shrink-0" />
            ) : (
              <Search size={18} className="text-black/60 shrink-0" />
            )}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (searchResults?.meals && searchResults.meals.length > 0) {
                    handleSelectMeal(searchResults.meals[0]);
                  } else if (searchResults?.orders && searchResults.orders.length > 0) {
                    handleSelectOrder(searchResults.orders[0]);
                  } else {
                    setSearchOpen(false);
                    const isDashboard = typeof window !== "undefined" && (window.location.pathname === "/dashboard" || window.location.pathname.startsWith("/dashboard"));
                    if (isDashboard) {
                      const menuSection = document.getElementById("menu-section");
                      if (menuSection) {
                        menuSection.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    } else {
                      router.push("/dashboard#menu-section");
                    }
                  }
                }
              }}
              placeholder="Search bowls, meals, orders..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400 text-black font-semibold"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSearchResults(null);
                  setSearchOpen(false);
                }}
                className="text-zinc-400 hover:text-black p-0.5 rounded-full hover:bg-zinc-100 transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Search Results Popover */}
          {searchOpen && searchResults && (
            <div className="absolute top-full left-0 right-0 mt-3 bg-white border-2 border-black rounded-2xl shadow-[6px_6px_0px_#000000] p-3 z-50 animate-in fade-in zoom-in-95 duration-150 max-h-96 overflow-y-auto space-y-3">
              {/* Food & Bowls */}
              {searchResults.meals.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-2 mb-1.5 text-xs font-black uppercase tracking-wider text-[#E5A00D]">
                    <UtensilsCrossed size={14} />
                    <span>Bowls &amp; Meals ({searchResults.meals.length})</span>
                  </div>
                  <div className="space-y-1">
                    {searchResults.meals.map((meal) => (
                      <div
                        key={meal.id}
                        className="flex items-center justify-between p-2.5 hover:bg-[#FFF8EE] rounded-xl border border-transparent hover:border-black/10 transition-colors group cursor-pointer"
                        onClick={() => handleSelectMeal(meal)}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${meal.isVeg ? "bg-emerald-500" : "bg-red-500"
                              }`}
                            title={meal.isVeg ? "Veg" : "Non-Veg"}
                          />
                          <div>
                            <p className="text-sm font-bold text-black group-hover:text-[#E5A00D] transition-colors">
                              {meal.name}
                            </p>
                            {meal.description && (
                              <p className="text-xs text-zinc-500 line-clamp-1">
                                {meal.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="text-xs font-black text-black bg-[#FFF8EE] px-2 py-1 rounded-lg border border-black/10">
                          ₹{meal.price}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Orders */}
              {searchResults.orders.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-2 mb-1.5 text-xs font-black uppercase tracking-wider text-black/60">
                    <Package size={14} />
                    <span>Your Orders ({searchResults.orders.length})</span>
                  </div>
                  <div className="space-y-1">
                    {searchResults.orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between p-2.5 hover:bg-[#FFF8EE] rounded-xl border border-transparent hover:border-black/10 transition-colors group cursor-pointer"
                        onClick={() => handleSelectOrder(ord)}
                      >
                        <div className="flex items-center gap-2.5">
                          <ShoppingBag size={16} className="text-[#E5A00D]" />
                          <div>
                            <p className="text-xs font-mono font-bold text-black">
                              {formatOrderId(ord.id)}
                            </p>
                            <p className="text-[11px] text-zinc-500 capitalize">
                              Status: {ord.status.toLowerCase().replace(/_/g, " ")}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-black">₹{ord.total}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Empty State */}
              {searchResults.meals.length === 0 && searchResults.orders.length === 0 && (
                <div className="text-center py-6 text-xs text-zinc-500 font-semibold">
                  No meals or orders found for &quot;{searchQuery}&quot;.
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3 & 4. Right Actions: Search (Mobile) + Bell + Cart + Profile (Desktop only) */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">

          {/* Mobile Search Icon (Naked small icon on phone, hidden on desktop) */}
          <div className="sm:hidden relative">
            <button
              onClick={() => {
                setSearchOpen(!searchOpen);
                setNotifOpen(false);
                setCartOpen(false);
                setProfileOpen(false);
              }}
              className="p-1.5 text-black hover:text-[#E5A00D] transition-colors"
              aria-label="Search bowls"
              title="Search"
            >
              <Search size={18} className="stroke-[2.2]" />
            </button>
          </div>

          {/* 3. Bell Icon (Notifications) - Naked small on phone, bordered circle on desktop */}
          <div className="relative">
            <button
              onClick={() => {
                setNotifOpen(!notifOpen);
                setProfileOpen(false);
                setSearchOpen(false);
                setCartOpen(false);
              }}
              className={`relative p-1.5 sm:p-2.5 rounded-full sm:border-2 sm:border-black transition-all sm:bg-white sm:shadow-[2px_2px_0px_#000000] sm:hover:shadow-[3px_3px_0px_#000000] sm:hover:bg-[#FFF8EE] active:scale-95 ${notifOpen ? "text-[#E5A00D] sm:text-black sm:bg-[#E5A00D]" : "text-black"
                }`}
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={18} className="stroke-[2.2] sm:stroke-2" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 sm:-top-1 -right-0.5 sm:-right-1 h-3.5 min-w-[14px] sm:h-5 sm:min-w-[20px] px-0.5 sm:px-1 bg-[#E5A00D] text-black font-black text-[8px] sm:text-[10px] rounded-full flex items-center justify-center border border-black sm:border-2 sm:border-black animate-pulse shadow-sm">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notifications Popover */}
            {notifOpen && (
              <div className="absolute right-0 mt-3 w-[calc(100vw-24px)] max-w-sm sm:w-96 bg-white border-2 border-black rounded-2xl shadow-[6px_6px_0px_#000000] p-4 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3">
                <div className="flex items-center justify-between border-b-2 border-black/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Bell size={16} className="text-[#E5A00D]" />
                    <h4 className="font-outfit font-black text-sm uppercase tracking-wider text-black">
                      Notifications
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <span className="text-[10px] font-black bg-[#E5A00D] text-black px-2 py-0.5 rounded-full border border-black">
                        {unreadCount} New
                      </span>
                    )}
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllAsRead}
                        className="text-[10px] font-bold text-zinc-600 hover:text-black underline cursor-pointer"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                </div>

                {loadingNotifs ? (
                  <div className="flex justify-center py-8 text-[#E5A00D]">
                    <Loader2 size={24} className="animate-spin" />
                  </div>
                ) : notifications.length > 0 ? (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className={`p-3 rounded-xl border flex items-start gap-3 text-xs transition-all cursor-pointer ${
                          !n.isRead
                            ? "bg-[#FFF8EE] border-black/30 shadow-[2px_2px_0px_#000] ring-1 ring-black/10"
                            : "bg-white border-zinc-200 text-zinc-600 opacity-80 hover:opacity-100 hover:border-black/20"
                        }`}
                      >
                        <div
                          className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border border-black font-bold ${
                            !n.isRead ? "bg-[#E5A00D] text-black" : "bg-zinc-100 text-zinc-600"
                          }`}
                        >
                          <Sparkles size={14} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className={`text-xs truncate ${!n.isRead ? "font-black text-black" : "font-semibold text-zinc-700"}`}>
                              {n.title}
                            </p>
                            <span className="text-[10px] font-medium text-zinc-400 shrink-0">{n.time}</span>
                          </div>
                          <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">{n.body}</p>
                          {!n.isRead && (
                            <div className="flex items-center gap-1 mt-1 text-[10px] font-black text-[#B47B00]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#E5A00D]" />
                              <span>Click to view</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-xs text-zinc-500 font-semibold">
                    You are all caught up! No new alerts.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3.5 Cart Icon Button - Naked small on phone, bordered circle on desktop */}
          <div className="relative">
            <button
              onClick={() => {
                setCartOpen(!cartOpen);
                setNotifOpen(false);
                setProfileOpen(false);
                setSearchOpen(false);
              }}
              className={`relative p-1.5 sm:p-2.5 rounded-full sm:border-2 sm:border-black transition-all sm:bg-white sm:shadow-[2px_2px_0px_#000000] sm:hover:shadow-[3px_3px_0px_#000000] sm:hover:bg-[#FFF8EE] active:scale-95 ${cartOpen ? "text-[#E5A00D] sm:text-black sm:bg-[#E5A00D]" : "text-black"
                }`}
              aria-label="View Shopping Cart"
              title="Your Food Bowl Cart"
            >
              <ShoppingCart size={18} className="stroke-[2.2] sm:stroke-2" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 sm:-top-1 -right-0.5 sm:-right-1 h-3.5 min-w-[14px] sm:h-5 sm:min-w-[20px] px-0.5 sm:px-1 bg-black text-[#E5A00D] font-black text-[8px] sm:text-[10px] rounded-full flex items-center justify-center border border-[#E5A00D] sm:border-2 sm:border-[#E5A00D] shadow-sm">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Cart Popover */}
            {cartOpen && (
              <div className="absolute right-0 mt-3 w-[calc(100vw-24px)] max-w-sm sm:w-88 bg-white border-2 border-black rounded-2xl shadow-[6px_6px_0px_#000000] p-4 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3">
                <div className="flex items-center justify-between border-b-2 border-black/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <ShoppingCart size={16} className="text-[#E5A00D]" />
                    <h4 className="font-outfit font-black text-sm uppercase tracking-wider text-black">
                      Your Bowl Cart
                    </h4>
                  </div>
                  <span className="text-[10px] font-black bg-[#E5A00D] text-black px-2 py-0.5 rounded-full border border-black">
                    {cartCount} Items
                  </span>
                </div>

                {/* Cart Items List */}
                {cartItemsList.length > 0 ? (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 divide-y divide-zinc-100">
                    {cartItemsList.map((item) => (
                      <div
                        key={item.id}
                        className="pt-2 first:pt-0 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-black truncate">{item.name}</p>
                          {item.customizations && item.customizations.length > 0 && (
                            <p className="text-[10px] font-semibold text-zinc-600 leading-tight mt-0.5">
                              {formatCustomizationsSummary(item.customizations)}
                            </p>
                          )}
                          {item.addons && item.addons.length > 0 && (
                            <p className="text-[10px] font-bold text-amber-800 leading-tight mt-0.5">
                              + {formatAddonsSummary(item.addons)}
                            </p>
                          )}
                          <p className="text-[10px] text-zinc-500 font-semibold">
                            ₹{item.price} each {item.specs ? `• ${item.specs}` : ""}
                          </p>
                        </div>

                        {/* Quantity Controls */}
                        <div className="flex items-center gap-1.5 bg-[#FFF8EE] border border-black rounded-lg px-1.5 py-0.5 shadow-sm">
                          <button
                            onClick={() => handleNavbarQtyChange(item, -1)}
                            className="h-5 w-5 rounded bg-white text-black flex items-center justify-center hover:bg-black hover:text-white transition-colors border border-black/10"
                            aria-label="Decrease quantity"
                          >
                            -
                          </button>
                          <span className="font-outfit font-black text-xs text-black min-w-[14px] text-center">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => handleNavbarQtyChange(item, 1)}
                            className="h-5 w-5 rounded bg-[#E5A00D] text-black flex items-center justify-center hover:bg-black hover:text-white transition-colors border border-black"
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>

                        <span className="font-outfit font-black text-xs text-black min-w-[44px] text-right">
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 text-center space-y-2">
                    <div className="mx-auto w-10 h-10 rounded-full bg-[#FFF8EE] border border-black/10 flex items-center justify-center text-zinc-400">
                      <ShoppingBag size={18} />
                    </div>
                    <p className="text-xs font-bold text-zinc-600">Your bowl is currently empty</p>
                    <p className="text-[10px] text-zinc-400">Click &ldquo;Add to Bowl&rdquo; on any dish to begin</p>
                  </div>
                )}

                {paymentErrorMsg && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-400 text-red-700 text-xs font-semibold flex items-start gap-2 animate-in fade-in">
                    <X
                      size={15}
                      className="shrink-0 mt-0.5 cursor-pointer text-red-500 hover:text-red-700"
                      onClick={() => setPaymentErrorMsg(null)}
                    />
                    <span className="flex-1">{paymentErrorMsg}</span>
                  </div>
                )}

                {orderSuccessMsg && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-500 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                    <span>{orderSuccessMsg}</span>
                  </div>
                )}

                {kitchenClosed && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
                    <span>Kitchen is closed / unavailable for orders</span>
                  </div>
                )}

                <div className="border-t-2 border-black/10 pt-3 flex items-center justify-between font-outfit text-sm font-black">
                  <span>Subtotal</span>
                  <span className="text-base text-black">₹{cartSubtotal}</span>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold text-zinc-600 bg-[#FFF8EE] p-2 rounded-xl border border-black/10">
                  <span className="flex items-center gap-1">
                    <Tag size={12} className="text-[#E5A00D]" />
                    <span>Have a promo coupon?</span>
                  </span>
                  <Link
                    href="/dashboard#coupons"
                    onClick={() => setCartOpen(false)}
                    className="text-black hover:text-[#E5A00D] font-black underline uppercase"
                  >
                    View Offers
                  </Link>
                </div>

                <button
                  type="button"
                  disabled={kitchenClosed}
                  onClick={() => {
                    if (kitchenClosed) return;
                    setCartOpen(false);
                    router.push("/checkout");
                  }}
                  className={`w-full py-3 rounded-xl border-2 font-outfit font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${kitchenClosed
                      ? "bg-zinc-200 text-zinc-500 border-zinc-300 cursor-not-allowed shadow-none"
                      : "border-black bg-black text-[#E5A00D] shadow-[3px_3px_0_#E5A00D] hover:bg-zinc-900 cursor-pointer"
                    }`}
                >
                  <span>{kitchenClosed ? "Kitchen Closed (Unavailable)" : `Proceed to Checkout (₹${cartSubtotal})`}</span>
                  {!kitchenClosed && <ChevronRight size={15} />}
                </button>
              </div>
            )}
          </div>

          {/* 4. Profile Icon (Visible only on Desktop / Big screens, hidden on mobile) */}
          <div className="relative hidden sm:block">
            <button
              onClick={() => {
                setProfileOpen(!profileOpen);
                setNotifOpen(false);
                setSearchOpen(false);
              }}
              className="flex items-center gap-2.5 rounded-full border-2 border-black bg-white px-2 py-1.5 sm:px-3 sm:py-2 shadow-[2px_2px_0px_#000000] hover:shadow-[3px_3px_0px_#000000] hover:bg-[#FFF8EE] transition-all text-left"
              aria-label="User Profile Menu"
            >
              {/* Avatar Icon */}
              <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-[#E5A00D] text-black font-black flex items-center justify-center text-xs sm:text-sm border-2 border-black shrink-0 shadow-sm">
                {initials}
              </div>
              <div className="hidden md:block leading-tight pr-1">
                <p className="text-xs font-black text-black max-w-[120px] truncate">
                  {user?.name || "Customer"}
                </p>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
                  {user?.role || "Member"}
                </p>
              </div>
            </button>

            {/* Profile Dropdown */}
            {profileOpen && (
              <div className="absolute right-0 mt-3 w-64 bg-white border-2 border-black rounded-2xl shadow-[6px_6px_0px_#000000] p-3 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-2">

                {/* Profile Header */}
                <div className="p-2.5 rounded-xl bg-[#FFF8EE] border border-black/10">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-[#E5A00D] text-black font-black flex items-center justify-center text-xs border border-black">
                      {initials}
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-xs font-black text-black truncate">
                        {user?.name || "Customer Account"}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-500 truncate">
                        {user?.email || "customer@theqbowl.com"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    <CheckCircle2 size={12} />
                    <span>Verified Customer</span>
                  </div>
                </div>

                {/* Navigation Links */}
                <div className="py-1 space-y-0.5">
                  <Link
                    href="/dashboard"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center justify-between px-3 py-2 text-xs font-bold text-black hover:bg-[#FFF8EE] rounded-xl transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <User size={15} className="text-[#E5A00D]" />
                      <span>Customer Dashboard</span>
                    </div>
                    <ChevronRight size={14} className="text-zinc-400 group-hover:text-black transition-colors" />
                  </Link>
                  <Link
                    href="/complaints"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center justify-between px-3 py-2 text-xs font-bold text-black hover:bg-[#FFF8EE] rounded-xl transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <ShieldAlert size={15} className="text-rose-500" />
                      <span>My Complaints</span>
                    </div>
                    <ChevronRight size={14} className="text-zinc-400 group-hover:text-black transition-colors" />
                  </Link>
                </div>

                {/* Legal Policies */}
                <div className="border-t-2 border-black/10 pt-1.5 space-y-0.5">
                  <p className="px-3 pb-0.5 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    Legal &amp; Policies
                  </p>
                  <Link
                    href="/privacy-policy?from=dashboard"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center justify-between px-3 py-1.5 text-[11px] font-bold text-zinc-700 hover:text-black hover:bg-[#FFF8EE] rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck size={13} className="text-[#E5A00D]" />
                      Privacy Policy
                    </span>
                    <ChevronRight size={13} className="text-zinc-400" />
                  </Link>
                  <Link
                    href="/terms-and-conditions?from=dashboard"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center justify-between px-3 py-1.5 text-[11px] font-bold text-zinc-700 hover:text-black hover:bg-[#FFF8EE] rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileText size={13} className="text-[#E5A00D]" />
                      Terms &amp; Conditions
                    </span>
                    <ChevronRight size={13} className="text-zinc-400" />
                  </Link>
                  <Link
                    href="/refund-cancellation-policy?from=dashboard"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center justify-between px-3 py-1.5 text-[11px] font-bold text-zinc-700 hover:text-black hover:bg-[#FFF8EE] rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <RotateCcw size={13} className="text-[#E5A00D]" />
                      Refund &amp; Cancellation
                    </span>
                    <ChevronRight size={13} className="text-zinc-400" />
                  </Link>
                </div>

                {/* Logout Action */}
                <div className="border-t-2 border-black/10 pt-1">
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLogout();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {isLoggingOut ? (
                        <Loader2 size={15} className="animate-spin text-red-600" />
                      ) : (
                        <LogOut size={15} />
                      )}
                      <span>{isLoggingOut ? "Signing Out..." : "Sign Out"}</span>
                    </div>
                  </button>
                </div>

              </div>
            )}
          </div>

        </div>
      </div>

      {/* Mobile Search Overlay Bar */}
      {searchOpen && (
        <div className="sm:hidden px-4 pt-2 pb-1 animate-in fade-in slide-in-from-top-2 duration-150 relative">
          <div className="flex items-center gap-2.5 rounded-2xl border-2 border-black bg-white px-3.5 py-2 shadow-[3px_3px_0px_#000000]">
            {isSearching ? (
              <Loader2 size={16} className="text-[#E5A00D] animate-spin shrink-0" />
            ) : (
              <Search size={16} className="text-black shrink-0" />
            )}
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (searchResults?.meals && searchResults.meals.length > 0) {
                    handleSelectMeal(searchResults.meals[0]);
                  } else if (searchResults?.orders && searchResults.orders.length > 0) {
                    handleSelectOrder(searchResults.orders[0]);
                  } else {
                    setSearchOpen(false);
                    const isDashboard = typeof window !== "undefined" && (window.location.pathname === "/dashboard" || window.location.pathname.startsWith("/dashboard"));
                    if (isDashboard) {
                      const menuSection = document.getElementById("menu-section");
                      if (menuSection) {
                        menuSection.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    } else {
                      router.push("/dashboard#menu-section");
                    }
                  }
                }
              }}
              placeholder="Search bowls, meals, orders..."
              className="w-full bg-transparent text-xs outline-none placeholder:text-zinc-400 text-black font-semibold"
            />
            <button
              onClick={() => {
                setSearchQuery("");
                setSearchResults(null);
                setSearchOpen(false);
              }}
              className="text-zinc-400 hover:text-black p-1"
              aria-label="Close search"
            >
              <X size={15} />
            </button>
          </div>

          {/* Mobile Search Results Popover */}
          {searchResults && (
            <div className="mt-2 bg-white border-2 border-black rounded-2xl shadow-[4px_4px_0px_#000000] p-3 max-h-72 overflow-y-auto space-y-2.5">
              {/* Food & Bowls */}
              {searchResults.meals.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-1 mb-1 text-[11px] font-black uppercase tracking-wider text-[#E5A00D]">
                    <UtensilsCrossed size={13} />
                    <span>Bowls &amp; Meals ({searchResults.meals.length})</span>
                  </div>
                  <div className="space-y-1">
                    {searchResults.meals.map((meal) => (
                      <div
                        key={meal.id}
                        className="flex items-center justify-between p-2 hover:bg-[#FFF8EE] rounded-xl border border-transparent hover:border-black/10 transition-colors cursor-pointer"
                        onClick={() => handleSelectMeal(meal)}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${meal.isVeg ? "bg-emerald-500" : "bg-red-500"
                              }`}
                          />
                          <div>
                            <p className="text-xs font-bold text-black">{meal.name}</p>
                            {meal.description && (
                              <p className="text-[10px] text-zinc-500 line-clamp-1">{meal.description}</p>
                            )}
                          </div>
                        </div>
                        <span className="text-xs font-black text-black bg-[#FFF8EE] px-1.5 py-0.5 rounded border border-black/10">
                          ₹{meal.price}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Orders */}
              {searchResults.orders.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-1 mb-1 text-[11px] font-black uppercase tracking-wider text-black/60">
                    <Package size={13} />
                    <span>Your Orders ({searchResults.orders.length})</span>
                  </div>
                  <div className="space-y-1">
                    {searchResults.orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between p-2 hover:bg-[#FFF8EE] rounded-xl border border-transparent hover:border-black/10 transition-colors cursor-pointer"
                        onClick={() => handleSelectOrder(ord)}
                      >
                        <div className="flex items-center gap-2">
                          <ShoppingBag size={14} className="text-[#E5A00D]" />
                          <div>
                            <p className="text-[11px] font-mono font-bold text-black">{formatOrderId(ord.id)}</p>
                            <p className="text-[10px] text-zinc-500 capitalize">{ord.status.toLowerCase().replace(/_/g, " ")}</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-black">₹{ord.total}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.meals.length === 0 && searchResults.orders.length === 0 && (
                <div className="text-center py-4 text-xs text-zinc-500 font-semibold">
                  No results for &quot;{searchQuery}&quot;
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Address Modal for Order Checkout Flow */}
      <AddressModal
        isOpen={addressModalOpen}
        initialMode="FORM"
        requireAddressMsg="Please add a delivery address to complete placing your order."
        onClose={() => {
          setAddressModalOpen(false);
          setCheckoutPending(false);
        }}
        onAddressSelected={(addr) => {
          setAddressModalOpen(false);
          if (checkoutPending) {
            setCheckoutPending(false);
            // Automatically proceed with placing order
            handleCheckout(addr.id);
          }
        }}
      />
    </header>
  );
}

export default CustomerNavbar;
