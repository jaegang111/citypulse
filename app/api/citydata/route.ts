import { NextResponse } from "next/server";
import { validateCityData } from "../../lib/quality";
import { calculateRecommendation } from "../../lib/recommendation";
import { recommendVisitTime } from "../../lib/forecast";

export async function GET(request: Request) {
  const apiKey = process.env.SEOUL_API_KEY;

  const { searchParams } = new URL(request.url);
  const area = searchParams.get("area") || "광화문·덕수궁";

  const allowedAreas = [
    "광화문·덕수궁",
    "강남역",
    "홍대 관광특구",
    "명동 관광특구",
    "여의도한강공원",
  ];

  if (!allowedAreas.includes(area)) {
    return NextResponse.json(
      { error: "지원하지 않는 지역입니다." },
      { status: 400 }
    );
  }

  if (!apiKey) {
    return NextResponse.json(
      { error: "API 인증키가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  const url = `http://openapi.seoul.go.kr:8088/${apiKey}/json/citydata/1/5/${encodeURIComponent(area)}`;

  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error("API 요청 실패");
    }

    const data = await response.json();

    if (data.RESULT?.["RESULT.CODE"] !== "INFO-000") {
      throw new Error("API 응답 오류");
    }

    const city = data.CITYDATA;
const population = city?.LIVE_PPLTN_STTS?.[0];

const weather = Array.isArray(city?.WEATHER_STTS)
  ? city.WEATHER_STTS[0]
  : city?.WEATHER_STTS;

  

const result = {
  areaName: city?.AREA_NM ?? null,
  areaCode: city?.AREA_CD ?? null,

  population: {
    congestion: population?.AREA_CONGEST_LVL ?? null,
    min: population?.AREA_PPLTN_MIN ?? null,
    max: population?.AREA_PPLTN_MAX ?? null,
    maleRate: population?.MALE_PPLTN_RATE ?? null,
    femaleRate: population?.FEMALE_PPLTN_RATE ?? null,
    replaced: population?.REPLACE_YN ?? null,
    updatedAt: population?.PPLTN_TIME ?? null,
  },

  weather: {
    temperature: weather?.TEMP ?? null,
    humidity: weather?.HUMIDITY ?? null,
    precipitation:
      weather?.PRECIPITATION === "-" &&
      weather?.PRECPT_TYPE === "없음"
        ? "0mm"
        : weather?.PRECIPITATION ?? null,
    pm25: weather?.PM25 ?? null,
    pm10: weather?.PM10 ?? null,
    updatedAt: weather?.WEATHER_TIME ?? null,
  },

  forecast: population?.FCST_PPLTN ?? null,
};

const quality = validateCityData(result);

const recommendation =
  calculateRecommendation(result, quality);

const visitTime = recommendVisitTime(
  result.forecast
);

return NextResponse.json({
  ...result,
  quality,
  recommendation,
  visitTime,
});


  } catch {
    return NextResponse.json(
      { error: "서울시 실시간 데이터를 가져오지 못했습니다." },
      { status: 502 }
    );
  }
}