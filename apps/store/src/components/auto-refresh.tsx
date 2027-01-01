"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the page's data every few seconds, for up to two minutes. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let left = 40;
    const timer = setInterval(() => (left-- > 0 ? router.refresh() : clearInterval(timer)), 3000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
