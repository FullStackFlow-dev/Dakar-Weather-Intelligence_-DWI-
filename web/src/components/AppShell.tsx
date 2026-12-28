"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { LiveControls } from "./LiveControls";

export const SIDEBAR_WIDTH_MIN = 210;
export const SIDEBAR_WIDTH_MAX = 420;
export const SIDEBAR_WIDTH_DEFAULT = 268;
export const SIDEBAR_WIDTH_COLLAPSED = 72;

const WIDTH_STORAGE_KEY = "dwi-sidebar-width";
const COLLAPSED_STORAGE_KEY = "dwi-sidebar-collapsed";

function clampWidth(value: number): number {
  return Math.max(SIDEBAR_WIDTH_MIN, Math.min(SIDEBAR_WIDTH_MAX, Math.round(value)));
}

export function AppShell({ children }: { children: ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_WIDTH_DEFAULT);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  const dragStartRef = useRef<{ x: number; width: number } | null>(null);

  useEffect(() => {
    try {
      const savedWidth = Number(window.localStorage.getItem(WIDTH_STORAGE_KEY));
      if (Number.isFinite(savedWidth) && savedWidth >= SIDEBAR_WIDTH_MIN) {
        setSidebarWidth(clampWidth(savedWidth));
      }
      const savedCollapsed = window.localStorage.getItem(COLLAPSED_STORAGE_KEY);
      if (savedCollapsed === "1") {
        setCollapsed(true);
      }
    } catch {
      // Stockage local indisponible.
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--sidebar-w", `${collapsed ? SIDEBAR_WIDTH_COLLAPSED : sidebarWidth}px`);
    root.dataset.sidebarCollapsed = collapsed ? "1" : "0";
  }, [sidebarWidth, collapsed]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const persistWidth = useCallback((nextWidth: number) => {
    try {
      window.localStorage.setItem(WIDTH_STORAGE_KEY, String(nextWidth));
    } catch {
      // Ignoré.
    }
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSED_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignoré.
      }
      return next;
    });
  }, []);

  const handleResizePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (collapsed) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragStartRef.current = { x: event.clientX, width: sidebarWidth };
      setResizing(true);
    },
    [collapsed, sidebarWidth],
  );

  const handleResizePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!dragStartRef.current) return;
      const delta = event.clientX - dragStartRef.current.x;
      const nextWidth = clampWidth(dragStartRef.current.width + delta);
      setSidebarWidth(nextWidth);
    },
    [],
  );

  const handleResizePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!dragStartRef.current) return;
      const delta = event.clientX - dragStartRef.current.x;
      const finalWidth = clampWidth(dragStartRef.current.width + delta);
      setSidebarWidth(finalWidth);
      persistWidth(finalWidth);
      dragStartRef.current = null;
      setResizing(false);
    },
    [persistWidth],
  );

  const handleResizeKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (collapsed) return;
      const step = event.shiftKey ? 32 : 16;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        const next = clampWidth(sidebarWidth - step);
        setSidebarWidth(next);
        persistWidth(next);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        const next = clampWidth(sidebarWidth + step);
        setSidebarWidth(next);
        persistWidth(next);
      } else if (event.key === "Home") {
        event.preventDefault();
        setSidebarWidth(SIDEBAR_WIDTH_MIN);
        persistWidth(SIDEBAR_WIDTH_MIN);
      } else if (event.key === "End") {
        event.preventDefault();
        setSidebarWidth(SIDEBAR_WIDTH_MAX);
        persistWidth(SIDEBAR_WIDTH_MAX);
      }
    },
    [collapsed, persistWidth, sidebarWidth],
  );

  return (
    <div
      className={`shell${collapsed ? " sidebar-collapsed" : ""}${resizing ? " sidebar-resizing" : ""}${mobileOpen ? " mobile-nav-open" : ""}`}
    >
      {mobileOpen && (
        <button
          type="button"
          className="mobile-backdrop"
          aria-label="Fermer le menu de navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className="sidebar-slot" aria-label="Panneau de navigation">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          onNavigate={() => setMobileOpen(false)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
        {!collapsed && (
          <div
            className="sidebar-resizer"
            role="separator"
            aria-orientation="vertical"
            aria-label="Redimensionner le menu latéral"
            aria-valuemin={SIDEBAR_WIDTH_MIN}
            aria-valuemax={SIDEBAR_WIDTH_MAX}
            aria-valuenow={sidebarWidth}
            tabIndex={0}
            title="Glissez ou utilisez les flèches gauche/droite pour redimensionner le menu"
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerUp}
            onPointerCancel={handleResizePointerUp}
            onKeyDown={handleResizeKeyDown}
          />
        )}
      </aside>

      <div className="content">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <LiveControls />
        <main>{children}</main>
      </div>
    </div>
  );
}
