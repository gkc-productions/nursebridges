"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { startMotion } from "../lib/motion";

// Mounts the scroll/pointer motion engine for the current page and restarts it
// after client-side navigation. It renders nothing; without JavaScript, or with
// reduced motion requested, the static layout stays.
export default function Motion() {
  const pathname = usePathname();
  useEffect(() => startMotion(document), [pathname]);
  return null;
}
