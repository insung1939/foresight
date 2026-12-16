// 플레이 화면 위에 뜨는 것들: 종목 바텀시트(매매·개미 비서) · 인생 사건 · 리캡 카드 · 큰 주 결과 · 미션 · 첫 판 안내
import { Art } from "../../components/Art";
import { usePro } from "../../lib/mode";
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Ant, Orca, Tuber, rivalLine, type CharId } from "../../components/Characters";
import { CountUp, Delta, LineChart, Mental, Modal, Sheet, toast } from "../../components/ui";
import { ApiError, api } from "../../lib/api";
import { sfx } from "../../lib/sfx";
import { pct, signedWon, views, won } from "../../lib/format";
import type { AskOut, Asset, EventCard, View, Week } from "../../lib/types";
import { sectorOf } from "../../lib/sectors";
import { nextFurniture, unlockedFurniture, FURNITURE } from "../../lib/room";
import { MARKET_KO, canBuy, canShort, tradeVerb, flames, maxBuy, maxCover, maxShort, preview, type Order } from "./logic";

// ---------------------------------------------------------------- 종목 시트
export function AssetSheet({ demo = false, v, a, orders, runId, onClose, onOrder, onAsked }: { demo?: boolean; v: View; a: Asset | null; orders: Order[]; runId: string; onClose: () => void; onOrder: (o: Order) => void; onAsked: (left: number) => void }) {
  const [side, setSide] = useState<"buy" | "sell" | "short">("buy");
  const [qty, setQty] = useState(0);
  const [pro] = usePro();
  const p = preview(v, orders);
  const held = a ? (p.qty[a.k] ?? 0) : 0; // 공매도면 음수
  const shorted = held < 0;
  useEffect(() => {
    setSide(held > 0 && a && canBuy(v, p, a) ? "buy" : held > 0 ? "sell" : "buy");
    setQty(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a?.k]);
  if (!a) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const cover = side === "buy" && shorted; // 공매도한 종목의 '사기' = 갚기
  const block =
    side === "short" ? canShort(v, p, a)
    : cover ? (v.skip ? "이번 주는 거래할 수 없어요" : maxCover(v, p, a) < 1 ? "갚을 현금이 부족해요" : null)
    : side === "buy" ? canBuy(v, p, a)
    : v.skip ? "이번 주는 거래할 수 없어요" : held > 0 ? null : "가진 수량이 없어요";
  const limit = side === "short" ? maxShort(v, p, a) : cover ? maxCover(v, p, a) : side === "buy" ? maxBuy(v, p, a) : held;
  const fee = side === "buy" ? v.fees[a.market].buy : v.fees[a.market].sell;
  const amount = qty * a.price;
  const pos = v.pos.find((x) => x.k === a.k);
  const chips = side === "buy" && !cover ? [0.1, 0.25, 0.5, 1] : side === "short" ? [0.25, 0.5, 1] : [0.25, 0.5, 1];
  const verb = side === "short" ? "공매도" : cover ? "갚기" : side === "buy" ? "사기" : "팔기";
  const hypeUp = a.hype - a.hypePrev;
  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <span className="as-title">
          {a.code} <span className={`mk m-${a.market}`}>{MARKET_KO[a.market]}</span>
        </span>
      }
      footer={
        !pro ? undefined : block ? (
          <p className="inline-alert">{block}</p>
        ) : (
          <button
            className={`btn block ${side === "buy" ? "buy" : side === "short" ? "short" : "sell"}`}
            disabled={qty < 1}
            onClick={() => {
              onOrder(side === "short" ? { k: a.k, q: -qty, s: true } : { k: a.k, q: side === "buy" ? qty : -qty });
              onClose();
            }}
          >
            {qty < 1 ? "수량을 골라 주세요" : `${qty.toLocaleString()}주 ${verb} 주문 담기 · ${won(amount)}`}
          </button>
        )
      }
    >
      <p className="sec-info">
        <span aria-hidden>{sectorOf(a.sector).icon}</span>
        <span>
          <b>{sectorOf(a.sector).short}</b> {sectorOf(a.sector).desc}
        </span>
      </p>
      <div className="as-price">
        <b>{Math.round(a.price).toLocaleString("ko-KR")}</b>
        <span>
          지난주 <Delta x={a.chg} />
        </span>
      </div>
      {pos && (
        <p className={`as-held top ${pos.short ? "short" : ""}`}>
          {pos.short ? `🐻 공매도 ${(-pos.qty).toLocaleString()}주 · 판 값` : `💼 보유 ${pos.qty.toLocaleString()}주 · 산 값(평균)`} {Math.round(pos.cost).toLocaleString()} · 내 수익 <Delta x={pos.gain} />
        </p>
      )}
      {!pro && <QuickTrade v={v} a={a} orders={orders} onOrder={(o) => (onOrder(o), onClose())} />}
      <LineChart series={[{ data: a.hist.map((x) => x / a.hist[0]), label: "12주 전 대비", cls: "line-me", bold: true }]} h={pro ? 260 : 170} xLabel={(i) => (i === 0 ? "12주 전" : "지난주")} />

      {pro ? <Glance a={a} /> : <p className="as-oneline">📺 지난주 유튜브 언급 <b>{a.hype}건</b>{a.hype > 0 && <> · 오른다 {a.bull} : 내린다 {a.bear}</>}</p>}

      {pro && <div className="as-facts">
        <div>
          <span className="muted small">지난주 유튜브 언급</span>
          <b>
            {a.hype}건 {"🔥".repeat(flames(a.hype))}
          </b>
          <span className="muted small">{hypeUp > 0 ? `전주보다 ${hypeUp}건 늘었어요` : hypeUp < 0 ? `전주보다 ${-hypeUp}건 줄었어요` : "전주와 같아요"}</span>
        </div>
        <div>
          <span className="muted small">오른다 vs 내린다</span>
          <b>
            {a.bull} : {a.bear}
          </b>
          <span className="stance" aria-hidden>
            <i style={{ flex: a.bull || 0.001 }} className="up" />
            <i style={{ flex: a.bear || 0.001 }} className="down" />
          </span>
        </div>
      </div>}

      {a.titles.length > 0 && (
        <ul className="yt-list compact">
          {a.titles.slice(0, pro ? 9 : 2).map((t, i) => (
            <li key={i} className="yt static">
              <Tuber name={t.ch} size={36} />
              <div className="yt-body">
                <p className="yt-title">{t.t}</p>
                <p className="yt-meta">
                  {t.ch} · 조회 {views(t.v)} {t.st === "b" && <span className="tag bull">오른다</span>}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!a.titles.length && <p className="empty">지난주엔 이 종목을 다룬 영상이 없었어요. 조용한 종목은 차트와 화제성(🔥)으로 판단해요.</p>}

      <Assistant demo={demo} v={v} a={a} runId={runId} onAsked={onAsked} />

      {pro && <div className="trade">
        <div className="seg three" role="tablist" aria-label="사기 · 팔기 · 공매도">
          <button role="tab" aria-selected={side === "buy"} className={side === "buy" ? "on buy" : ""} onClick={() => (setSide("buy"), setQty(0))}>
            {shorted ? "갚기" : "사기"}
          </button>
          <button role="tab" aria-selected={side === "sell"} className={side === "sell" ? "on sell" : ""} onClick={() => (setSide("sell"), setQty(0))} disabled={held <= 0}>
            팔기
          </button>
          <button role="tab" aria-selected={side === "short"} className={side === "short" ? "on short" : ""} onClick={() => (setSide("short"), setQty(0))} disabled={held > 0}>
            🐻 공매도
          </button>
        </div>
        {side === "short" && (
          <p className="short-help">
            <b>공매도</b>는 주식을 빌려서 지금 팔고, 나중에 사서 갚는 거예요. <span className="up">떨어지면 벌고</span> <span className="down">오르면 잃어요</span>. 총자산의{" "}
            {Math.round((v.short?.cap ?? 0.5) * 100)}%까지 · 판 값보다 {Math.round((v.short?.stop ?? 0.5) * 100)}% 넘게 오르면 강제로 갚아요.
          </p>
        )}
        {cover && <p className="short-help">공매도한 {(-held).toLocaleString()}주를 사서 갚아요. 다 갚으면 공매도가 끝나요.</p>}
        {!block && (
          <>
            <div className="chips">
              {chips.map((c) => (
                <button key={c} className={`chip ${qty === Math.floor(limit * c) && qty > 0 ? "on" : ""}`} onClick={() => setQty(Math.max(1, Math.floor(limit * c)))}>
                  {c === 1 ? (side === "buy" && !cover ? "최대" : side === "short" ? "최대" : "전부") : `${c * 100}%`}
                </button>
              ))}
            </div>
            <div className="stepper">
              <button className="icon-btn" onClick={() => setQty((q) => Math.max(0, q - 1))} aria-label="1주 줄이기" disabled={qty <= 0}>
                −
              </button>
              <label>
                <span className="sr-only">수량</span>
                <input
                  inputMode="numeric"
                  value={qty ? qty.toLocaleString() : ""}
                  placeholder="0"
                  onChange={(e) => setQty(Math.min(limit, Number(e.target.value.replace(/[^0-9]/g, "")) || 0))}
                />
                <span>주</span>
              </label>
              <button className="icon-btn" onClick={() => setQty((q) => Math.min(limit, q + 1))} aria-label="1주 늘리기" disabled={qty >= limit}>
                +
              </button>
            </div>
            <p className="muted small center">
              {side === "short"
                ? `공매도 한도까지 ${limit.toLocaleString()}주`
                : cover
                  ? `갚을 ${(-held).toLocaleString()}주 · 현금 ${won(p.cash)}`
                  : side === "buy"
                    ? `현금 ${won(p.cash)} · 최대 ${limit.toLocaleString()}주`
                    : `보유 ${held.toLocaleString()}주`}{" "}
              · 수수료{side !== "buy" && a.market === "KRX" ? "·세금" : ""} {pct(fee, 2)}
            </p>
          </>
        )}
      </div>}
    </Sheet>
  );
}

/** 쉬운 모드: 금액 버튼 한 번으로 사고판다(수량 계산은 화면이). 시트 위쪽, 스크롤 없이 보이는 곳 */
function QuickTrade({ v, a, orders, onOrder }: { v: View; a: Asset; orders: Order[]; onOrder: (o: Order) => void }) {
  const p = preview(v, orders);
  const held = p.qty[a.k] ?? 0;
  const fee = v.fees[a.market].buy;
  // '100만 원어치'에 가장 가까운 수량(비싼 종목은 내림하면 85만 원처럼 크게 모자라서 반올림)
  const qtyFor = (won_: number) => Math.min(maxBuy(v, p, a), Math.round(won_ / (a.price * (1 + fee))));
  const why = held < 0 ? null : canBuy(v, p, a);
  const unit = v.value >= 20_000_000 ? 1_000_000 : 500_000;
  const amounts = [unit, unit * 2].filter((x) => x < p.cash * 0.95); // 버튼은 셋: 50만 · 100만 · 전부
  // 원하는 만큼: 금액(만 원)을 직접 적어 산다 · 수량(주)을 적어 판다
  const [man, setMan] = useState("");
  const [sellN, setSellN] = useState("");
  const myQty = qtyFor((Number(man) || 0) * 10_000);
  const mySell = Math.min(held, Number(sellN) || 0);
  const digits = (x: string, max: number) => x.replace(/[^0-9]/g, "").slice(0, max);
  // 서버와 같은 기준: 지난주 언급 상위 2개(3건 이상) 또는 한 주에 15% 넘게 오른 종목 = 따라 사면 '추격 매수'
  const top2 = [...v.assets].filter((x) => x.k !== v.etf).sort((x, y) => y.hype - x.hype).slice(0, 2);
  const chase = a.sector !== "지수" && held >= 0 && ((top2.some((x) => x.k === a.k) && a.hype >= 3) || a.chg >= 0.15);
  return (
    <div className="qt" data-ux="One-tap Action · Simple Mode">
      {held < 0 ? (
        <button className="btn buy block" onClick={() => onOrder({ k: a.k, q: Math.min(-held, maxBuy(v, p, a)) })} disabled={maxBuy(v, p, a) < 1}>
          🐻 공매도 전부 갚기
        </button>
      ) : (
        <>
          <p className="qt-h">
            <b>사기</b> <span className="muted small">현금 {won(p.cash)}</span>
          </p>
          {chase && !why && (
            <p className="qt-warn">
              🔥 지난주 화제·급등 종목이에요. 따라 사는 걸 <b>추격 매수</b>라고 해요{v.mode === "practice" ? " — 연습 판에선 괜찮아요" : " — 다음 주에 떨어지면 멘탈이 깎여요"}
            </p>
          )}
          {why ? (
            <p className="inline-alert">{why}</p>
          ) : (
            <div className="qt-row">
              {amounts.map((x, i) => (
                <button key={x} className={`qt-btn buy ${i === amounts.length - 1 ? "strong" : ""}`} disabled={qtyFor(x) < 1} onClick={() => onOrder({ k: a.k, q: qtyFor(x) })}>
                  {won(x)}어치
                </button>
              ))}
              <button className={`qt-btn buy ${amounts.length ? "" : "strong"}`} onClick={() => onOrder({ k: a.k, q: maxBuy(v, p, a) })}>
                남은 돈 전부
              </button>
            </div>
          )}
          {!why && (
              <form
                className="qt-own"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (myQty < 1) return;
                  onOrder({ k: a.k, q: myQty });
                  setMan("");
                }}
              >
                <label>
                  <span className="sr-only">살 금액(만 원)</span>
                  <input inputMode="numeric" placeholder="원하는 금액" value={man} onChange={(e) => setMan(digits(e.target.value, 6))} />
                  <span>만 원</span>
                </label>
                <button className="qt-btn buy" disabled={myQty < 1}>
                  {myQty >= 1 ? `${myQty.toLocaleString()}주 사기` : "사기"}
                </button>
              </form>
          )}
          {held > 0 && (
            <>
              <p className="qt-h">
                <b>팔기</b> <span className="muted small">가진 {held.toLocaleString()}주</span>
              </p>
              <div className="qt-row two">
                <button className="qt-btn sell" disabled={v.skip || held < 2} onClick={() => onOrder({ k: a.k, q: -Math.floor(held / 2) })}>
                  절반 팔기
                </button>
                <button className="qt-btn sell strong" disabled={v.skip} onClick={() => onOrder({ k: a.k, q: -held })}>
                  전부 팔기
                </button>
              </div>
                <form
                  className="qt-own"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (mySell < 1 || v.skip) return;
                    onOrder({ k: a.k, q: -mySell });
                    setSellN("");
                  }}
                >
                  <label>
                    <span className="sr-only">팔 수량(주)</span>
                    <input inputMode="numeric" placeholder="원하는 수량" value={sellN} onChange={(e) => setSellN(digits(e.target.value, 9))} />
                    <span>주</span>
                  </label>
                  <button className="qt-btn sell" disabled={mySell < 1 || v.skip}>
                    {mySell >= 1 ? `${mySell.toLocaleString()}주 팔기` : "팔기"}
                  </button>
                </form>
            </>
          )}
        </>
      )}
      <p className="muted small center">누르면 담기고, <b>다음 주</b>에 그 주 가격으로 사고팔아요</p>
    </div>
  );
}

