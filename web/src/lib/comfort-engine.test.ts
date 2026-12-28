import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  apparentTemperatureSteadman,
  circularMeanDeg,
  computeComfortAssessment,
  computeFeelsLikeDwi,
  computeHeatIndexC,
  computeWindChillC,
  previousIsoDate,
  type ComfortHourlySeries,
} from "./comfort-engine.ts";
import type { ClimatologyNormal } from "./climatology.ts";

function buildMultiDayHourly(
  startDate: string,
  days: number,
  fn: (date: string, hour: number, dayIdx: number) => {
    temp?: number | null;
    rh?: number | null;
    wind?: number | null;
    dir?: number | null;
    precip?: number | null;
  },
): ComfortHourlySeries {
  const time: string[] = [];
  const temperature_2m: (number | null)[] = [];
  const relative_humidity_2m: (number | null)[] = [];
  const wind_speed_10m: (number | null)[] = [];
  const wind_direction_10m: (number | null)[] = [];
  const precipitation: (number | null)[] = [];

  const [y, m, d] = startDate.split("-").map(Number);
  for (let dayIdx = 0; dayIdx < days; dayIdx++) {
    const dt = new Date(Date.UTC(y, m - 1, d + dayIdx));
    const date = dt.toISOString().slice(0, 10);
    for (let hour = 0; hour < 24; hour++) {
      const val = fn(date, hour, dayIdx);
      time.push(`${date}T${String(hour).padStart(2, "0")}:00`);
      temperature_2m.push(val.temp ?? null);
      relative_humidity_2m.push(val.rh ?? null);
      wind_speed_10m.push(val.wind ?? null);
      wind_direction_10m.push(val.dir ?? null);
      precipitation.push(val.precip ?? null);
    }
  }
  return {
    time,
    temperature_2m,
    relative_humidity_2m,
    wind_speed_10m,
    wind_direction_10m,
    precipitation,
  };
}

const SAMPLE_CLIMO: ClimatologyNormal = {
  meanTempC: 22.0,
  stdTempC: 1.5,
  meanMinC: 19.0,
  meanMaxC: 25.5,
  meanPrecipMm: 0.05,
  sampleCount: 450,
  referencePeriod: "1991–2020 (normale OMM)",
  windowLabel: "±7 j autour du 28/12",
  source: "Open-Meteo Archive (réanalyse ERA5)",
};

describe("comfort-engine — formules et domaines de validité", () => {
  it("n'applique pas le refroidissement éolien au-dessus de 10 °C ou par vent faible", () => {
    assert.equal(computeWindChillC(22, 20), null);
    assert.equal(computeWindChillC(10.1, 20), null);
    assert.equal(computeWindChillC(5, 4.0), null);
    const wc = computeWindChillC(5, 25);
    assert.ok(wc !== null && wc < 5, `Attendu refroidissement éolien < 5 °C, reçu ${wc}`);
  });

  it("n'applique l'indice de chaleur NOAA qu'à T >= 27 °C et HR >= 40 %", () => {
    assert.equal(computeHeatIndexC(25, 70), null);
    assert.equal(computeHeatIndexC(30, 35), null);
    const hi = computeHeatIndexC(32, 70);
    assert.ok(hi !== null && hi > 36, `Attendu indice de chaleur > 36 °C, reçu ${hi}`);
  });

  it("sélectionne la formule adaptée selon le domaine de validité", () => {
    assert.equal(computeFeelsLikeDwi(22, 50, 15).formulaKey, "steadman_shade");
    assert.equal(computeFeelsLikeDwi(32, 65, 10).formulaKey, "heat_index");
    assert.equal(computeFeelsLikeDwi(4, 50, 20).formulaKey, "wind_chill");
  });

  it("borne l'humidité et le vent dans Steadman pour éviter NaN sur valeurs extrêmes", () => {
    const hot = apparentTemperatureSteadman(45, 120, -5);
    const cold = apparentTemperatureSteadman(-10, -20, 0);
    assert.ok(Number.isFinite(hot));
    assert.ok(Number.isFinite(cold));
  });

  it("calcule correctement la moyenne circulaire des directions autour de 0°/360°", () => {
    const mean = circularMeanDeg([350, 10]);
    assert.ok(mean !== null);
    assert.ok(mean < 1 || mean > 359, `Attendu ~0°/360°, reçu ${mean}`);
  });

  it("gère le changement de journée et d'année dans previousIsoDate", () => {
    assert.equal(previousIsoDate("2027-01-01"), "2026-12-31");
    assert.equal(previousIsoDate("2024-03-01"), "2024-02-29");
  });
});

