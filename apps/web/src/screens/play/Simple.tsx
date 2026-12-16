// 쉬운 모드(기본) 플레이 화면: 탭 없이 한 화면.
// 후기 "뭘 눌러야 할지 모르겠다 · 어렵다" → 처음 보이는 것을 '이번 주 질문 · 내 종목 · 다음 주' 셋으로 줄였다.
// 지운 기능은 없다: 피드·차트·전략 카드·공매도는 고수 모드(4개 탭)에, 종목 전체·라이벌·미션은 한 번 더 누르면 나온다.
import { motion } from "motion/react";
import { type ReactNode } from "react";
import { Delta, Money, SoundToggle } from "../../components/ui";
import { views, won } from "../../lib/format";
import type { Asset, View } from "../../lib/types";
import { canBuy, maxBuy, orderVerb, preview, type Order } from "./logic";

const unitOf = (v: View) => (v.value >= 20_000_000 ? 1_000_000 : 500_000) * 2; // 보통 100만 원

/** 위쪽 띠: 몇 주차 · 번 돈 하나 · 게임 방법 */
export function SimpleHud({ v, onHome, onHelp }: { v: View; onHome: () => void; onHelp: () => void }) {
  const low = v.tier.id === "anxious" || v.tier.id === "shaky";
  return (
    <header className="hud simple" data-tour="hud">
      <div className="hud-in">
        <button className="icon-btn" onClick={onHome} aria-label="홈으로(진행은 저장돼요)">
          ←
        </button>
        <div className="hud-week">
          <b>
            {v.t + 1}
            <small>/{v.season}주</small>
          </b>
          <span className="hud-prog" aria-hidden>
            <motion.i initial={false} animate={{ width: `${(v.t / v.season) * 100}%` }} />
          </span>
        </div>
        <div className="sh-money" title="번 돈 = 지금 자산 − 넣은 돈(월급·사건 돈은 빼고)" data-ux="One Number">
          <small>번 돈</small>
          <Money x={v.value - v.deposits} className="sh-big" />
          <small>내 자산 {won(v.value)}</small>
        </div>
        <button className="icon-btn" onClick={onHelp} aria-label="게임 방법 보기" title="게임 방법">
          ❓
        </button>
      </div>
      {/* 멘탈은 문제가 될 때만 보여 준다(점진적 공개) */}
      {low && (
        <p className="hud-note" role="status">
          {v.tier.icon} 멘탈 {v.mental} · {v.tier.desc}
        </p>
      )}
      {v.skip && <p className="hud-note">✈️ 이번 주는 거래할 수 없어요. 그대로 다음 주로 넘어가요.</p>}
    </header>
  );
}

type Opt = { label: string; tone: "buy" | "sell" | "ghost"; o?: Order };

/** 이번 주 질문. 후기 "끝까지 반도체 질문만 나온다" → 한 종목만 계속 묻지 않게 돌린다.
 *  - 짝수 주: 가진 종목 중 지난주 가장 크게 움직인 것(직전에 물은 종목이면 다음 것)
 *  - 홀수 주(또는 가진 게 없을 때): 아직 안 가진 유튜브 화제 종목 → 새 종목도 만나 보게 */
