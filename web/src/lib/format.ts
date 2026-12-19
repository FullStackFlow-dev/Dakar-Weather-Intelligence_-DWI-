import type { ConditionCode } from "./types";

export const CONDITION_LABEL: Record<ConditionCode, string> = {
  sunny: "Ensoleillé",
  partly: "Partiellement nuageux",
  cloudy: "Nuageux",
  rain: "Pluie",
  storm: "Orage",
};
