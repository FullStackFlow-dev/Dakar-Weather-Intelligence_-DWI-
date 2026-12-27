import type { DashboardData } from "./types";

/**
 * DONNÉES FICTIVES. Aucune de ces valeurs n'est une mesure ni une prévision
 * réelle. Elles servent uniquement à afficher l'interface tant que l'API
 * FastAPI et la base PostgreSQL de DWI ne sont pas implémentées.
 */
export const demoDashboard: DashboardData = {
  isDemo: true,
  current: {
    location: "Dakar",
    temperatureC: 28,
    feelsLikeC: 32,
    humidityPct: 78,
    windKmh: 24,
    windDirection: "NO",
    pressureHpa: 1011,
    condition: "partly",
    conditionLabel: "Partiellement nuageux",
  },
  forecast: [
    { label: "Lun.", condition: "partly", maxC: 28, minC: 24, rainMm: 2 },
    { label: "Mar.", condition: "sunny", maxC: 29, minC: 24, rainMm: 4 },
    { label: "Mer.", condition: "rain", maxC: 28, minC: 24, rainMm: 5 },
    { label: "Jeu.", condition: "rain", maxC: 27, minC: 24, rainMm: 13 },
    { label: "Ven.", condition: "rain", maxC: 27, minC: 23, rainMm: 6 },
    { label: "Sam.", condition: "cloudy", maxC: 28, minC: 23, rainMm: 3 },
    { label: "Dim.", condition: "rain", maxC: 29, minC: 24, rainMm: 5 },
  ],
  alerts: [
    {
      id: "a1",
      level: "watch",
      title: "Alerte météo",
      message: "Risque de pluies modérées cet après-midi à Dakar.",
      period: "Aujourd'hui, 14h – 19h",
    },
    {
      id: "a2",
      level: "info",
      title: "Vent soutenu",
      message: "Vent du nord-ouest plus présent en fin de journée sur la côte.",
      period: "Aujourd'hui, 16h – 22h",
    },
    {
      id: "a3",
      level: "info",
      title: "Nuits plus fraîches",
      message: "Les minimales nocturnes baissent progressivement depuis plusieurs jours.",
      period: "3 dernières nuits",
    },
  ],
  hourly: Array.from({ length: 24 }, (_, h) => {
    // Courbe jour/nuit lisse et fictive : minimum vers 5h, maximum vers 15h.
    const temperatureC = 26 + 3.2 * Math.sin(((h - 9) / 24) * 2 * Math.PI);
    const windKmh = 18 + 8 * Math.sin(((h - 8) / 24) * 2 * Math.PI) ** 2 + (h > 12 && h < 20 ? 4 : 0);
    return {
      hour: `${String(h).padStart(2, "0")}h`,
      temperatureC: Math.round(temperatureC * 10) / 10,
      windKmh: Math.round(windKmh),
    };
  }),
  comfortIndicators: [
    {
      code: "nocturnal_cooling",
      name: "Refroidissement nocturne",
      description: "Baisse inhabituelle de la température entre minuit et le lever du soleil.",
      status: "implemented",
      value: "4 nuits",
      detail: "Minimale en baisse de 3,0 °C sur 4 nuits consécutives.",
    },
    {
      code: "apparent_temperature",
      name: "Sensation de fraîcheur",
      description: "Effet combiné de la température, du vent et de l'humidité.",
      status: "implemented",
      value: "32 °C",
      detail: "Température ressentie à 28 °C réels, 78 % d'humidité, vent à 24 km/h.",
    },
    {
      code: "anomaly",
      name: "Anomalie météorologique",
      description: "Écart entre les conditions actuelles et les normales historiques.",
      status: "implemented",
      value: "−3,0 σ",
      detail: "Calcul prêt ; la climatologie multi-années reste à construire.",
    },
    {
      code: "sea_breeze",
      name: "Vent de l'après-midi",
      description: "Apparition ou renforcement des brises maritimes.",
      status: "implemented",
      value: "+6 km/h",
      detail: "Brise renforcée l'après-midi (données de démonstration).",
    },
    {
      code: "comfort_temperature",
      name: "Température de confort",
      description: "Périodes où la température ressentie devient plus fraîche ou plus chaude.",
      status: "implemented",
      value: "14 h",
      detail: "Aujourd'hui : 0 h fraîches, 14 h confortables, 10 h chaudes (démo).",
    },
    {
      code: "seasonal_transition",
      name: "Transition saisonnière",
      description: "Passage progressif vers des conditions plus fraîches et sèches.",
      status: "implemented",
      value: "−1,2 °C",
      detail: "Tendance au rafraîchissement sur 7 jours (données de démonstration).",
    },
  ],
  comfortInsight: {
    title: "Changement de confort nocturne détecté à Dakar",
    summary:
      "Les températures nocturnes diminuent progressivement depuis plusieurs jours. L'augmentation du vent pourrait accentuer la sensation de fraîcheur pendant la nuit et au petit matin.",
    impact:
      "Confort réduit avec un ventilateur en fonctionnement, sensation d'eau plus froide pendant la douche et conditions plus fraîches dans les espaces exposés au vent.",
    recommendation:
      "Réduire la ventilation nocturne et surveiller l'évolution des températures minimales.",
  },
  pipeline: [
    { name: "Ingestion", subtitle: "API météo & METAR", status: "implemented" },
    { name: "Bronze", subtitle: "Données brutes", status: "implemented" },
    { name: "Silver", subtitle: "Données nettoyées et normalisées", status: "implemented" },
    { name: "Gold", subtitle: "Indicateurs & agrégats métiers", status: "implemented" },
    { name: "BI & Insights", subtitle: "Tableaux de bord, alertes, rapports", status: "implemented" },
  ],
};