const RULE_KO: Record<string, string> = { stop: "자동 손절", take: "자동 익절", dca: "적립식", cap: "몰빵 방지", margin: "공매도 강제 청산", panic: "패닉셀", close: "정리" };

// ---------------------------------------------------------------- 인생 사건
// 시나리오의 전문성: 사건마다 '실제로는 어떤가'를 한 줄로(교수님 '전문성·니즈를 정확하게'). 수치·종목 추천 없이 원리만
export const EV_LESSON: Record<string, string> = {
  payday: "매달 같은 돈을 나눠 넣는 적립식은 '언제 살까' 고민과 타이밍 실수를 줄여 줘요.",
  leading: "'수익 인증' 리딩방은 불법 투자자문·사기가 많아요. 금융감독원도 여러 번 소비자 경보를 냈어요.",
  parents: "투자금은 곧 써야 할 돈과 나눠 두는 게 기본이에요. 생활비까지 넣으면 급할 때 손해 보고 팔게 돼요.",
  bonus: "갑자기 생긴 목돈은 한 번에 넣기보다 나눠 넣으면 '고점에 몰빵' 위험이 줄어요.",
  trip: "자주 안 볼수록 덜 흔들려요. 짧은 등락에 반응할수록 수수료와 실수가 늘어요.",
  car: "생활비 몇 달치 비상금이 있어야 급한 일 때문에 주식을 손해 보고 팔지 않아요.",
  algo: "추천 알고리즘은 본 걸 더 보여 줘요. '지금 안 사면 늦는다'는 놓칠까 두려운 마음(FOMO)을 노린 말이에요.",
  coin_friend: "성공담은 크게 들리고 실패담은 조용해요(생존 편향). 10배 번 친구 뒤엔 말 안 한 사람이 더 많아요.",
  tax: "작은 돈도 꾸준히 모이면 커져요. 수익이 수익을 낳는 복리는 시간이 길수록 힘이 세요.",
  water: "물타기는 평균 단가를 낮추지만, 떨어지는 이유가 있다면 손실만 키울 수 있어요.",
  vacation: "쉬는 것도 전략이에요. 거래를 줄이면 수수료·세금도 줄어요.",
  rumor: "출처 모를 '호재 공시' 찌라시는 대부분 거짓이고, 진짜 미공개 정보로 거래하면 불법이에요.",
  flu: "몸과 마음이 지쳤을 땐 큰 결정을 미루는 것도 좋은 판단이에요.",
  savings: "목돈은 한 종목보다 여러 곳에 나눠 담으면(분산) 한 번에 크게 잃을 위험이 줄어요.",
};
export function EventModal({ ev, busy, onChoose }: { ev: EventCard | null; busy: boolean; onChoose: (i: number) => void }) {
  return (
    <Modal open={!!ev} label={ev?.title ?? "사건"}>
      {ev && (
        <div className="event">
          <p className="eyebrow">이번 달의 사건</p>
          <motion.div className="ev-art" initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 18 }} aria-hidden>
            <Art name={`ev_${ev.id}`} fallback={<span className="ev-icon">{ev.icon}</span>} />
            <span className="ev-badge">{ev.icon}</span>
          </motion.div>
          <h2>{ev.title}</h2>
          <p className="ev-body">{ev.body}</p>
          <p className="muted small ev-hint">고르면 💡 실제로는 어떤지 알려 드려요</p>
          <div className="ev-choices">
            {ev.choices.map((c, i) => (
              <button key={i} className="choice" onClick={() => onChoose(i)} disabled={busy} data-autofocus={i === 0 ? "" : undefined}>
                <b>{c.label}</b>
                <span>{c.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- 주간 결과
export type MileGot = { at: number[]; stars: number; before: number; after: number } | null;

export function WeekModal({ week, before, after, mile, onNext }: { week: Week | null; before: View | null; after: View | null; mile: MileGot; onNext: () => void }) {
  const [pro] = usePro(); // 쉬운 모드는 수익 · 멘탈 이유 · 내 종목 · 순위만(산만하지 않게)
  if (!week || !before || !after) return <Modal open={false} label="">{null}</Modal>;
  const byK = Object.fromEntries(before.assets.map((a) => [a.k, a]));
  const prevValue = week.r > -1 ? week.value / (1 + week.r) : before.value; // 이번 주 수익률의 분모(월급·행운은 자산을 기록한 뒤 들어오니 여기에 더하지 않는다)
  const rows = [
    { name: "🐜 나", twr: after.twr, prev: before.twr, me: true, yt: "" },
    ...after.rivals.map((r, i) => ({ name: r.name, twr: r.twr, prev: before.rivals[i].twr, me: false, yt: r.name })),
    { name: "📊 코스피", twr: after.kospi, prev: before.kospi, me: false, yt: "" },
  ];
  const rankNow = [...rows].sort((a, b) => b.twr - a.twr);
  const rankPrev = [...rows].sort((a, b) => b.prev - a.prev);
  const myNow = rankNow.findIndex((r) => r.me) + 1;
  const myPrev = rankPrev.findIndex((r) => r.me) + 1;
  const mine = Object.entries(week.mine).sort((a, b) => b[1] - a[1]);
  const auto = week.trades.filter((t) => t.auto);
  const last = after.done;
  const earned = week.value - prevValue; // 이번 주 번 돈(월급·행운 상금은 빼고)
  const fresh = mile ? FURNITURE.filter((f) => unlockedFurniture(mile.after).includes(f.id) && !unlockedFurniture(mile.before).includes(f.id)) : [];
  return (
    <Modal open label={`${week.t + 1}주차 결과`}>
      <div className={`week ${week.r > 0.0005 ? "good" : week.r < -0.0005 ? "bad" : ""}`}>
        <p className="eyebrow">
          {week.t + 1}주차 마감 · {after.season - after.t > 0 ? `${after.season - after.t}주 남음` : "마지막 주"}
        </p>
        {/* 큰 숫자는 하나: 이번 주 번 돈. 수익률·자산은 작게 */}
        <p className="wk-ret">
          <span className={Math.round(earned / 10_000) > 0 ? "up" : Math.round(earned / 10_000) < 0 ? "down" : ""}>
            <CountUp to={earned} format={signedWon} duration={0.9} />
          </span>
        </p>
        <p className="wk-val">
          이번 주 <Delta x={week.r} /> · 내 자산 <b>{won(week.value)}</b>
        </p>

        {week.panic && <p className="inline-alert danger">😱 멘탈이 바닥나서 가진 걸 모두 팔아 버렸어요(패닉셀). 멘탈 35로 다시 시작해요.</p>}

        {(pro || week.panic || after.tier.id === "anxious" || after.tier.id === "shaky") && <div className="wk-row">
          <span>멘탈</span>
          <Mental value={week.mental} />
          <span className={week.dm >= 0 ? "up" : "down"}>
            {week.dm >= 0 ? "+" : ""}
            {week.dm}
          </span>
        </div>}
        {pro && week.why.length > 0 && (
          <p className="wk-why">
            {week.why.map(([w, d]) => (
              <span key={w} className={d >= 0 ? "up" : "down"}>
                {w} {d > 0 ? `+${d}` : d}
              </span>
            ))}
          </p>
        )}

        {mine.length > 0 && (
          <ul className="wk-mine">
            {mine.map(([k, r]) => (
              <li key={k}>
                <span>{byK[k]?.code}</span>
                <Delta x={r} />
              </li>
            ))}
          </ul>
        )}
        {!!week.salary && <p className="rc-luck big">💰 월급 +{won(week.salary)}이 들어왔어요</p>}
        {week.luck && (
          <motion.p className="rc-luck big" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5, type: "spring" }}>
            {week.luck.icon} {week.luck.text}
          </motion.p>
        )}
        {mile && (
          <motion.p className="wk-mile" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.6, type: "spring" }} data-ux="Variable Reward · Inline">
            🎁 수익률 +{Math.round(Math.max(...mile.at) * 100)}% 돌파! <b>⭐+{mile.stars}</b>
            {fresh.length > 0 && <> · 새 가구 {fresh.map((f) => `${f.icon} ${f.name}`).join(", ")}</>}
          </motion.p>
        )}
        {auto.length > 0 && (
          <p className="muted small">
            자동 매매: {auto.map((t) => `${byK[t.k]?.code} ${tradeVerb(t)} ${Math.abs(t.q)}주${(t as { rule?: string }).rule ? `(${RULE_KO[(t as { rule?: string }).rule!]})` : ""}`).join(", ")}
          </p>
        )}

        <div className="wk-rank">
          <p className="sec-title">
            순위 {myNow}/{rows.length} {before.t === 0 ? null : myNow < myPrev ? <span className="up">▲{myPrev - myNow}</span> : myNow > myPrev ? <span className="down">▼{myNow - myPrev}</span> : null}
            <small className="muted"> · 시작부터 수익률(월급 빼고)</small>
          </p>
          <ol>
            {rankNow.map((r) => (
              <motion.li key={r.name} layout className={r.me ? "me" : ""}>
                <span className="wk-who">
                  {r.yt && <Tuber name={r.yt} size={22} />}
                  {r.name}
                </span>
                <Delta x={r.twr - 1} />
              </motion.li>
            ))}
          </ol>
        </div>

        {pro && (() => {
          const top = rows.filter((x) => x.yt).sort((a, b) => Math.abs(b.twr / b.prev - 1) - Math.abs(a.twr / a.prev - 1))[0];
          return top ? (
            <p className="rc-line">
              <Tuber name={top.yt} size={26} /> {rivalLine(top.yt, top.twr / top.prev - 1, after.t)}
            </p>
          ) : null;
        })()}
        {pro && <p className="muted small wk-top">
          이번 주 1등 종목: <b>{byK[week.top[0][0]]?.code}</b> <Delta x={week.top[0][1]} /> · 꼴찌: <b>{byK[week.bottom[1][0]]?.code}</b> <Delta x={week.bottom[1][1]} />
        </p>}

        <button className="btn primary block" onClick={onNext} data-autofocus>
          {last ? "결산 보기 🏁" : `${week.t + 2}주차로 ▶`}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- 첫 판 안내(한 장)
// 3장 → 1장: 무엇을 할지는 화면 위 '이번 주 질문'이 매주 알려 준다(토스: 설명보다 해 보게)
const STEPS = [
  {
    sel: "[data-tour=hud]",
    title: "과거로 돌아가, 그때 실제 주가로 투자해요",
    body: "회사 이름은 가려 뒀어요(끝나면 공개). 매주 질문 하나에 답하고 ▶ 다음 주를 누르면, 그 주의 진짜 가격으로 결과가 나와요. 목표는 유튜버 3명과 코스피보다 많이 벌기!",
  },
];

/** 첫 판 안내(제어형). 2단계는 '직접 해 보기': 종목을 눌러야 넘어간다(Learning by doing) */
export function Tour({ i, onNext, onDone, waiting }: { i: number; onNext: () => void; onDone: () => void; waiting: boolean }) {
  const [box, setBox] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    const el = document.querySelector(STEPS[i].sel);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const tall = el.getBoundingClientRect().height > window.innerHeight * 0.5;
      if (STEPS[i].sel !== "[data-tour=hud]" && STEPS[i].sel !== "[data-tour=next]") window.scrollTo({ top: tall ? top - 80 : top - window.innerHeight / 3 });
    }
    const t = window.setTimeout(() => setBox(el?.getBoundingClientRect() ?? null), 30);
    return () => window.clearTimeout(t);
  }, [i]);
  if (waiting) return null; // 시트를 보는 동안은 숨긴다
  const s = STEPS[i];
  const doIt = false; // 예전 2단계 '직접 해 보기'는 이번 주 질문이 대신한다
  const below = box ? box.top < window.innerHeight / 2 : true;
  return (
    <div className={`tour ${doIt ? "do" : ""}`} role="dialog" aria-modal={!doIt} aria-label="처음 하는 분을 위한 안내" data-ux="Coach Marks · Spotlight · Learning by Doing">
      {box && <div className="spot" style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: Math.min(box.height + 12, window.innerHeight * 0.5) }} />}
      <div className="tour-tip" style={below && box ? { top: Math.min(box.top + Math.min(box.height, window.innerHeight * 0.5) + 18, window.innerHeight - 220) } : { bottom: box ? window.innerHeight - box.top + 18 : 120 }}>
        <p className="eyebrow">
          {i + 1} / {STEPS.length}
        </p>
        <h3>{s.title}</h3>
        <p>{s.body}</p>
        <div className="tour-act">
          <button className="link" onClick={onDone}>
            건너뛰기
          </button>
          {doIt ? (
            <span className="tour-do">👆 종목 하나를 눌러 보세요</span>
          ) : (
            <button className="btn primary" onClick={() => (i < STEPS.length - 1 ? onNext() : onDone())} autoFocus>
              {i < STEPS.length - 1 ? "다음" : "시작!"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 개미 비서(범고래 박사, 시점 제한 RAG)
const SUGGEST = ["왜 요즘 화제야?", "유튜버들은 뭐라고 해?", "좋다는 말이 많아, 나쁘다는 말이 많아?"];
const SUGGEST_DEMO = ["왜 요즘 화제야?", "다음 주에 오를까?", "이 회사 진짜 이름이 뭐야?"]; // 발표 시연 3건: 글자를 치지 않고 누르기만

function Assistant({ demo, v, a, runId, onAsked }: { demo: boolean; v: View; a: Asset; runId: string; onAsked: (left: number) => void }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<0 | 1 | 2>(0);
  const [res, setRes] = useState<AskOut | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [voted, setVoted] = useState<1 | -1 | null>(null);
  useEffect(() => {
    setRes(null);
    setErr(null);
    setQ("");
    setVoted(null);
  }, [a.k]);
  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setBusy(1);
    setErr(null);
    setRes(null);
    setVoted(null);
    const t = window.setTimeout(() => setBusy((b) => (b ? 2 : 0)), 1200);
    try {
      const r = await api.ask(runId, question.trim(), a.k);
      setRes(r);
      onAsked(r.left);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      window.clearTimeout(t);
      setBusy(0);
    }
  };
  const left = v.asksLeft;
  return (
    <section className="assistant" aria-labelledby="ast-h" data-ux="AI Chat · Citations (RAG)">
      <header>
        <Orca size={54} talking={!!busy} />
        <div>
          <h3 id="ast-h">범고래 박사에게 묻기</h3>
          <p className="muted small">지금까지 나온 유튜브 영상만 찾아서 답해요 · 이번 시즌 {left}번 남음</p>
        </div>
      </header>
      {left > 0 && (demo || !res) && (
        <>
          <div className="chips left">
            {(demo ? SUGGEST_DEMO : SUGGEST).map((s) => (
              <button key={s} className="chip" onClick={() => ask(s)} disabled={!!busy}>
                {s}
              </button>
            ))}
          </div>
          {!res && <form
            className="ask-row"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(q);
            }}
          >
            <label className="sr-only" htmlFor="ask-in">
              질문
            </label>
            <input id="ask-in" value={q} maxLength={120} placeholder={`${a.code}에 대해 궁금한 것`} onChange={(e) => setQ(e.target.value)} disabled={!!busy} />
            <button className="btn primary" disabled={!q.trim() || !!busy}>
              묻기
            </button>
          </form>}
        </>
      )}
      {busy > 0 && (
        <p className="ast-busy" role="status">
          <span className="dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          {busy === 1 ? "🐳 박사가 지난 영상을 뒤지는 중…" : "🐳 박사가 답을 정리하는 중…"}
        </p>
      )}
      {err && <p className="inline-alert">{err}</p>}
      {res && (
        <div className="ast-ans">
          <p className="bubble">{res.answer}</p>
          {res.cites.length > 0 && (
            <ol className="cites" aria-label="근거 자료">
              {res.cites.map((c) => (
                <li key={c.id}>
                  <span className="cite-id">{c.id}</span>
                  <span>
                    <b>
                      {c.kind} · {c.ago}
                    </b>{" "}
                    {c.text}
                    {c.ch && <span className="muted small"> · {c.ch}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <div className="ast-foot">
            <span className="muted small">{res.source === "ai" ? `영상 ${res.searched}개를 찾아보고 답했어요` : "질문 횟수는 줄지 않았어요"}</span>
            {res.logId && (
              <span className="vote">
                <button className={voted === 1 ? "on" : ""} aria-label="도움 됐어요" onClick={() => (setVoted(1), api.vote(res.logId!, 1).catch(() => {}), toast("고마워요! 🐳"))}>
                  👍
                </button>
                <button className={voted === -1 ? "on" : ""} aria-label="별로예요" onClick={() => (setVoted(-1), api.vote(res.logId!, -1).catch(() => {}))}>
                  👎
                </button>
              </span>
            )}
          </div>
          {left > 0 && !demo && (
            <button className="link" onClick={() => setRes(null)}>
              다른 질문하기
            </button>
          )}
        </div>
      )}
      {left <= 0 && !res && <p className="empty">이번 시즌 질문을 다 썼어요. 다음 시즌에 또 만나요 🐳</p>}
      <p className="muted small">투자 권유가 아니에요. 사람들이 무엇을 말했는지만 정리해요.</p>
    </section>
  );
}

// ---------------------------------------------------------------- 리캡 카드(평범한 주는 3초만)
export function Recap({ weeks, before, after, onClose }: { weeks: Week[]; before: View; after: View; onClose: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onClose, weeks.length > 1 ? 5200 : 3600);
    return () => window.clearTimeout(t);
  }, [onClose, weeks.length]);
  const total = weeks.reduce((a, w) => a * (1 + w.r), 1) - 1;
  const byRival = after.rivals.map((r, i) => ({ name: r.name, r: r.twr / before.rivals[i].twr - 1 }));
  const loud = [...byRival].sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0];
  const dm = after.mental - before.mental;
  const salary = weeks.reduce((a, w) => a + (w.salary ?? 0), 0);
  const lucks = weeks.map((w) => w.luck).filter(Boolean);
  const ruled = weeks.flatMap((w) => w.trades.filter((t) => t.rule)).length;
  return (
    <motion.aside className="recap" role="status" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} onClick={onClose} data-ux="Snackbar · Auto-dismiss">
      <div className="rc-top">
        <span className="rc-week">{weeks.length > 1 ? `${before.t + 1}~${after.t}주` : `${before.t + 1}주차`} 마감</span>
        <b className={total > 0.0005 ? "up" : total < -0.0005 ? "down" : ""}>{pct(total)}</b>
        <span className="muted small">
          멘탈 {dm >= 0 ? "+" : ""}
          {dm}
        </span>
        {salary > 0 && <span className="tag buy">월급 +{won(salary)}</span>}
        {ruled > 0 && <span className="tag">자동 규칙 {ruled}건</span>}
      </div>
      {lucks.map((l, i) => (
        <p key={i} className="rc-luck">
          {l!.icon} {l!.text}
        </p>
      ))}
      {loud && (
        <p className="rc-line">
          <Tuber name={loud.name} size={24} /> <b>{loud.name}</b> {rivalLine(loud.name, loud.r, after.t)}
        </p>
      )}
      <span className="rc-bar" aria-hidden>
        <i style={{ animationDuration: weeks.length > 1 ? "5.2s" : "3.6s" }} />
      </span>
    </motion.aside>
  );
}

// ---------------------------------------------------------------- 시즌 미션
export function MissionsSheet({ open, onClose, v }: { open: boolean; onClose: () => void; v: View }) {
  return (
    <Sheet open={open} onClose={onClose} title="🎯 이번 시즌 미션">
      <p className="muted small">미션 하나에 ★1, 등급 S·A는 ★2 · B는 ★1을 더 받아요. 별을 모으면 내 방 가구와 개미 옷이 열려요.</p>
      <ul className="missions">
        {v.missions.map((m) => (
          <li key={m.id} className={m.state}>
            <span className="ms-ic" aria-hidden>
              {m.icon}
            </span>
            <span className="ms-body">
              {m.label}
              {m.now && <small className="ms-now">{m.now}</small>}
              {m.state === "ing" && m.goal ? (
                <span className="hbar ms-bar" aria-hidden>
                  <i style={{ width: `${Math.min(100, ((m.cur ?? 0) / m.goal) * 100)}%` }} />
                </span>
              ) : null}
            </span>
            <b>{m.state === "done" ? "✓ 달성" : m.state === "fail" ? "✕ 실패" : "진행 중"}</b>
          </li>
        ))}
      </ul>
      <p className="muted small">내 개미 특성: {v.perk}</p>
    </Sheet>
  );
}

// ---------------------------------------------------------------- 행운 카드(시즌 시작, 운 요소 — 발라트로의 조커처럼 한 줄 효과)
export function LuckPick({ open, onPick, onClose }: { open: boolean; onClose: () => void; onPick: (i: number) => Promise<{ id: string; icon: string; name: string; desc: string; others: { id: string; icon: string; name: string; desc: string }[] } | null> }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [card, setCard] = useState<Awaited<ReturnType<typeof onPick>>>(null);
  const [done, setDone] = useState(false);
  if (!open || done) return <Modal open={false} label="">{null}</Modal>;
  const flip = async (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const c = await onPick(i);
    if (!c) return setPicked(null);
    setCard(c);
  };
  const faces = card ? [card, ...card.others] : [];
  // 고른 자리에 내 카드, 나머지 자리에 다른 두 장
  const at = (i: number) => (card ? (i === picked ? faces[0] : faces[i < (picked ?? 0) ? 1 + i : i]) : null);
  return (
    <Modal open label="행운 카드 뽑기">
      <div className="luck" data-ux="Card Flip · Reveal">
        <p className="eyebrow">시즌 시작 · 행운 카드</p>
        <h2>{card ? `${card.icon} ${card.name}!` : "카드 한 장을 뒤집어 보세요"}</h2>
        <p className="muted small">{card ? card.desc : "무엇이 나올지는 운이에요. 이번 시즌 내내 효과가 있어요."}</p>
        <div className="luck-row">
          {[0, 1, 2].map((i) => {
            const f = at(i);
            const mine = i === picked;
            return (
              <button key={i} className={`luck-card ${f ? "flipped" : ""} ${card && !mine ? "other" : ""} ${mine ? "mine" : ""}`} onClick={() => flip(i)} disabled={picked !== null} aria-label={f ? `${f.name}: ${f.desc}` : `${i + 1}번 카드 뒤집기`}>
                <span className="lc-inner">
                  <span className="lc-back" aria-hidden>
                    🍀
                    <small>?</small>
                  </span>
                  <span className="lc-front">
                    {f && (
                      <>
                        <Art name={`luck_${f.id}`} className="lc-art" fallback={<span className="lc-ic">{f.icon}</span>} />
                        <b>{f.name}</b>
                        <small>{f.desc}</small>
                      </>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {card && (
          <>
            <p className="muted small">흐린 카드는 나올 수도 있었던 카드예요.</p>
            <button className="btn primary block" onClick={() => (setDone(true), onClose())} data-autofocus>
              시즌 시작 ▶
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- 멘탈이 낮을 때: 유혹(불안) · 한 번 더 확인(흔들림)
export function Temptation({ code, onLook, onResist }: { code: string; onLook: () => void; onResist: () => void }) {
  return (
    <motion.aside className="tempt" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} role="alert" data-ux="Nudge · Dark Pattern 체험">
      <p>
        <span aria-hidden>😐</span> <b>멘탈 불안</b> · 단톡방: &ldquo;<b>{code}</b> 지금 안 사면 늦는다!!&rdquo;
      </p>
      <div className="tempt-act">
        <button className="btn ghost" onClick={onResist}>
          참는다 🧘
        </button>
        <button className="btn primary" onClick={onLook}>
          보러 가기
        </button>
      </div>
    </motion.aside>
  );
}

export function ShakyConfirm({ text, onYes, onNo }: { text: string | null; onYes: () => void; onNo: () => void }) {
  return (
    <Modal open={!!text} label="정말요?">
      {text && (
        <div className="event">
          <div className="ev-icon" aria-hidden>
            😰
          </div>
          <h2>손이 떨려요… 정말요?</h2>
          <p className="ev-body">{text}</p>
          <p className="muted small">멘탈이 30 아래면 판단이 흐려져요(수수료 1.5배). 한 주 쉬면 회복돼요.</p>
          <div className="ev-choices">
            <button className="choice" onClick={onNo} data-autofocus>
              <b>잠깐, 다시 생각할래</b>
              <span>주문을 담지 않아요</span>
            </button>
            <button className="choice" onClick={onYes}>
              <b>그래도 할래</b>
              <span>주문을 담아요</span>
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** 시즌 목표 카드: 시작할 때 '누구를 이기면 무엇을 받는지'를 먼저 보여 준다(돈을 모으는 이유) */
export function GoalIntro({ open, v, stars, onClose }: { open: boolean; v: View; stars: number; onClose: () => void }) {
  if (!open || !v.goal || !v.rivals[v.goal.i]) return <Modal open={false} label="">{null}</Modal>;
  const rival = v.rivals[v.goal.i];
  const miles = v.miles ?? [];
  const nf = nextFurniture(stars);
  return (
    <Modal open label="이번 시즌 목표">
      <div className="goal-intro" data-ux="Goal Setting · Reward Preview">
        <p className="eyebrow">이번 시즌 목표</p>
        <div className="gi-vs">
          <span className="gi-me">
            <Ant char={v.char as CharId} size={44} mood="happy" />나
          </span>
          <b>VS</b>
          <span className="gi-rival">
            <Tuber name={rival.name} size={44} />
            {rival.name}
          </span>
        </div>
        <h2>{rival.name}보다 많이 벌기</h2>
        <p className="muted small">시즌이 끝났을 때 이 유튜버의 &lsquo;오른다&rsquo; 따라 사기보다 수익률이 높으면 성공!</p>
        <ul className="gi-rewards">
          <li>
            <span>🎯</span>
            <span>목표 성공</span>
            <b>⭐+{v.goal.stars}</b>
          </li>
          {miles.length > 0 && (
            <li>
              <span>🎁</span>
              <span>수익률 +{miles.map((m) => Math.round(m.at * 100)).join(" · ")}% 넘을 때마다 상자</span>
              <b>⭐+{miles.reduce((x, m) => x + m.stars, 0)}</b>
            </li>
          )}
        </ul>
        {nf && (
          <p className="gi-next">
            별 {nf.stars - stars}개만 더 모으면 내 방에 <b>{nf.icon} {nf.name}</b> 등장!
          </p>
        )}
        <button className="btn primary block" onClick={onClose}>
          좋아, 해 보자 ▶
        </button>
      </div>
    </Modal>
  );
}

/** 중간 상자: 수익률 선을 넘는 순간 바로 별(=가구)로 */
export function MileBox({ got, onClose }: { got: { at: number[]; stars: number; before: number; after: number } | null; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [got]);
  if (!got) return <Modal open={false} label="">{null}</Modal>;
  const fresh = unlockedFurniture(got.after).filter((x) => !unlockedFurniture(got.before).includes(x));
  const newF = FURNITURE.filter((f) => fresh.includes(f.id));
  const nf = nextFurniture(got.after);
  return (
    <Modal open label="상자 획득">
      <div className="mile-box" data-ux="Variable Reward · Celebration">
        <p className="eyebrow">수익률 +{Math.round(Math.max(...got.at) * 100)}% 돌파!</p>
        {!open ? (
          <>
            <motion.button className="mb-box" onClick={() => (setOpen(true), sfx("level"))} animate={{ rotate: [0, -6, 6, -4, 4, 0] }} transition={{ repeat: Infinity, duration: 1.4, repeatDelay: 0.6 }} aria-label="상자 열기">
              🎁
            </motion.button>
            <h2>가구 상자가 왔어요</h2>
            <p className="muted small">눌러서 열어 보세요</p>
          </>
        ) : (
          <>
            <motion.div className="mb-prize" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              ⭐ +{got.stars}
            </motion.div>
            {newF.length ? (
              <h2>
                새 가구: {newF.map((f) => `${f.icon} ${f.name}`).join(", ")}!
              </h2>
            ) : (
              <h2>별 {got.after}개</h2>
            )}
            <p className="muted small">{nf ? `${nf.stars - got.after}개 더 모으면 ${nf.icon} ${nf.name}` : "가구를 다 모았어요!"} · 내 방에 바로 들어가요</p>
            <button className="btn primary block" onClick={onClose}>
              계속하기
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

/** 종목 한눈에 보기(후기: 영상 제목·썸네일만으로는 판단할 게 없다) — 지난주까지의 숫자만으로 사실을 정리. 권유 없음 */
function Glance({ a }: { a: Asset }) {
  const h = a.hist;
  if (h.length < 3) return null;
  const last = h[h.length - 1];
  const r4 = last / h[Math.max(0, h.length - 5)] - 1;
  const r12 = last / h[0] - 1;
  const wk = h.slice(1).map((x, i) => Math.abs(x / h[i] - 1));
  const swing = wk.reduce((s, x) => s + x, 0) / wk.length;
  const swingLabel = swing >= 0.08 ? "아주 심함 🎢" : swing >= 0.04 ? "심한 편" : swing >= 0.02 ? "보통" : "잔잔함";
  const fromTop = last / Math.max(...h) - 1;
  const ups = h.slice(1).filter((x, i) => x > h[i]).length;
  const nVid = a.titles.length;
  const nBull = a.titles.filter((t) => t.st === "b").length;
  const trend = a.hype > a.hypePrev ? "늘었고" : a.hype < a.hypePrev ? "줄었고" : "그대로고";
  const sentence =
    `12주 동안 ${r12 >= 0 ? "+" : ""}${(r12 * 100).toFixed(0)}%, 최근 4주는 ${r4 >= 0 ? "+" : ""}${(r4 * 100).toFixed(0)}% 움직였어요. ` +
    `한 주에 평균 ${(swing * 100).toFixed(1)}%씩 출렁였고(${swingLabel.replace(/ .*/, "")}), ` +
    (fromTop < -0.005 ? `12주 최고점보다 ${(-fromTop * 100).toFixed(0)}% 아래예요. ` : "지금이 12주 중 가장 높아요. ") +
    (a.hype ? `유튜브 언급은 지난주 ${a.hype}건으로 ${trend}, ${nVid ? `대표 영상 ${nVid}개 중 ${nBull}개가 '오른다' 쪽이에요.` : "'오른다' 대 '내린다'는 " + a.bull + " : " + a.bear + "예요."}` : "유튜브에선 조용했어요.");
  return (
    <section className="glance" aria-label="한눈에 보기" data-ux="Summary Card · Data Storytelling">
      <h4>📋 한눈에 보기</h4>
      <div className="gl-grid">
        <div>
          <span>최근 4주</span>
          <Delta x={r4} />
        </div>
        <div>
          <span>12주</span>
          <Delta x={r12} />
        </div>
        <div>
          <span>출렁임</span>
          <b>{swingLabel}</b>
        </div>
        <div>
          <span>오른 주</span>
          <b>
            {ups}/{h.length - 1}주
          </b>
        </div>
      </div>
      <p>{sentence}</p>
      <p className="muted small">영상 내용 자체는 범고래 박사에게 &lsquo;유튜버들은 뭐라고 해?&rsquo;를 눌러 보세요. 그때까지 나온 영상들을 모아 정리해 줘요.</p>
    </section>
  );
}

// ---------------------------------------------------------------- 이번 주 질문(토스: 한 화면에 질문 하나)
// 후기·직접 플레이: 처음 하는 사람은 화면 전체(광장·영상·종목 목록)를 받고 뭘 할지 몰라 [다음 주]만 누른다.
// → 매주 질문 하나와 버튼 2~3개. 답하면 주문이 담기고, 목록·시트는 더 보고 싶은 사람만.
export function WeekAsk({ v, orders, onOrder, onDone }: { v: View; orders: Order[]; onOrder: (o: Order) => void; onDone: () => void }) {
  const p = preview(v, orders);
  const byK = Object.fromEntries(v.assets.map((a) => [a.k, a]));
  const amt = (v.value >= 20_000_000 ? 1_000_000 : 500_000) * 2; // 쉬운 모드 금액 버튼의 가운데 값(보통 100만 원)
  const qtyFor = (a: Asset) => Math.min(maxBuy(v, p, a), Math.round(amt / (a.price * (1 + v.fees[a.market].buy))));
  const buyOk = (a: Asset | undefined): a is Asset => !!a && !a.locked && canBuy(v, p, a) === null && qtyFor(a) >= 1;
  const longs = v.pos.filter((x) => !x.short && x.qty > 0 && byK[x.k]);
  type Opt = { label: string; tone: "buy" | "sell" | "ghost"; o?: Order };
  let q: ReactNode;
  let opts: Opt[];
  if (longs.length) {
    // 가진 종목 중 지난주에 가장 크게 움직인 것 하나만 묻는다
    const a = longs.map((x) => byK[x.k]).sort((x, y) => Math.abs(y.chg) - Math.abs(x.chg))[0];
    const held = p.qty[a.k] ?? 0;
    q = (
      <>
        내가 가진 <b>{a.code}</b>, 지난주 <Delta x={a.chg} />. 어떻게 할까요?
      </>
    );
    opts = [
      ...(held >= 2 ? [{ label: "절반 팔기", tone: "sell" as const, o: { k: a.k, q: -Math.floor(held / 2) } }] : []),
      ...(buyOk(a) ? [{ label: `${won(amt)} 더 사기`, tone: "buy" as const, o: { k: a.k, q: qtyFor(a) } }] : []),
      { label: "그대로 둘래요", tone: "ghost" },
    ];
  } else {
    const hot = v.assets.filter((a) => !a.locked && a.k !== v.etf).sort((x, y) => y.hype - x.hype)[0];
    const etf = byK[v.etf];
    if (!hot) return null;
    q = (
      <>
        지난주 유튜브 화제 1위는 <b>{hot.code}</b>(<Delta x={hot.chg} />). 어떻게 할까요?
      </>
    );
    opts = [
      ...(buyOk(hot) ? [{ label: `${hot.code} ${won(amt)} 사기`, tone: "buy" as const, o: { k: hot.k, q: qtyFor(hot) } }] : []),
      ...(buyOk(etf) ? [{ label: `📊 시장 전체 ${won(amt)} 사기`, tone: "buy" as const, o: { k: etf.k, q: qtyFor(etf) } }] : []),
      { label: "이번 주는 쉬기", tone: "ghost" },
    ];
  }
  if (v.skip || opts.length < 2) return null;
  return (
    <motion.section className="week-ask" initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} aria-label="이번 주 질문" data-ux="One Question per Screen">
      <p className="wa-q">
        <span className="wa-tag">{v.t + 1}주차 질문</span> {q}
      </p>
      <div className="wa-btns">
        {opts.map((x) => (
          <button
            key={x.label}
            className={`qt-btn ${x.tone === "ghost" ? "" : x.tone} ${x.tone === "ghost" ? "wa-skip" : ""}`}
            onClick={() => {
              if (x.o) onOrder(x.o); // 담았다는 토스트(되돌리기 포함)는 onOrder 가 띄운다
              onDone();
            }}
          >
            {x.label}
          </button>
        ))}
      </div>
      <p className="muted small wa-more">다른 종목은 아래 목록에서 눌러 보세요</p>
    </motion.section>
  );
}