describe("comfort-engine — données manquantes et climatologie", () => {
  it("retourne insufficient_data (jamais available avec '—') quand tout manque", () => {
    const res = computeComfortAssessment({
      currentTimeIso: "2026-12-28T10:00",
      tempC: null,
      humidityPct: null,
      windKmh: null,
      windDirDeg: null,
      openMeteoFeelsLikeC: null,
      hourly: null,
      climatology: null,
    });
    assert.equal(res.indicators.length, 6);
    for (const ind of res.indicators) {
      assert.equal(ind.status, "insufficient_data", `${ind.code} devrait être insufficient_data`);
      assert.equal(ind.value, "—");
    }
    const anom = res.indicators.find((i) => i.code === "anomaly")!;
    assert.match(anom.detail, /Données climatologiques insuffisantes/i);
  });

  it("refuse de calculer une anomalie sans normale historique validée", () => {
    const hourly = buildMultiDayHourly("2026-12-21", 10, (_d, h) => ({
      temp: 22 + (h >= 12 ? 3 : -2),
      rh: 55,
      wind: 14,
      dir: 300,
      precip: 0,
    }));
    const res = computeComfortAssessment({
      currentTimeIso: "2026-12-28T12:00",
      tempC: 25,
      humidityPct: 50,
      windKmh: 16,
      windDirDeg: 310,
      openMeteoFeelsLikeC: 24,
      hourly,
      climatology: null,
    });
    const anom = res.indicators.find((i) => i.code === "anomaly")!;
    assert.equal(anom.status, "insufficient_data");
    assert.equal(anom.value, "—");
    assert.match(anom.detail, /Données climatologiques insuffisantes/i);
  });

  it("calcule une anomalie cohérente avec une normale OMM documentée", () => {
    const hourly = buildMultiDayHourly("2026-12-21", 10, (_d, h) => ({
      temp: 25.0 + (h >= 12 && h <= 17 ? 1 : -1),
      rh: 55,
      wind: 15,
      dir: 300,
      precip: 0,
    }));
    const res = computeComfortAssessment({
      currentTimeIso: "2026-12-28T12:00",
      tempC: 26,
      humidityPct: 50,
      windKmh: 16,
      windDirDeg: 310,
      openMeteoFeelsLikeC: 25,
      hourly,
      climatology: SAMPLE_CLIMO,
    });
    const anom = res.indicators.find((i) => i.code === "anomaly")!;
    assert.equal(anom.status, "available");
    assert.match(anom.value, /^\+2,5 °C$/);
    assert.match(anom.detail, /1991–2020/);
    assert.match(anom.detail, /σ/);
  });
});

