"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { mergeCartAction, replaceCartAction } from "@/app/hesabim/actions";
import { useCustomer } from "@/context/CustomerContext";
import { getDiscountedPrice } from "@/lib/pricing";
import type { CartVariant, PersistCartItem } from "@/types/customer";
import type { Product } from "@/types/product";

export type { CartVariant } from "@/types/customer";

export type CartItem = {
  /** Ürün + varyant kombinasyonunu benzersiz tanımlar. */
  key: string;
  product: Product;
  variant?: CartVariant;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  isCartOpen: boolean;
  totalItemCount: number;
  subtotal: number;
  addToCart: (product: Product, variant?: CartVariant) => void;
  removeFromCart: (key: string) => void;
  updateQuantity: (key: string, delta: number) => void;
  clearCart: () => void;
  toggleCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function buildKey(productId: string, variant?: CartVariant): string {
  return variant ? `${productId}:${variant.id}` : productId;
}

/** Varyant fiyat farkı dahil birim fiyat (TRY). */
export function getUnitPrice(item: Pick<CartItem, "product" | "variant">): number {
  return getDiscountedPrice(item.product) + (item.variant?.price_adjustment ?? 0);
}

function toPersist(items: CartItem[]): PersistCartItem[] {
  return items.map((item) => ({
    product_id: item.product.id,
    variant_id: item.variant?.id ?? "",
    quantity: item.quantity,
  }));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { customer, isLoading: isCustomerLoading } = useCustomer();
  const [items, setItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const itemsRef = useRef<CartItem[]>([]);
  const customerRef = useRef(customer);
  const syncedCustomerRef = useRef<string | null>(null);

  useEffect(() => {
    customerRef.current = customer;
  }, [customer]);

  // Her değişiklikte state'i güncelle; giriş yapılmışsa kalıcı sepeti eşitle.
  const commit = useCallback((next: CartItem[]) => {
    itemsRef.current = next;
    setItems(next);
    if (customerRef.current) {
      void replaceCartAction(toPersist(next));
    }
  }, []);

  const addToCart = useCallback(
    (product: Product, variant?: CartVariant) => {
      const key = buildKey(product.id, variant);
      const prev = itemsRef.current;
      const existing = prev.find((item) => item.key === key);
      const next = existing
        ? prev.map((item) =>
            item.key === key ? { ...item, quantity: item.quantity + 1 } : item,
          )
        : [...prev, { key, product, variant, quantity: 1 }];
      commit(next);
      setIsCartOpen(true);
    },
    [commit],
  );

  const removeFromCart = useCallback(
    (key: string) => {
      commit(itemsRef.current.filter((item) => item.key !== key));
    },
    [commit],
  );

  const updateQuantity = useCallback(
    (key: string, delta: number) => {
      commit(
        itemsRef.current
          .map((item) =>
            item.key === key
              ? { ...item, quantity: item.quantity + delta }
              : item,
          )
          .filter((item) => item.quantity > 0),
      );
    },
    [commit],
  );

  // Giriş sonrası: misafir sepetini kalıcı sepetle birleştir (müşteri başına bir kez).
  useEffect(() => {
    if (isCustomerLoading) {
      return;
    }
    const id = customer?.id ?? null;

    if (!id) {
      if (syncedCustomerRef.current) {
        // Çıkış: yerel sepeti temizle (önceki kullanıcıya sızmasın)
        syncedCustomerRef.current = null;
        itemsRef.current = [];
        queueMicrotask(() => setItems([]));
      }
      return;
    }

    if (syncedCustomerRef.current === id) {
      return;
    }
    syncedCustomerRef.current = id;

    let cancelled = false;
    void mergeCartAction(toPersist(itemsRef.current))
      .then((merged) => {
        if (cancelled) {
          return;
        }
        const next: CartItem[] = merged.map((item) => ({
          key: item.key,
          product: item.product,
          variant: item.variant,
          quantity: item.quantity,
        }));
        itemsRef.current = next;
        setItems(next);
      })
      .catch(() => {
        // Sessizce yut — DB erişilemezse yerel sepet kullanılabilir kalır
      });
    return () => {
      cancelled = true;
    };
  }, [customer, isCustomerLoading]);

  const clearCart = useCallback(() => {
    commit([]);
  }, [commit]);

  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const totalItemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + getUnitPrice(item) * item.quantity, 0),
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      isCartOpen,
      totalItemCount,
      subtotal,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      toggleCart,
      closeCart,
    }),
    [
      items,
      isCartOpen,
      totalItemCount,
      subtotal,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      toggleCart,
      closeCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
