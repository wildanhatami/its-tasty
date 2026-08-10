"use client";

import { SessionProvider } from "next-auth/react";
import { CartProvider } from "@/context/CartContext";
import IdleTimer from "@/components/IdleTimer";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <SessionProvider>
        <IdleTimer />
        {children}
      </SessionProvider>
    </CartProvider>
  );
}
