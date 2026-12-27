import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { LiveControls } from "@/components/LiveControls";
import "./globals.css";

export const metadata: Metadata = {
  title: "DWI – Dakar Weather Intelligence",
  description:
    "Plateforme data & BI d'analyse, de prévision et de monitoring météorologique pour Dakar.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body>
        <div className="shell">
          <Sidebar />
          <div className="content">
            <Topbar />
            <LiveControls />
            <main>{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