function question(v: View, orders: Order[]): { a: Asset; q: ReactNode; opts: Opt[] } | null {
  const p = preview(v, orders);
  const byK = Object.fromEntries(v.assets.map((a) => [a.k, a]));
  const amt = unitOf(v);
  const qtyFor = (a: Asset) => Math.min(maxBuy(v, p, a), Math.round(amt / (a.price * (1 + v.fees[a.market].buy))));
  // 현금이 모자라면 버튼에 적힌 금액만큼 못 산다 → 글자도 '남은 돈'으로
  const amtText = (a: Asset) => (qtyFor(a) * a.price < amt * 0.85 && maxBuy(v, p, a) <= qtyFor(a) ? "남은 돈으로" : won(amt));
  const buyOk = (a: Asset | undefined): a is Asset => !!a && !a.locked && canBuy(v, p, a) === null && qtyFor(a) >= 1;
  const longs = v.pos
    .filter((x) => !x.short && x.qty > 0 && byK[x.k])
    .map((x) => byK[x.k])
    .sort((x, y) => Math.abs(y.chg) - Math.abs(x.chg));
  const heldK = new Set(v.pos.map((x) => x.k));
  const hots = v.assets.filter((a) => !a.locked && a.k !== v.etf && !heldK.has(a.k)).sort((x, y) => y.hype - x.hype);
  const room = v.pos.length < v.maxHold;
  // 화제 종목도 주마다 1위만 고집하지 않는다(화제 상위 3개 중 주차로 돌림)
  const pool = hots.filter((a) => a.hype > 0).length ? hots.filter((a) => a.hype > 0) : hots;
  const hot = pool.length ? pool[Math.floor(v.t / 2) % Math.min(3, pool.length)] : undefined;
  const askNew = !longs.length || (v.t % 2 === 1 && room && buyOk(hot));
  if (longs.length && !askNew) {
    // 가진 종목이 여럿이면 2주마다 순서를 돌려 같은 종목만 묻지 않게
    const a = longs[Math.floor(v.t / 2) % longs.length];
    const held = p.qty[a.k] ?? 0;
    return {
      a,
      q: (
        <>
          내가 가진 <b>{a.code}</b>, 지난주 <Delta x={a.chg} />
        </>
      ),
      opts: [
        ...(held >= 2 ? [{ label: "절반 팔기", tone: "sell" as const, o: { k: a.k, q: -Math.floor(held / 2) } }] : []),
        ...(buyOk(a) ? [{ label: `${amtText(a)} 더 사기`, tone: "buy" as const, o: { k: a.k, q: qtyFor(a) } }] : []),
        { label: "그대로 둘래요", tone: "ghost" },
      ],
    };
  }
  if (!hot) return null;
  const etf = byK[v.etf];
  return {
    a: hot,
    q: (
      <>
        {longs.length ? "새 종목 어때요? " : ""}지난주 유튜브 화제 <b>{hot.code}</b>, 지난주 <Delta x={hot.chg} />
      </>
    ),
    opts: [
      ...(buyOk(hot) ? [{ label: `${hot.code} ${amtText(hot)} 사기`, tone: "buy" as const, o: { k: hot.k, q: qtyFor(hot) } }] : []),
      ...(!heldK.has(v.etf) && buyOk(etf) ? [{ label: `📊 시장 전체 ${amtText(etf)} 사기`, tone: "buy" as const, o: { k: etf.k, q: qtyFor(etf) } }] : []),
      { label: longs.length ? "안 살래요" : "이번 주는 쉬기", tone: "ghost" },
    ],
  };
}

