"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";

const AREAS = ["광화문·덕수궁", "강남역", "홍대 관광특구", "명동 관광특구", "여의도한강공원"] as const;
type Area = (typeof AREAS)[number];
const REFRESH_MINUTES = 10;
type Value = string | number | null;
type CityData = {
  areaName: string;
  population: { congestion: string | null; min: Value; max: Value; updatedAt: string | null };
  weather: { temperature: Value; humidity: Value; precipitation: Value; pm25: Value; pm10: Value; updatedAt: string | null };
  quality: { score: number; totalRules: number; passed: number; failed: number; warnings: number; checkedAt: string; rules: { id: string; name: string; status: string }[] };
  recommendation: { score: number | null; grade: string; message: string; breakdown: { congestion: number; rain: number; air: number } | null };
  visitTime: { recommendedTime: string | null; congestion: string | null; populationMin: number | null; populationMax: number | null; message: string; forecast: { time: string; congestion: string; min: number; max: number; average: number }[] };
};
type Result = { area: Area; data: CityData | null; error: string | null };

function display(value: Value | undefined, unit = "") {
  return value == null || String(value).trim() === "" ? "—" : `${value}${unit}`;
}
function number(value: Value | undefined) {
  if (value == null || String(value).trim() === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("ko-KR") : "—";
}
function koreanTime(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }) : "—";
}
function scoreTone(score: number | null) {
  return score == null ? "neutral" : score >= 80 ? "good" : score >= 60 ? "caution" : "bad";
}
function qualityTone(q: CityData["quality"]) {
  return q.failed > 0 ? "bad" : q.warnings > 0 ? "caution" : "good";
}

