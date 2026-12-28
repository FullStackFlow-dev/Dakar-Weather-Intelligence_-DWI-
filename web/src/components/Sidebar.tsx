"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./nav";
import { NavIcon } from "./NavIcon";

export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  mobileOpen = false,
  onCloseMobile,
}: {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className={`sidebar${collapsed ? " is-collapsed" : ""}`} aria-label="Navigation principale">
      <div className="sidebar-top">
        <Link
          href="/"
          className="brand"
          aria-label="DWI – Dakar Weather Intelligence, accueil"
          title={collapsed ? "DWI – Dakar Weather Intelligence" : undefined}
          onClick={onNavigate}
        >
          <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true" className="brand-logo">
            <circle cx="24" cy="14" r="7" fill="#ffc83d" />
            <path d="M10 30a6 6 0 0 1-.9-11.9A8 8 0 0 1 24.5 19a6 6 0 0 1 .5 11.9V31H10z" fill="#4aa8ff" />
          </svg>
          {!collapsed && (
            <span className="brand-text">
              <strong>DWI</strong>
              <small>Dakar Weather Intelligence</small>
            </span>
          )}
        </Link>

        {mobileOpen && onCloseMobile && (
          <button
            type="button"
            className="sidebar-collapse-btn mobile-close-btn"
            onClick={onCloseMobile}
            aria-label="Fermer le menu"
            title="Fermer le menu"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}

        {onToggleCollapse && (
          <button
            type="button"
            className="sidebar-collapse-btn desktop-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Développer le menu latéral" : "Réduire le menu latéral"}
            aria-expanded={!collapsed}
            title={collapsed ? "Développer le menu" : "Réduire le menu"}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {collapsed ? (
                <path d="m9 6 6 6-6 6" />
              ) : (
                <path d="m15 6-6 6 6 6" />
              )}
            </svg>
          </button>
        )}
      </div>

      <ul className="nav-list">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`nav-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                data-tooltip={collapsed ? item.label : undefined}
                onClick={onNavigate}
              >
                <NavIcon name={item.icon} />
                <span className="nav-label">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