/** 이번 주 카드: 질문 → 답하면 '담은 주문'으로 바뀐다(같은 자리, 같은 모양) */
export function WeekCard({
  v,
  orders,
  answered,
  onOrder,
  onAnswer,
  onCancel,
  onReask,
  onOpen,
  onMore,
  onNext,
}: {
  v: View;
  orders: Order[];
  answered: boolean;
  onOrder: (o: Order) => void;
  onAnswer: () => void;
  onCancel: (id: string) => void;
  onReask: () => void;
  onOpen: (k: string) => void;
  onMore: () => void;
  onNext: () => void;
}) {
  // 후기 "다른 종목 버튼이 맨 밑이라 못 찾는다" → 카드 안, 누를 곳 바로 밑에 둔다
  const more = (
    <button className="wc-more" onClick={onMore} data-ux="Progressive Disclosure">
      🔍 다른 종목 보기 <small>({v.assets.length}개)</small>
    </button>
  );
  // 운영 기록: 그만둔 연습 판 100개 중 91개가 첫 주를 한 번도 넘기지 않았다 → 첫 주에는 답한 바로 그 자리에서 결과로 넘어가게
  const go = v.t === 0 && (
    <button className="btn primary block glow" onClick={onNext} data-ux="Primary Action · Inline">
      첫 주 결과 보기 ▶
    </button>
  );
  const byK = Object.fromEntries(v.assets.map((a) => [a.k, a]));
  const qs = question(v, orders);
  if (v.skip) return null;
  // 주문을 담았으면: 담은 것만 보여 준다
  if (orders.length) {
    return (
      <section className="wcard done" aria-label="이번 주 주문" data-ux="Confirmation · Undo">
        <p className="wc-tag">{v.t + 1}주차 · 담은 주문</p>
        <ul className="wc-orders">
          {orders.map((o) => {
            const a = byK[o.k];
            const id = o.k + (o.s ? ":s" : "");
            return (
              <li key={id}>
                <span className={`tag ${o.s ? "short" : o.q > 0 ? "buy" : "sell"}`}>{orderVerb(v, o)}</span>
                <button className="link" onClick={() => onOpen(o.k)}>
                  <b>{a.code}</b>
                </button>
                <span className="muted small">{won(Math.abs(o.q) * a.price)}어치</span>
                <button className="icon-btn" onClick={() => onCancel(id)} aria-label={`${a.code} 주문 취소`}>
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
        <p className="wc-next">
          👇 <b>다음 주</b>를 누르면 그 주의 진짜 가격으로 사고팔아요
        </p>
        {go}
        {more}
      </section>
    );
  }
  // 쉬기로 했으면
  if (answered || !qs || qs.opts.length < 2) {
    return (
      <section className="wcard done" aria-label="이번 주">
        <p className="wc-tag">{v.t + 1}주차</p>
        <p className="wc-rest">{v.pos.length ? "😌 이번 주는 그대로 들고 가요" : "😌 이번 주는 쉬어요"}</p>
        {qs && qs.opts.length >= 2 && (
          <button className="link" onClick={onReask}>
            다시 고르기
          </button>
        )}
        {go}
        {more}
      </section>
    );
  }
  const h = v.headlines.find((x) => x.k === qs.a.k);
  return (
    <motion.section className="wcard" initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} aria-label="이번 주 질문" data-ux="One Question per Screen">
      <p className="wc-tag">{v.t + 1}주차 질문</p>
      <p className="wc-q">{qs.q}</p>
      {h && (
        <button className="wc-yt" onClick={() => onOpen(qs.a.k)} aria-label={`${qs.a.code} 자세히: ${h.t}`}>
          <span>📺 &ldquo;{h.t}&rdquo;</span>
          <small>
            <b>{qs.a.code}</b> 영상 · {h.ch} · 조회 {views(h.v)}
          </small>
        </button>
      )}
      <p className="wc-ask">어떻게 할까요?</p>
      <div className="wc-btns">
        {qs.opts.map((x) => (
          <button
            key={x.label}
            className={`qt-btn ${x.tone === "ghost" ? "wa-skip" : x.tone}`}
            onClick={() => {
              if (x.o) onOrder(x.o);
              onAnswer();
            }}
          >
            {x.label}
          </button>
        ))}
      </div>
      {more}
    </motion.section>
  );
}

/** 내 종목: 가진 것만, 한 줄씩 */
export function MyStocks({ v, onOpen }: { v: View; onOpen: (k: string) => void }) {
  if (!v.pos.length) return null;
  const byK = Object.fromEntries(v.assets.map((a) => [a.k, a]));
  return (
    <section className="sp-sec" aria-labelledby="my-h">
      <h2 id="my-h" className="sp-h">
        내 종목 <small>{v.pos.length}/{v.maxHold}</small>
      </h2>
      <ul className="sp-list">
        {v.pos.map((x) => (
          <li key={x.k}>
            <button className="sp-row" onClick={() => onOpen(x.k)}>
              <span className="sp-name">
                <b>{byK[x.k]?.code}</b>
                <small>{x.short ? `🐻 공매도 ${(-x.qty).toLocaleString()}주` : `${x.qty.toLocaleString()}주`}</small>
              </span>
              <span className="sp-r">
                <b>{x.short ? `갚을 돈 ${won(-x.value)}` : won(x.value)}</b>
                <Delta x={x.gain} />
              </span>
              <span className="sp-go" aria-hidden>
                ›
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 라이벌 순위 · 미션: 한 줄 두 칸(누르면 자세히) */
export function StatusRow({ v, onRivals, onMissions }: { v: View; onRivals: () => void; onMissions: () => void }) {
  const all = [v.twr, ...v.rivals.map((r) => r.twr), v.kospi];
  const rank = all.filter((x) => x > v.twr).length + 1;
  const done = v.missions.filter((m) => m.state === "done").length;
  const goal = v.goal && v.rivals[v.goal.i];
  const gap = goal ? v.twr - goal.twr : 0;
  return (
    <>
    <div className="sp-status">
      <button onClick={onRivals} data-ux="Leaderboard · Progressive Disclosure">
        <span aria-hidden>🏁</span>
        {goal ? (
          <span>
            <small>목표: {goal.name}</small>
            <b className={Math.abs(gap) < 0.0005 ? "" : gap > 0 ? "up" : "down"}>
              {Math.abs(gap) < 0.0005 ? "아직 동점" : gap > 0 ? `▲ ${(gap * 100).toFixed(1)}% 앞서요` : `▼ ${(-gap * 100).toFixed(1)}% 뒤져요`}
            </b>
          </span>
        ) : (
          <span>
            <small>유튜버 {v.rivals.length}명 · 코스피와</small>
            <b>{v.t === 0 ? "모두 출발선" : `${rank}등 / ${all.length}`}</b>
          </span>
        )}
      </button>
      <button onClick={onMissions} data-ux="Badge · Popover">
        <span aria-hidden>🎯</span>
        <span>
          <small>이번 시즌 미션</small>
          <b>
            {done}/{v.missions.length} 달성
          </b>
        </span>
      </button>
    </div>
    <p className="sp-snd">
      <SoundToggle />
    </p>
    </>
  );
}

/** 종목 전체: 접어 두고, 열면 한 줄씩(이름 · 지난주 · 유튜브 언급) */
export function AllStocks({ v, orders, open, onClose, onOpen }: { v: View; orders: Order[]; open: boolean; onClose: () => void; onOpen: (k: string) => void }) {
  if (!open) return null;
  const list = [...v.assets].sort((a, b) => Number(a.locked) - Number(b.locked) || Number(b.k === v.etf) - Number(a.k === v.etf) || b.hype - a.hype);
  return (
    <section className="sp-sec" aria-labelledby="all-h" id="all-stocks">
      <h2 id="all-h" className="sp-h sp-h-row">
        <span>
          전체 종목 <small>{v.assets.length}개</small>
        </span>
        <button className="link" onClick={onClose}>
          접기 ↑
        </button>
      </h2>
      {(
        <>
          <p className="muted small sp-note">가격은 지난주 마지막 날 값 · 이름은 끝나면 공개돼요</p>
          <ul className="sp-list" data-tour="market">
            {list.map((a) => {
              const held = v.pos.find((x) => x.k === a.k && !x.short)?.qty; // 담기만 한 주문은 아직 보유가 아니다
              const pend = orders.find((o) => o.k === a.k);
              return (
                <li key={a.k}>
                  <button className={`sp-row ${a.locked ? "locked" : ""}`} onClick={() => onOpen(a.k)}>
                    <span className="sp-name">
                      <b>
                        {a.k === v.etf ? "📊 " : ""}
                        {a.code}
                        {a.locked ? " 🔒" : ""}
                      </b>
                      <small>
                        {a.k === v.etf ? "시장 전체를 한 번에" : a.hype ? `📺 유튜브 ${a.hype}건` : "유튜브 조용"}
                        {held ? <span className="tag held">{held.toLocaleString()}주 보유</span> : null}
                        {pend ? <span className={`tag ${pend.q > 0 ? "buy" : "sell"}`}>{orderVerb(v, pend)} 예정</span> : null}
                      </small>
                    </span>
                    <span className="sp-r">
                      <b>{Math.round(a.price).toLocaleString("ko-KR")}</b>
                      <Delta x={a.chg} />
                    </span>
                    <span className="sp-go" aria-hidden>
                      ›
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