export default function Home() {
  const [area, setArea] = useState<Area>(AREAS[0]);
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running || controller.signal.aborted) return;
      running = true;
      const next = await Promise.all(AREAS.map(async (name): Promise<Result> => {
        try {
          const response = await fetch(`/api/citydata?area=${encodeURIComponent(name)}`, { cache: "no-store", signal: controller.signal });
          const payload = await response.json();
          if (!response.ok || !payload?.quality || !payload?.recommendation || !payload?.visitTime) {
            throw new Error(typeof payload?.error === "string" ? payload.error : "데이터 응답을 확인할 수 없습니다.");
          }
          return { area: name, data: payload as CityData, error: null };
        } catch (err) {
          return { area: name, data: null, error: err instanceof Error ? err.message : "수집 실패" };
        }
      }));
      if (!controller.signal.aborted) {
        setResults(next);
        setLastChecked(new Date().toISOString());
        setLoading(false);
      }
      running = false;
    }
    void load();
    const timer = window.setInterval(() => {
      if (!running && !controller.signal.aborted && !document.hidden) {
        setLoading(true);
        void load();
      }
    }, REFRESH_MINUTES * 60_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [refresh]);

  const selected = results.find((r) => r.area === area);
  const data = selected?.data;
  const available = results.filter((r) => r.data !== null).length;
  const ranked = results.filter((r) => r.data && r.data.recommendation.score !== null).sort((a, b) => b.data!.recommendation.score! - a.data!.recommendation.score!);
  const unranked = results.filter((r) => !r.data || r.data.recommendation.score === null);
  const forecast = data?.visitTime.forecast ?? [];
  const maxPopulation = Math.max(1, ...forecast.map((item) => item.average));
  const top = ranked[0];

  return (
    <main className={styles.dashboard}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.brand}><span className={styles.mark} aria-hidden="true">⌁</span><div><h1>CityPulse<span>.</span></h1></div></div>
          <div className={styles.live} data-tone={loading ? "neutral" : available === 5 ? "good" : available ? "caution" : "bad"}><i />{loading ? "데이터 수집 중" : available === 5 ? "API 연동 정상" : available ? "일부 지역 수집 실패" : "데이터 수집 실패"}</div>
        </header>
        <section className={styles.intro}>
          <p className={styles.eyebrow}>SEOUL · URBAN INTELLIGENCE</p>
          <h2>실시간 도시 모니터링</h2>
          
        </section>
        <div className={styles.toolbar}>
          <label>조회 지역<select value={area} onChange={(e) => setArea(e.target.value as Area)}>{AREAS.map((name) => <option key={name}>{name}</option>)}</select></label>
          <button type="button" disabled={loading} onClick={() => { setLoading(true); setRefresh((n) => n + 1); }}>↻ {loading ? "수집 중…" : "지금 갱신"}</button>
          <div className={styles.timestamp} aria-live="polite">{loading ? "수집 중 · 기존 결과는 직전 조회 기준" : `최근 조회 ${koreanTime(lastChecked)}`}<small>화면 활성 시 {REFRESH_MINUTES}분마다 자동 조회</small></div>
        </div>
        {loading && !results.length && <div className={styles.notice} role="status">서울시 실시간 데이터를 수집하고 있습니다.</div>}

        {results.length > 0 && <section className={styles.panel}>
          <div className={styles.sectionHead}><div><p className={styles.eyebrow}>AREA COMPARISON</p><h2>서울 주요 지역 비교</h2><p>수집 성공 {available}/5곳 · 점수 산출 {ranked.length}/5곳</p></div>{top && <span className={styles.pill} data-tone="good">최고 점수: {top.area} {top.data!.recommendation.score}점{ranked.filter(r => r.data!.recommendation.score === top.data!.recommendation.score).length > 1 ? " (공동 최고)" : ""}</span>}</div>
          <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>순위</th><th>지역</th><th>혼잡도</th><th>방문 적합도</th><th>품질 점수</th><th>상태</th></tr></thead><tbody>
            {[...ranked, ...unranked].map((r) => {
              const d = r.data;
              const s = d?.recommendation.score ?? null;
              const rank = s == null ? "—" : ranked.findIndex(x => x.data!.recommendation.score === s) + 1;
              return <tr key={r.area} data-selected={r.area === area}><td>{rank}</td><td><button className={styles.areaLink} type="button" onClick={() => setArea(r.area)}>{r.area}</button></td><td>{d?.population.congestion ?? "—"}</td><td><span className={styles.pill} data-tone={scoreTone(s)}>{s == null ? "—" : `${s}점`}</span></td><td>{d ? `${d.quality.score}점` : "—"}</td><td>{r.error ? "수집 실패" : d?.recommendation.grade ?? "—"}</td></tr>;
            })}
          </tbody></table></div><p className={styles.note}>점수가 산출된 지역만 순위를 부여하며, 동점은 공동 순위입니다. 수집 실패 또는 추천 보류 지역은 순위에서 제외합니다.</p>
        </section>}

        {selected?.error && <div className={styles.notice} role="alert"><strong>{area} 데이터 수집 실패</strong><p>{selected.error}</p><p>지금 갱신 버튼을 눌러 다시 조회할 수 있습니다.</p></div>}
        {data && <>
          <div className={styles.sectionHead}><div><p className={styles.eyebrow}>AREA DETAIL</p><h2>{area}</h2></div><small>품질 검사 {koreanTime(data.quality.checkedAt)}</small></div>
          <section className={styles.summary}>
            <article className={styles.card}><p>방문 적합도</p><h3 data-tone={scoreTone(data.recommendation.score)}>{data.recommendation.score === null ? "산출 보류" : `${data.recommendation.score}점`}</h3><strong>{data.recommendation.grade}</strong><small>{data.recommendation.message}</small></article>
            <article className={styles.card}><p>데이터 품질 점수</p><h3 data-tone={qualityTone(data.quality)}>{data.quality.score}점</h3><strong>정상 {data.quality.passed}/{data.quality.totalRules}개</strong><small>오류 {data.quality.failed}건 · 주의 {data.quality.warnings}건</small></article>
            <article className={styles.card}><p>실시간 추정 인구</p><h3 className={styles.population}>{number(data.population.min)}~{number(data.population.max)}<span>명</span></h3><strong>혼잡도: {data.population.congestion ?? "—"}</strong><small>갱신: {data.population.updatedAt ?? "—"}</small></article>
            <article className={styles.card}><p>추천 방문 시간</p><h3>{data.visitTime.recommendedTime?.slice(11, 16) ?? "—"}</h3><strong>예상 혼잡도: {data.visitTime.congestion ?? "—"}</strong><small>{data.visitTime.recommendedTime ?? data.visitTime.message}</small></article>
          </section>
          <section className={styles.panel}>
            <div className={styles.sectionHead}><div><p className={styles.eyebrow}>ENVIRONMENT</p><h2>실시간 환경 정보</h2></div><small>갱신: {data.weather.updatedAt ?? "—"}</small></div>
            <div className={styles.weatherGrid}>{[["기온",display(data.weather.temperature,"°C")],["습도",display(data.weather.humidity,"%")],["강수량",display(data.weather.precipitation)],["초미세먼지",display(data.weather.pm25,"㎍/㎥")],["미세먼지",display(data.weather.pm10,"㎍/㎥")]].map(([label,value]) => <div className={styles.metric} key={label}><p>{label}</p><strong>{value}</strong></div>)}</div>
          </section>
          <div className={styles.twoColumns}>
            <section className={styles.panel}><div className={styles.sectionHead}><div><p className={styles.eyebrow}>RECOMMENDATION</p><h2>방문 적합도 산출 근거</h2></div></div>
              {data.recommendation.breakdown ? ([ ["인구 혼잡도",data.recommendation.breakdown.congestion,50], ["강수량",data.recommendation.breakdown.rain,30], ["초미세먼지",data.recommendation.breakdown.air,20] ] as [string,number,number][]).map(([label,score,max]) => <div key={label} className={styles.progressRow}><div><span>{label}</span><strong>{score}/{max}점</strong></div><div className={styles.track}><i style={{width:`${score/max*100}%`}} /></div></div>) : <p className={styles.note}>{data.recommendation.message}</p>}
              <p className={styles.note}>품질 오류가 있거나 필수 입력을 해석할 수 없으면 현재 방문 추천을 보류합니다.</p>
            </section>
            <section className={styles.panel}><div className={styles.sectionHead}><div><p className={styles.eyebrow}>FORECAST</p><h2>향후 6시간 인구 예측</h2></div></div>
              {forecast.length ? <div className={styles.chart} aria-label="시간별 예상 인구 평균 막대그래프">{forecast.map((item,index) => <div className={styles.chartColumn} key={`${item.time}-${index}`}><b>{number(item.average)}</b><div className={styles.barSpace}><i data-best={item.time === data.visitTime.recommendedTime} style={{height:`${item.average/maxPopulation*100}%`}} /></div><span>{item.time.slice(11,16)}</span><small>{item.congestion}</small></div>)}</div> : <p className={styles.note}>유효한 미래 예측 데이터가 없습니다.</p>}
              <p className={styles.note}>최소·최대 예측 인구의 평균입니다. 진한 파란색 막대는 추천 시간이며, 미래 날씨는 반영하지 않습니다. 실제 인구와 다를 수 있습니다.</p>
              {data.quality.failed > 0 && <p className={styles.note} data-tone="caution">현재 데이터 품질 오류가 있습니다. 예측 추천은 참고용으로 확인하세요.</p>}
            </section>
          </div>
          <section className={styles.panel}><div className={styles.sectionHead}><div><p className={styles.eyebrow}>DATA QUALITY</p><h2>데이터 품질검증 현황</h2><p>검증 규칙별 실행 결과</p></div><span className={styles.pill} data-tone={qualityTone(data.quality)}>{data.quality.passed}/{data.quality.totalRules} PASS</span></div>
            <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>규칙 ID</th><th>검증 항목</th><th>결과</th></tr></thead><tbody>{data.quality.rules.map(rule => <tr key={rule.id}><td>{rule.id}</td><td>{rule.name}</td><td><span className={styles.pill} data-tone={rule.status === "pass" ? "good" : rule.status === "warning" ? "caution" : "bad"}>{rule.status.toUpperCase()}</span></td></tr>)}</tbody></table></div>
            
          </section>
        </>}
        <footer className={styles.footer}><strong>CityPulse</strong> · 데이터 출처: 서울 열린데이터광장 실시간 도시데이터 API<br/></footer>
      </div>
    </main>
  );
}
