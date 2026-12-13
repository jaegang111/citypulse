type CityData = {
  population: Record<string, unknown>;
  weather: Record<string, unknown>;
};

type QualityResult = {
  failed: number;
  warnings: number;
};

// 강수량 문자열을 숫자로 변환
function parseRain(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  const text = String(value).trim();

  if (text.replace(/\s/g, "") === "강수없음") {
    return 0;
  }

  const match = text.match(
    /^(\d+(?:\.\d+)?)\s*(?:mm)?$/
  );

  if (!match) return null;

  const number = Number(match[1]);

  return Number.isFinite(number) ? number : null;
}

// 방문 적합도 계산
export function calculateRecommendation(
  data: CityData,
  quality: QualityResult
) {
  // 품질 오류 발생 시 추천 보류
  if (quality.failed > 0) {
    return {
      score: null,
      grade: "추천 보류",
      message: "데이터 품질 오류가 발견되었습니다.",
      breakdown: null,
    };
  }

  const congestionScores: Record<string, number> = {
    "여유": 50,
    "보통": 35,
    "약간 붐빔": 20,
    "붐빔": 0,
  };

  const congestion = String(
    data.population.congestion
  );

  const rain = parseRain(
    data.weather.precipitation
  );

  const pm25 = Number(data.weather.pm25);

  if (
    !Object.hasOwn(congestionScores, congestion) ||
    rain === null ||
    data.weather.pm25 === null ||
    data.weather.pm25 === undefined ||
    String(data.weather.pm25).trim() === "" ||
    !Number.isFinite(pm25) ||
    pm25 < 0
  ) {
    return {
      score: null,
      grade: "추천 보류",
      message: "추천에 필요한 데이터를 확인할 수 없습니다.",
      breakdown: null,
    };
  }

  // 혼잡도 점수
  const congestionScore =
    congestionScores[congestion];

  // 강수량 점수
  const rainScore =
    rain === 0 ? 30 :
    rain <= 1 ? 20 :
    rain < 5 ? 5 : 0;

  // 대기질 점수
  const airScore =
    pm25 <= 15 ? 20 :
    pm25 <= 35 ? 15 :
    pm25 <= 75 ? 5 : 0;

  const score =
    congestionScore + rainScore + airScore;

  const grade =
    score >= 80 ? "방문 추천" :
    score >= 60 ? "방문 가능" :
    "방문 주의";

  let message =
    score >= 80
      ? "현재 방문 환경이 비교적 양호합니다."
      : score >= 60
      ? "혼잡도와 날씨를 확인한 후 방문하세요."
      : "다른 지역이나 시간대도 고려해 보세요.";

  if (quality.warnings > 0) {
    message += " 일부 데이터에 주의가 필요합니다.";
  }

  return {
    score,
    grade,
    message,

    breakdown: {
      congestion: congestionScore,
      rain: rainScore,
      air: airScore,
    },
  };
}