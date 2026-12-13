import test from "node:test";
import assert from "node:assert/strict";
import { validateCityData } from "../app/lib/quality.ts";

// 한국 시간 생성
function koreanTime(minutesAgo = 0) {
  return new Date(
    Date.now() + (540 - minutesAgo) * 60000
  )
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}

// 정상 테스트 데이터 생성
function createNormalData() {
  return {
    areaName: "광화문·덕수궁",
    areaCode: "POI009",

    population: {
      congestion: "여유",
      min: "22000",
      max: "24000",
      maleRate: "46.1",
      femaleRate: "53.9",
      replaced: "N",
      updatedAt: koreanTime(),
    },

    weather: {
      temperature: "7.1",
      humidity: "95",
      precipitation: "4.6mm",
      pm25: "21",
      pm10: "28",
      updatedAt: koreanTime(),
    },
  };
}

// 정상 데이터 테스트
test("정상 데이터 - 전체 규칙 통과", () => {
  const result = validateCityData(createNormalData());

  assert.equal(result.score, 100);
  assert.equal(result.passed, 10);
  assert.equal(result.failed, 0);
  assert.equal(result.warnings, 0);
});

// 오류 및 주의 상황 정의
const cases = [
  ["DQ-01", "결측값", (d) => {
    d.weather.temperature = null;
  }],

  ["DQ-02", "음수 인구", (d) => {
    d.population.min = "-100";
  }],

  ["DQ-03", "인구 정합성 오류", (d) => {
    d.population.min = "30000";
  }],

  ["DQ-04", "인구 비율 오류", (d) => {
    d.population.maleRate = "70";
  }],

  ["DQ-05", "습도 범위 오류", (d) => {
    d.weather.humidity = "120";
  }],

  ["DQ-06", "음수 미세먼지", (d) => {
    d.weather.pm25 = "-10";
  }],

  ["DQ-07", "인구 갱신 지연", (d) => {
    d.population.updatedAt = koreanTime(120);
  }],

  ["DQ-08", "날씨 갱신 지연", (d) => {
    d.weather.updatedAt = koreanTime(180);
  }],

  ["DQ-09", "잘못된 혼잡도", (d) => {
    d.population.congestion = "알수없음";
  }],

  ["DQ-10", "대체 데이터 사용", (d) => {
    d.population.replaced = "Y";
  }],
];

// 각 규칙별 자동 테스트
for (const [id, name, modify] of cases) {
  test(`${id} - ${name}`, () => {
    const data = createNormalData();

    // 의도적으로 비정상 데이터 생성
    modify(data);

    const result = validateCityData(data);

    const rule = result.rules.find(
      (r) => r.id === id
    );

    const expected =
      id === "DQ-10" ? "warning" : "fail";

    assert.equal(rule.status, expected);

    assert.equal(
      result.score,
      id === "DQ-10" ? 95 : 90
    );
  });
}