describe("comfort-engine — refroidissement nocturne, vent, stations et saisons", () => {
  it("distingue refroidissement intra-nuit et baisse inter-nuits sur changement d'année", () => {
    // 4 nuits consécutives à cheval sur 2026-12-31 -> 2027-01-01 : mins 23, 22, 21, 20 °C
    const hourly = buildMultiDayHourly("2026-12-29", 5, (_date, hour, dayIdx) => {
      const nightMin = 23 - dayIdx;
      const temp =
        hour >= 20
          ? nightMin + 5
          : hour >= 0 && hour <= 6
            ? nightMin + Math.max(0, 3 - hour)
            : nightMin + 7;
      return { temp, rh: 50, wind: 10 + dayIdx * 3, dir: 320, precip: 0 };
    });

    const res = computeComfortAssessment({
      currentTimeIso: "2027-01-01T10:00",
      tempC: 24,
      humidityPct: 50,
      windKmh: 18,
      windDirDeg: 320,
      openMeteoFeelsLikeC: 23,
      hourly,
      climatology: SAMPLE_CLIMO,
    });

    const cool = res.indicators.find((i) => i.code === "nocturnal_cooling")!;
    assert.equal(cool.status, "available");
    assert.equal(res.coolingDetected, true);
    assert.equal(res.coolingRunNights, 3);
    assert.match(cool.detail, /Intra-nuit \(2027-01-01\)/);
    assert.match(cool.detail, /Inter-nuits : baisse de 3,0 °C sur 3 nuits consécutives/);
  });

  it("ne conclut pas à une brise marine en secteur continental (est / harmattan)", () => {
    const hourly = buildMultiDayHourly("2026-12-28", 1, (_d, h) => ({
      temp: 25,
      rh: 30,
      wind: h >= 13 && h <= 19 ? 28 : 12,
      dir: 80, // Secteur Est (continental / harmattan, NON océanique)
      precip: 0,
    }));
    const res = computeComfortAssessment({
      currentTimeIso: "2026-12-28T11:00",
      tempC: 25,
      humidityPct: 30,
      windKmh: 18,
      windDirDeg: 80,
      openMeteoFeelsLikeC: 22,
      hourly,
      stations: [
        {
          icaoId: "GOOY",
          label: "GOOY · Yoff-Senghor",
          observedAt: "2026-12-28T10:00:00.000Z",
          temperatureC: 23,
          humidityPct: 35,
          windKmh: 19,
          windDirection: "ENE",
        },
        {
          icaoId: "GOBD",
          label: "GOBD · Diass",
          observedAt: "2026-12-28T10:00:00.000Z",
          temperatureC: 27,
          humidityPct: 20,
          windKmh: 14,
          windDirection: "E",
        },
      ],
    });
    const breeze = res.indicators.find((i) => i.code === "sea_breeze")!;
    assert.equal(breeze.status, "available");
    assert.match(breeze.detail, /brise marine non confirmée/i);
    assert.match(breeze.detail, /GOOY/);
    assert.match(breeze.detail, /GOBD/);
  });

  it("confirme la signature de brise marine en secteur océanique avec renforcement", () => {
    const hourly = buildMultiDayHourly("2026-12-28", 1, (_d, h) => ({
      temp: 24,
      rh: 65,
      wind: h >= 13 && h <= 19 ? 24 : 10,
      dir: 315, // NO — secteur océanique Dakar
      precip: 0,
    }));
    const res = computeComfortAssessment({
      currentTimeIso: "2026-12-28T11:00",
      tempC: 24,
      humidityPct: 65,
      windKmh: 14,
      windDirDeg: 315,
      openMeteoFeelsLikeC: 23,
      hourly,
    });
    const breeze = res.indicators.find((i) => i.code === "sea_breeze")!;
    assert.equal(breeze.status, "available");
    assert.match(breeze.detail, /compatible avec une brise de mer/i);
  });

  it("refuse une transition saisonnière à partir d'une seule journée", () => {
    const hourly = buildMultiDayHourly("2026-12-28", 1, () => ({
      temp: 23,
      rh: 55,
      wind: 14,
      dir: 300,
      precip: 0,
    }));
    const res = computeComfortAssessment({
      currentTimeIso: "2026-12-28T12:00",
      tempC: 23,
      humidityPct: 55,
      windKmh: 14,
      windDirDeg: 300,
      openMeteoFeelsLikeC: 22,
      hourly,
    });
    const season = res.indicators.find((i) => i.code === "seasonal_transition")!;
    assert.equal(season.status, "insufficient_data");
    assert.equal(season.value, "—");
  });

  it("détecte une tendance vers des conditions plus fraîches et plus sèches sur plusieurs jours", () => {
    const hourly = buildMultiDayHourly("2026-12-20", 12, (_d, h, idx) => ({
      temp: idx < 6 ? 27.5 : 24.0,
      rh: idx < 6 ? 72 : 48,
      wind: 15,
      dir: 320,
      precip: idx === 2 && h === 12 ? 4.0 : 0,
    }));
    const res = computeComfortAssessment({
      currentTimeIso: "2026-12-28T12:00",
      tempC: 24,
      humidityPct: 48,
      windKmh: 15,
      windDirDeg: 320,
      openMeteoFeelsLikeC: 23,
      hourly,
    });
    const season = res.indicators.find((i) => i.code === "seasonal_transition")!;
    assert.equal(season.status, "available");
    assert.match(season.detail, /plus fraîches et plus sèches/i);
    assert.match(season.detail, /pluie 4,0 mm/i);
  });
});
