"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiDelete, apiGet, apiPost, apiPatch, errorMessage, getAccessToken } from "@/lib/api";
import { notifyStorefrontSync, useRealtimeSync } from "@/lib/realtime";
import { useToast } from "@/components/ui/Toast";
const emptyCart = {
  items: [],
  subtotal: 0,
  discount: 0,
  shippingCharges: 0,
  tax: { total: 0, cgst: 0, sgst: 0, igst: 0 },
  total: 0,
  couponCode: "",
};
const ShopContext = createContext(null);
export function ShopProvider({ children }) {
  const [cart, setCart] = useState(emptyCart);
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const refresh = useCallback(async () => {
    try {
      const data = await apiGet("/cart");
      setCart(data);
    } catch {
      setCart(emptyCart);
    }
    if (getAccessToken()) {
      try {
        setWishlist(await apiGet("/wishlist"));
      } catch {
        setWishlist([]);
      }
    } else {
      setWishlist([]);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onAuthChanged = () => {
      void refresh();
    };
    window.addEventListener("ll-auth-changed", onAuthChanged);
    return () => {
      window.removeEventListener("ll-auth-changed", onAuthChanged);
    };
  }, [refresh]);
  useRealtimeSync(refresh, { intervalMs: 30000 });
  const addToCart = useCallback(
    async (input) => {
      setLoading(true);
      try {
        const data = await apiPost("/cart/items", { ...input, quantity: input.quantity ?? 1 });
        setCart(data);
        notifyStorefrontSync();
        toast({ title: "Added to cart", variant: "success" });
      } catch (error) {
        toast({
          title: "Could not add to cart",
          description: errorMessage(error),
          variant: "error",
        });
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );
  const updateQuantity = useCallback(async (itemId, quantity) => {
    const data = await apiPatch(`/cart/items/${itemId}`, { quantity });
    setCart(data);
    notifyStorefrontSync();
  }, []);
  const updateCartItem = useCallback(async (itemId, quantity, variantSku, size, color) => {
    const data = await apiPatch(`/cart/items/${itemId}`, {
      quantity,
      ...(variantSku ? { variantSku, size: size ?? "", color: color ?? "" } : {}),
    });
    setCart(data);
    notifyStorefrontSync();
  }, []);
  const removeFromCart = useCallback(async (itemId) => {
    const data = await apiDelete(`/cart/items/${itemId}`);
    setCart(data);
    notifyStorefrontSync();
  }, []);
  const clearCart = useCallback(async () => {
    await apiDelete("/cart");
    setCart(emptyCart);
    notifyStorefrontSync();
  }, []);
  const applyCoupon = useCallback(
    async (code) => {
      const data = await apiPost("/cart/coupon", { code });
      setCart((current) => ({ ...current, ...data }));
      notifyStorefrontSync();
      toast({ title: "Coupon applied", variant: "success" });
    },
    [toast],
  );
  const removeCoupon = useCallback(async () => {
    const data = await apiDelete("/cart/coupon");
    setCart((current) => ({ ...current, ...data }));
    notifyStorefrontSync();
    toast({ title: "Coupon removed", variant: "success" });
  }, [toast]);
  const addToWishlist = useCallback(
    async (productId) => {
      if (!getAccessToken()) {
        toast({ title: "Sign in to save your wishlist", variant: "info" });
        return;
      }
      try {
        setWishlist(await apiPost("/wishlist", { productId }));
        toast({ title: "Saved to wishlist", variant: "success" });
      } catch (error) {
        toast({ title: "Could not save", description: errorMessage(error), variant: "error" });
      }
    },
    [toast],
  );
  const removeFromWishlist = useCallback(
    async (productId) => {
      try {
        setWishlist(await apiDelete(`/wishlist/${productId}`));
      } catch (error) {
        toast({ title: "Could not remove", description: errorMessage(error), variant: "error" });
      }
    },
    [toast],
  );
  const value = useMemo(
    () => ({
      cart,
      wishlist,
      cartCount: cart.items.reduce((sum, item) => sum + item.quantity, 0),
      loading,
      addToCart,
      updateQuantity,
      updateCartItem,
      removeFromCart,
      clearCart,
      applyCoupon,
      removeCoupon,
      addToWishlist,
      removeFromWishlist,
      refresh,
    }),
    [
      cart,
      wishlist,
      loading,
      addToCart,
      updateQuantity,
      updateCartItem,
      removeFromCart,
      clearCart,
      applyCoupon,
      removeCoupon,
      addToWishlist,
      removeFromWishlist,
      refresh,
    ],
  );
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}
export function useShop() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error("useShop must be used within ShopProvider");
  }
  return context;
}
