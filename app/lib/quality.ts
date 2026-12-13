type CityData = {
  areaName: unknown;
  areaCode: unknown;
  population: Record<string, unknown>;
  weather: Record<string, unknown>;
};

type Status = "pass" | "fail" | "warning";

// 결측값 확인
function hasValue(value: unknown): boolean {
  return (
    value !== null &&
    value !== undefined &&
    String(value).trim() !== ""
  );
}

// 문자열을 숫자로 변환
function toNumber(value: unknown): number | null {
  if (!hasValue(value)) return null;

  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

// 데이터 갱신 시간 검사 (한국 시간 기준)
function isFresh(
  value: unknown,
  limitMinutes: number
): boolean {
  if (typeof value !== "string") return false;

  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)) {
    return false;
  }

  const timestamp = Date.parse(
    value.replace(" ", "T") + ":00+09:00"
  );

  if (!Number.isFinite(timestamp)) return false;

  const minutes = (Date.now() - timestamp) / 60000;

  return minutes >= -5 && minutes <= limitMinutes;
}

// 검사 결과 생성
function check(
  id: string,
  name: string,
  condition: boolean
) {
  return {
    id,
    name,
    status: (condition ? "pass" : "fail") as Status,
  };
}

// 데이터 품질검증 엔진
export function validateCityData(data: CityData) {
  const p = data.population;
  const w = data.weather;

  const min = toNumber(p.min);
  const max = toNumber(p.max);
  const male = toNumber(p.maleRate);
  const female = toNumber(p.femaleRate);
  const humidity = toNumber(w.humidity);
  const pm25 = toNumber(w.pm25);
  const pm10 = toNumber(w.pm10);

  const requiredFields = [
    data.areaName,
    data.areaCode,
    p.congestion,
    p.min,
    p.max,
    p.maleRate,
    p.femaleRate,
    p.replaced,
    p.updatedAt,
    w.temperature,
    w.humidity,
    w.precipitation,
    w.pm25,
    w.pm10,
    w.updatedAt,
  ];

  const allowedCongestion = [
    "여유",
    "보통",
    "약간 붐빔",
    "붐빔",
  ];

  const rules = [
    check(
      "DQ-01",
      "필수 데이터 결측 검사",
      requiredFields.every(hasValue)
    ),

    check(
      "DQ-02",
      "인구수 범위 검사",
      min !== null && max !== null &&
      min >= 0 && max >= 0
    ),

    check(
      "DQ-03",
      "최소·최대 인구 정합성 검사",
      min !== null && max !== null && min <= max
    ),

    check(
      "DQ-04",
      "성별 인구 비율 검사",
      male !== null && female !== null &&
      male >= 0 && male <= 100 &&
      female >= 0 && female <= 100 &&
      Math.abs(male + female - 100) <= 1
    ),

    check(
      "DQ-05",
      "습도 범위 검사",
      humidity !== null &&
      humidity >= 0 && humidity <= 100
    ),

    check(
      "DQ-06",
      "미세먼지 범위 검사",
      pm25 !== null && pm10 !== null &&
      pm25 >= 0 && pm10 >= 0
    ),

    check(
      "DQ-07",
      "인구데이터 최신성 검사",
      isFresh(p.updatedAt, 60)
    ),

    check(
      "DQ-08",
      "날씨데이터 최신성 검사",
      isFresh(w.updatedAt, 120)
    ),

    check(
      "DQ-09",
      "혼잡도 유효성 검사",
      allowedCongestion.includes(
        String(p.congestion)
      )
    ),

    {
      id: "DQ-10",
      name: "대체 데이터 사용 검사",
      status: (
        p.replaced === "N"
          ? "pass"
          : p.replaced === "Y"
          ? "warning"
          : "fail"
      ) as Status,
    },
  ];

  const passed = rules.filter(
    (rule) => rule.status === "pass"
  ).length;

  const failed = rules.filter(
    (rule) => rule.status === "fail"
  ).length;

  const warnings = rules.filter(
    (rule) => rule.status === "warning"
  ).length;

  const score = Math.round(
    ((passed + warnings * 0.5) / rules.length) * 100
  );

  return {
    score,
    totalRules: rules.length,
    passed,
    failed,
    warnings,
    checkedAt: new Date().toISOString(),
    rules,
  };
}