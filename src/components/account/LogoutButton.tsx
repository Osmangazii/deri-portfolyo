"use client";

import { logoutCustomerAction } from "@/app/hesabim/actions";
import { useCustomer } from "@/context/CustomerContext";

export default function LogoutButton() {
  const { setCustomer } = useCustomer();

  return (
    <button
      type="button"
      onClick={() => {
        setCustomer(null);
        void logoutCustomerAction();
      }}
      className="cursor-pointer border border-red-900/60 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-red-400 transition-colors hover:bg-red-950/40 hover:text-red-300"
    >
      Çıkış Yap
    </button>
  );
}
