export interface NavItem {
  href: string;
  label: string;
  icon: "grid" | "sun" | "cloud" | "chart" | "map" | "bell" | "database" | "file" | "gear";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Tableau de bord", icon: "grid" },
  { href: "/cartes", label: "Carte des prévisions", icon: "map" },
  { href: "/meteo", label: "Météo actuelle", icon: "sun" },
  { href: "/previsions", label: "Prévisions", icon: "cloud" },
  { href: "/analyses", label: "Analyses", icon: "chart" },
  { href: "/alertes", label: "Alertes", icon: "bell" },
  { href: "/donnees", label: "Données", icon: "database" },
  { href: "/rapports", label: "Rapports", icon: "file" },
  { href: "/parametres", label: "Paramètres", icon: "gear" },
];
