// 시연(#/demo): 발표 자료 속 휴대폰 화면에서 바로 플레이 화면이 뜨도록 연습 시즌을 만든다.
// 이 탭의 sessionStorage 에만 두므로 내 진행 중인 판은 그대로다.
import { useEffect, useState } from "react";
import { ErrorState, Loading } from "../components/ui";
import { api } from "../lib/api";
import { go, query } from "../lib/router";
import type { RunOut } from "../lib/types";
import { demoKey } from "./Play";

/** #/demo?at=last — 마지막 주 직전까지 미리 진행한 판(발표에서 결산과 '정체 공개'를 바로 보여 주려고).
 *  첫 주에 유튜브 화제 상위 3종목을 나눠 사고 그대로 들고 간다. 결과는 고르지 않는다 — 열 때마다 새 시장이다 */
async function toLastWeek(r: RunOut): Promise<void> {
  const hot = r.view.assets.filter((a) => a.k !== r.view.etf && !a.locked).sort((a, b) => b.hype - a.hype).slice(0, 3);
  const orders = hot.map((a) => ({ k: a.k, q: Math.floor((r.view.cash * 0.3) / a.price) })).filter((o) => o.q > 0);
  let v = (await api.turn(r.id, orders, null, 0)).view;
  for (let i = 0; i < 30 && v.t < v.season - 1; i++)
    v = v.pending ? (await api.event(r.id, v.pending.choices.length - 1)).view : (await api.skip(r.id, v.season - 1 - v.t, v.t)).view;
  if (v.pending) await api.event(r.id, v.pending.choices.length - 1);
}

let started = false; // StrictMode 에서 두 번 만들지 않게

export default function Demo() {
  const [err, setErr] = useState<string | null>(null);
  const [last] = useState(() => query().at === "last");
  useEffect(() => {
    if (started) return;
    started = true;
    api
      .newRun("practice", undefined, null, "office", undefined, "dev-check-demo") // 발표 자료를 열 때마다 생기는 판이라 완주율 통계에서 뺀다
      .then(async (r) => {
        const d = last ? "last" : "1";
        if (last) await toLastWeek(r);
        sessionStorage.setItem(demoKey(d), r.id);
        go("/play", { demo: d });
      })
      .catch((e) => setErr((e as Error).message))
      .finally(() => (started = false));
  }, []);
  return err ? <ErrorState title="시연 판을 만들지 못했어요" detail={err} /> : <Loading label={last ? "마지막 주까지 진행하는 중…" : "시연용 연습 시즌을 여는 중…"} />;
}
