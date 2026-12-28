"use client";

import Link from "next/link";
import { Clock, DakarDate } from "./Clock";
import { ThemeToggle } from "./ThemeToggle";

const TOP_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/analyses", label: "Analyse" },
  { href: "/previsions", label: "Prévisions" },
  { href: "/alertes", label: "Alertes" },
  { href: "/donnees", label: "Données" },
  { href: "/rapports", label: "Rapports" },
];

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu?: () => void }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        {onOpenMobileMenu && (
          <button
            type="button"
            className="pill mobile-menu-btn"
            onClick={onOpenMobileMenu}
            aria-label="Ouvrir le menu de navigation"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
            <span>Menu</span>
          </button>
        )}
        <nav className="toplinks" aria-label="Raccourcis">
          {TOP_LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="topbar-right">
        <ThemeToggle />
        <span className="pill">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
          Dakar, SN
        </span>
        <DakarDate />
        <Clock />
      </div>
    </header>
  );
}
