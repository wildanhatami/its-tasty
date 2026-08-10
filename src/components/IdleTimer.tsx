"use client";

import { useEffect, useRef } from "react";
import { useSession, signOut } from "next-auth/react";

// Batas waktu tidak aktif: 5 menit (5 * 60 * 1000 ms)
const IDLE_TIMEOUT = 5 * 60 * 1000;

export default function IdleTimer() {
  const { data: session } = useSession();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!session) return;

    const handleActivity = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        // Otomatis logout ketika waktu idle tercapai
        signOut({ callbackUrl: "/login" });
      }, IDLE_TIMEOUT);
    };

    // Event interaksi yang mendeteksi aktivitas pengguna
    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart"];
    
    events.forEach((event) => {
      window.addEventListener(event, handleActivity);
    });

    // Inisialisasi timer pertama kali saat komponen dirender
    handleActivity();

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
    };
  }, [session]);

  return null;
}
