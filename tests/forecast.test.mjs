import test from "node:test";
import assert from "node:assert/strict";
import { recommendVisitTime } from "../app/lib/forecast.ts";

// 한국 시간 기준 예측 시간 생성
function futureTime(minutes) {
  return new Date(
    Date.now() + (540 + minutes) * 60000
  )
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}

// 테스트용 예측 데이터 생성
function createForecast(
  minutes,
  congestion = "여유",
  min = "22000",
  max = "24000"
) {
  return {
    FCST_TIME: futureTime(minutes),
    FCST_CONGEST_LVL: congestion,
    FCST_PPLTN_MIN: min,
    FCST_PPLTN_MAX: max,
  };
}

// 1. 가장 낮은 혼잡도 추천
test("가장 낮은 혼잡도 우선 추천", () => {
  const data = [
    createForecast(60, "붐빔"),
    createForecast(120, "보통"),
    createForecast(180, "여유"),
  ];

  const result = recommendVisitTime(data);

  assert.equal(result.congestion, "여유");
  assert.equal(
    result.recommendedTime,
    data[2].FCST_TIME
  );
});

// 2. 동일 혼잡도에서 빠른 시간 추천
test("동일 혼잡도 - 빠른 시간 추천", () => {
  const data = [
    createForecast(180),
    createForecast(60),
    createForecast(120),
  ];

  const result = recommendVisitTime(data);

  assert.equal(
    result.recommendedTime,
    data[1].FCST_TIME
  );
});

// 3. 과거 시간 제외
test("이미 지난 시간 제외", () => {
  const data = [
    createForecast(-60),
    createForecast(60, "보통"),
  ];

  const result = recommendVisitTime(data);

  assert.equal(result.forecast.length, 1);
  assert.equal(result.congestion, "보통");
});

// 4. 6시간 초과 데이터 제외
test("6시간 초과 예측 데이터 제외", () => {
  const data = [
    createForecast(60, "보통"),
    createForecast(420, "여유"),
  ];

  const result = recommendVisitTime(data);

  assert.equal(result.forecast.length, 1);
  assert.equal(result.congestion, "보통");
});

// 5. 인구 정합성 오류 제외
test("최소·최대 인구 정합성 오류 제외", () => {
  const data = [
    createForecast(60, "여유", "30000", "20000"),
    createForecast(120, "보통"),
  ];

  const result = recommendVisitTime(data);

  assert.equal(result.forecast.length, 1);
  assert.equal(result.congestion, "보통");
});

// 6. 예측 데이터 결측
test("예측 데이터 결측 - 추천 보류", () => {
  const result = recommendVisitTime(null);

  assert.equal(result.recommendedTime, null);
  assert.equal(result.forecast.length, 0);
});

// 7. 잘못된 혼잡도 제외
test("잘못된 혼잡도 데이터 제외", () => {
  const data = [
    createForecast(60, "알수없음"),
  ];

  const result = recommendVisitTime(data);

  assert.equal(result.recommendedTime, null);
});

// 8. 평균 예상 인구 계산
test("평균 예상 인구 계산", () => {
  const data = [
    createForecast(60, "여유", "22000", "24000"),
  ];

  const result = recommendVisitTime(data);

  assert.equal(result.forecast[0].average, 23000);
});

// 9. 예측 시간순 정렬
test("예측 데이터 시간순 정렬", () => {
  const data = [
    createForecast(180),
    createForecast(60),
    createForecast(120),
  ];

  const result = recommendVisitTime(data);

  assert.deepEqual(
    result.forecast.map((item) => item.time),
    [
      data[1].FCST_TIME,
      data[2].FCST_TIME,
      data[0].FCST_TIME,
    ]
  );
});