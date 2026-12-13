import test from "node:test";
import assert from "node:assert/strict";
import { calculateRecommendation } from "../app/lib/recommendation.ts";

// 기본 테스트 데이터 생성
function createData(
  congestion = "여유",
  precipitation = "0mm",
  pm25 = "10"
) {
  return {
    population: {
      congestion,
    },
    weather: {
      precipitation,
      pm25,
    },
  };
}

const normalQuality = {
  failed: 0,
  warnings: 0,
};

// 1. 최적 방문 환경
test("최적 방문 환경 - 100점", () => {
  const result = calculateRecommendation(
    createData(),
    normalQuality
  );

  assert.equal(result.score, 100);
  assert.equal(result.grade, "방문 추천");
});

// 2. 실제 수집 데이터 기반
test("실제 수집 사례 - 70점", () => {
  const result = calculateRecommendation(
    createData("여유", "4.6mm", "21"),
    normalQuality
  );

  assert.equal(result.score, 70);
  assert.equal(result.grade, "방문 가능");

  assert.deepEqual(result.breakdown, {
    congestion: 50,
    rain: 5,
    air: 15,
  });
});

// 3. 최악의 평가 조건
test("혼잡 및 강수, 대기질 악화 - 0점", () => {
  const result = calculateRecommendation(
    createData("붐빔", "10mm", "100"),
    normalQuality
  );

  assert.equal(result.score, 0);
  assert.equal(result.grade, "방문 주의");
});

// 4. 강수 없음 문자열 처리
test("강수 없음 문자열 처리", () => {
  const result = calculateRecommendation(
    createData("여유", "강수없음", "10"),
    normalQuality
  );

  assert.equal(result.score, 100);
});

// 5. 강수량 경계값 검증
test("강수량 경계값 검증", () => {
  const cases = [
    ["0mm", 30],
    ["1mm", 20],
    ["1.1mm", 5],
    ["4.9mm", 5],
    ["5mm", 0],
  ];

  for (const [rain, expected] of cases) {
    const result = calculateRecommendation(
      createData("여유", rain, "10"),
      normalQuality
    );

    assert.equal(result.breakdown.rain, expected);
  }
});

// 6. 초미세먼지 경계값 검증
test("초미세먼지 경계값 검증", () => {
  const cases = [
    ["15", 20],
    ["16", 15],
    ["35", 15],
    ["36", 5],
    ["75", 5],
    ["76", 0],
  ];

  for (const [pm25, expected] of cases) {
    const result = calculateRecommendation(
      createData("여유", "0mm", pm25),
      normalQuality
    );

    assert.equal(result.breakdown.air, expected);
  }
});

// 7. 데이터 품질 오류 발생
test("품질 오류 발생 - 추천 보류", () => {
  const result = calculateRecommendation(
    createData(),
    { failed: 1, warnings: 0 }
  );

  assert.equal(result.score, null);
  assert.equal(result.grade, "추천 보류");
});

// 8. 데이터 품질 주의 발생
test("품질 주의 발생 - 경고 메시지", () => {
  const result = calculateRecommendation(
    createData(),
    { failed: 0, warnings: 1 }
  );

  assert.equal(result.score, 100);
  assert.ok(result.message.includes("주의"));
});

// 9. 잘못된 강수량
test("강수량 형식 오류 - 추천 보류", () => {
  const result = calculateRecommendation(
    createData("여유", "잘못된 값", "10"),
    normalQuality
  );

  assert.equal(result.score, null);
  assert.equal(result.grade, "추천 보류");
});

// 10. 초미세먼지 결측
test("초미세먼지 결측 - 추천 보류", () => {
  const result = calculateRecommendation(
    createData("여유", "0mm", null),
    normalQuality
  );

  assert.equal(result.score, null);
  assert.equal(result.grade, "추천 보류");
});

// 11. 잘못된 혼잡도
test("혼잡도 오류 - 추천 보류", () => {
  const result = calculateRecommendation(
    createData("알수없음", "0mm", "10"),
    normalQuality
  );

  assert.equal(result.score, null);
  assert.equal(result.grade, "추천 보류");
});