"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "ems:sidebar";

/**
 * Round button that sits on the sidebar's outer edge (outside it, in the page area) and collapses
 * the desktop sidebar to icons and back. Only shown at lg, where the sidebar has labels. The state lives on
 * <html data-sidebar="collapsed"> so CSS (the `collapsed:` variant) does the layout work, and the
 * pre-paint script in src/app/layout.tsx restores it before first paint — same approach as the theme.
 */
export function SidebarToggle({ className }: { className?: string }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    function sync() {
      setCollapsed(
        document.documentElement.getAttribute("data-sidebar") === "collapsed",
      );
    }
    sync();
  }, []);

  function toggle() {
    const next = !collapsed;
    const root = document.documentElement;
    if (next) root.setAttribute("data-sidebar", "collapsed");
    else root.removeAttribute("data-sidebar");
    try {
      if (next) localStorage.setItem(STORAGE_KEY, "collapsed");
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable (private mode): the toggle still works for this page
    }
    setCollapsed(next);
  }

  const Icon = collapsed ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      className={cn(
        // Pinned just past the sidebar edge: expanded sidebar is 240px wide, collapsed 64px.
        "fixed top-4 z-40 hidden size-7 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm transition-[left,color,background-color] duration-300 ease-in-out hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none lg:flex lg:left-[226px] collapsed:lg:left-[50px]",
        className,
      )}
      onClick={toggle}
      aria-pressed={collapsed}
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
    >
      <Icon className="size-4" aria-hidden strokeWidth={2.25} />
    </button>
  );
}
