"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
export default function Menus() {
  const path = usePathname();
  useEffect(() => {
    function close(target: EventTarget | null = null) {
      for (const menu of document.querySelectorAll<HTMLDetailsElement>(
        ".menu[open]",
      )) {
        if (!(target instanceof Node) || !menu.contains(target))
          menu.open = false;
      }
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    function click(e: MouseEvent) {
      close(
        e.target instanceof Element && e.target.closest("a,button")
          ? null
          : e.target,
      );
    }
    close();
    document.addEventListener("keydown", key);
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("click", click);
    };
  }, [path]);
  return null;
}
