"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/context/CartContext";

/** Ödeme başarılıysa istemci sepetini temizler (bir kez). */
export default function OrderResultCleanup() {
  const { clearCart } = useCart();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) {
      return;
    }
    done.current = true;
    queueMicrotask(() => clearCart());
  }, [clearCart]);

  return null;
}
