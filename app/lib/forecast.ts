type ForecastItem = {
  time: string;
  congestion: string;
  min: number;
  max: number;
  average: number;
  timestamp: number;
};

const congestionRank: Record<string, number> = {
  "여유": 0,
  "보통": 1,
  "약간 붐빔": 2,
  "붐빔": 3,
};

function parsePopulation(
  value: unknown
): number | null {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return null;
  }

  if (String(value).trim() === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= 0
    ? number
    : null;
}

export function recommendVisitTime(
  forecast: unknown
) {
  const now = Date.now();
  const limit = now + 6 * 60 * 60 * 1000;

  const items: ForecastItem[] = [];

  if (Array.isArray(forecast)) {
    for (const item of forecast) {
      if (!item || typeof item !== "object") {
        continue;
      }

      const time = item.FCST_TIME;
      const congestion = item.FCST_CONGEST_LVL;

      const min = parsePopulation(
        item.FCST_PPLTN_MIN
      );

      const max = parsePopulation(
        item.FCST_PPLTN_MAX
      );

  
      if (
        typeof time !== "string" ||
        !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(time)
      ) {
        continue;
      }

      const timestamp = Date.parse(
        time.replace(" ", "T") + ":00+09:00"
      );

      
      if (
        !Number.isFinite(timestamp) ||
        timestamp <= now ||
        timestamp > limit
      ) {
        continue;
      }

      
      if (
        typeof congestion !== "string" ||
        !Object.hasOwn(congestionRank, congestion)
      ) {
        continue;
      }

      
      if (
        min === null ||
        max === null ||
        min > max
      ) {
        continue;
      }

      items.push({
        time,
        congestion,
        min,
        max,
        average: Math.round((min + max) / 2),
        timestamp,
      });
    }
  }

  
  items.sort(
    (a, b) => a.timestamp - b.timestamp
  );

  
  const ranked = [...items].sort((a, b) => {
    const difference =
      congestionRank[a.congestion] -
      congestionRank[b.congestion];

    return difference ||
      a.timestamp - b.timestamp;
  });

  const best = ranked[0] ?? null;

  return {
    recommendedTime: best?.time ?? null,

    congestion: best?.congestion ?? null,

    populationMin: best?.min ?? null,

    populationMax: best?.max ?? null,

    message: best
      ? "향후 6시간 중 상대적으로 혼잡도가 낮은 시간입니다."
      : "유효한 미래 인구 예측 데이터가 없습니다.",

    forecast: items.map((item) => ({
      time: item.time,
      congestion: item.congestion,
      min: item.min,
      max: item.max,
      average: item.average,
    })),
  };
}
