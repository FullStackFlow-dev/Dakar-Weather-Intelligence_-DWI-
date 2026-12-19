"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./nav";
import { NavIcon } from "./NavIcon";

export function Sidebar() {
  const pathname = usePathname();
  return (
    <nav className="sidebar" aria-label="Navigation principale">
      <Link href="/" className="brand" aria-label="DWI – Dakar Weather Intelligence, accueil">
        <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="24" cy="14" r="7" fill="#ffc83d" />
          <path d="M10 30a6 6 0 0 1-.9-11.9A8 8 0 0 1 24.5 19a6 6 0 0 1 .5 11.9V31H10z" fill="#4aa8ff" />
        </svg>
        <span className="brand-text">
          <strong>DWI</strong>
          <small>Dakar Weather Intelligence</small>
        </span>
      </Link>
      <ul className="nav-list">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link href={item.href} className={`nav-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
