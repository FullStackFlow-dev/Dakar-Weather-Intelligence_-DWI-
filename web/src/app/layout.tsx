import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "DWI – Dakar Weather Intelligence",
  description:
    "Plateforme data & BI d'analyse, de prévision et de monitoring météorologique pour Dakar.",
};

const PRE_PAINT_SCRIPT = `
(function() {
  try {
    var theme = window.localStorage.getItem("dwi-theme");
    if (theme === "light" || theme === "dark") {
      document.documentElement.dataset.theme = theme;
    } else {
      document.documentElement.dataset.theme = "dark";
    }
    var collapsed = window.localStorage.getItem("dwi-sidebar-collapsed") === "1";
    document.documentElement.dataset.sidebarCollapsed = collapsed ? "1" : "0";
    var savedW = Number(window.localStorage.getItem("dwi-sidebar-width"));
    var w = (Number.isFinite(savedW) && savedW >= 210 && savedW <= 420) ? Math.round(savedW) : 268;
    document.documentElement.style.setProperty("--sidebar-w", (collapsed ? 72 : w) + "px");
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
