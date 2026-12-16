// 홈(#/): 내 방(3D) + 한 문장 + 시작. 처음 온 사람은 버튼 하나(연습 시즌)만 보인다(점진적 공개).
import { motion } from "motion/react";
import { useEffect, useState, useRef } from "react";
import { Ant, CHAR_META, type CharId } from "../components/Characters";
import { Art } from "../components/Art";
import { Manual } from "../components/Manual";
import { usePro } from "../lib/mode";
import { StoryIntro } from "../components/Story";
import { RoomView } from "../components/Scene";
import { Delta, Money, Sheet, TopBar, toast } from "../components/ui";
import { api, useAsync, type ApiError } from "../lib/api";
import { todayKst, won } from "../lib/format";
import { ALL_TITLES, charUnlocked, progress, save, starLabel, unlocked } from "../lib/progress";
import { nextFurniture, unlockedFurniture } from "../lib/room";
import { go, query } from "../lib/router";
import { sfx } from "../lib/sfx";
import { KEYS, read, write } from "../lib/storage";
import type { Market, Mode, RunOut } from "../lib/types";

const MK: Record<Market, string> = { KRX: "🇰🇷 국내 주식", US: "🇺🇸 미국 주식", CRYPTO: "🪙 코인" };
const CHARS = Object.keys(CHAR_META) as CharId[];

export default function Home() {
  const [p, setP] = useState(progress);
  const open = unlocked(p);
  const runId = read<string>(KEYS.run);
  const [cont, setCont] = useState<RunOut | null>(null);
  const sure = useRef(0);
  const [busy, setBusy] = useState<Mode | null>(null);
  // 결산의 '진짜 시즌 시작'은 홈을 거치지 않고 바로 개미 고르기로(버튼을 다시 찾지 않게)
  const [pick, setPick] = useState<Mode | null>(() => (query().start === "daily" ? "daily" : null));
  // 자유 플레이 기간: 12주(약 5분) · 24주(약 10분). 고른 값은 기억한다
  const [weeks, setWeeks] = useState<number>(() => (read<number>("ant:weeks") === 24 ? 24 : 12));
  // 처음 온 사람에게는 이야기(오프닝)를 한 번 저절로 보여 주고, 끝에서 게임 방법·첫 출근으로 잇는다
  // (교수님 피드백 '이미지 → 스토리·시나리오', 현장 후기 '게임을 이해하기 어렵다')
  const [story, setStory] = useState(() => !read("ant:story") && !read<string>(KEYS.run) && !query().start);
  const [manual, setManual] = useState(false);
  const [pro, setPro] = usePro();
  const board = useAsync(() => api.board(), []);
  const first = !p.practiced && p.runs === 0;
  const playedToday = p.dailyDone === todayKst();
  const char = (charUnlocked(p.char, p) ? p.char : "office") as CharId;
  const items = unlockedFurniture(p.stars);
  const nf = nextFurniture(p.stars);

  useEffect(() => {
    if (!runId) return;
    api
      .run(runId)
      .then((r) => (r.view.done ? write(KEYS.run, null) : setCont(r)))
      .catch((e) => (e as ApiError).kind === "notfound" && write(KEYS.run, null)); // 오프라인·서버 깨는 중이면 판을 지우지 않는다(다음에 이어하기)
  }, [runId]);

  const start = async (mode: Mode, c: CharId = char) => {
    // 하던 판이 있으면 한 번 더 눌러야 새 판(실수로 덮어쓰지 않게 — Confirmation Pattern)
    if (cont && Date.now() - sure.current > 6000) {
      sure.current = Date.now();
      toast(`하던 판(${cont.view.t + 1}주차)이 있어요. 새 판을 하려면 한 번 더 눌러 주세요${cont.view.mode === "daily" && mode === "daily" && cont.view.t > 0 ? ". 순위에는 처음 하던 판만 올라가요" : ""}`, { tone: "warn" });
      return;
    }
    setBusy(mode);
    sfx("confirm");
    try {
      const r = await api.newRun(mode, mode === "free" ? open : undefined, read<string>(KEYS.nick), mode === "practice" ? "office" : c, mode === "free" ? weeks : undefined);
      write(KEYS.run, r.id);
      write(KEYS.orders, null);
      go("/play");
    } catch (e) {
      toast((e as Error).message, { tone: "warn" });
    } finally {
      setBusy(null);
    }
  };

  const got = Object.keys(p.titles).length;


  return (
    <>
      <TopBar route="/" />
      <main className="page home">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">그때 실제 주가 그대로, 타임슬립 투자</p>
            <h1>
              그때로 돌아가면
              <br />
              <span className="grad">돈을 벌 수 있을까?</span>
            </h1>
            <p className="lead">실제 시장의 12주를 5분 만에. 유튜버보다 더 벌 수 있을까?</p>
            {/* 토스: 첫 화면의 큰 버튼은 하나. 처음 온 사람은 '첫 출근'만, 모드·설명은 작은 링크로 */}
            <div className="cta">
              {cont && (
                <button className="btn primary block" onClick={() => go("/play")}>
                  이어하기 · {cont.view.t + 1}/{cont.view.season}주 <Money x={cont.view.value - cont.view.deposits} />
                </button>
              )}
              {first && !cont ? (
                <>
                  <motion.button className="btn primary block glow" onClick={() => start("practice")} disabled={!!busy} whileTap={{ scale: 0.97 }}>
                    {busy === "practice" ? "시장을 여는 중…" : "첫 출근하기 🐜 (3분)"}
                  </motion.button>
                  <p className="muted small center">연습 8주 · 매주 질문 하나에 답하면 돼요.</p>
                </>
              ) : (
                <>
                  <button className={`btn ${cont ? "ghost" : "primary"} block`} onClick={() => setPick("daily")} disabled={!!busy}>
                    {playedToday ? "오늘의 시드 다시 하기(순위에는 첫 판만)" : `🗓️ 오늘의 시드 도전 · 12주(약 5분)${p.streak ? ` · 🔥${p.streak}일 연속` : ""}`}
                  </button>
                  <div className="mode-sw" role="radiogroup" aria-label="게임 난이도" data-ux="Progressive Disclosure · Mode">
                    <button role="radio" aria-checked={!pro} className={!pro ? "on" : ""} onClick={() => setPro(false)}>
                      🙂 쉬운 모드
                    </button>
                    <button role="radio" aria-checked={pro} className={pro ? "on" : ""} onClick={() => (setPro(true), toast("🎓 고수 모드: 수량 직접 입력 · 공매도 · 전략 카드 · 멘탈 구간 효과가 보여요"))}>
                      🎓 고수 모드
                    </button>
                  </div>
                </>
              )}
              <p className="center home-links">
                <button className="link" onClick={() => setManual(true)} data-ux="Help · Onboarding">
                  📖 게임 방법 1분
                </button>
                <span aria-hidden> · </span>
                <button className="link" onClick={() => setStory(true)}>
                  🎬 이야기 보기
                </button>
                {first && !cont ? (
                  <>
                    <span aria-hidden> · </span>
                    <button className="link" onClick={() => setPick("daily")}>
                      연습 건너뛰기
                    </button>
                  </>
                ) : (
                  <>
                    <span aria-hidden> · </span>
                    <button className="link" onClick={() => setPick("free")} disabled={!!busy} title="12주/24주 · 무작위 시장 · 순위 없음">
                      🎲 자유 플레이
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="hero-room">
            <RoomView char={char} items={items} mood="happy" height={320} outfit={p.outfit} />
            <button className="room-cap" onClick={() => go("/room")} data-ux="Progress · Collection">
              <span>⭐ {starLabel(p.stars)}</span>
              <span className="muted small">{nf ? `${nf.stars - p.stars}개 더 모으면 ${nf.icon} ${nf.name}` : "모든 가구를 모았어요!"}</span>
              <span className="link">내 방 →</span>
            </button>
          </div>
        </section>

        <section className="how" aria-labelledby="how">
          <h2 id="how" className="sec-title">
            한 판은 이렇게
          </h2>
          <ol className="steps" data-ux="Stepper · Onboarding">
            <li>
              <span className="st-ic">📱</span>
              <b>월요일 아침 피드</b>
              <span>종목 이름은 비밀!</span>
            </li>
            <li>
              <span className="st-ic">🛒</span>
              <b>사고팔고, 물어보고</b>
              <span>궁금하면 🐳 박사에게</span>
            </li>
            <li>
              <span className="st-ic">▶</span>
              <b>다음 주</b>
              <span>진짜 가격으로 결과가</span>
            </li>
            <li>
              <span className="st-ic">🏁</span>
              <b>결산 · 별 모으기</b>
              <span>별로 내 방 꾸미기 🎹 ♨️</span>
            </li>
          </ol>
          <button className="link center" onClick={() => setManual(true)}>
            📖 자세한 게임 방법 보기 →
          </button>
        </section>

        <div className="home-grid">
          {!first && (
          <section className="card" aria-labelledby="dex">
            <h2 id="dex" className="sec-title">
              🏅 내 칭호 {got}/{ALL_TITLES.length}
            </h2>
            <TitleDex owned={p.titles} />
            <p className="muted small">{p.runs ? `완주 ${p.runs}판 · 최고 등급 ${p.best}` : "판을 끝내면 투자 습관에 맞는 칭호가 붙어요."}</p>
          </section>

          )}
          {!first && (
          <section className="card" aria-labelledby="mk">
            <h2 id="mk" className="sec-title">
              🗺️ 갈 수 있는 시장
            </h2>
            <ul className="unlocks">
              {(["KRX", "US", "CRYPTO"] as Market[]).map((m) => (
                <li key={m} className={open.includes(m) ? "on" : ""}>
                  <span>{MK[m]}</span>
                  <span className="muted small">{open.includes(m) ? "✅" : m === "US" ? "🔒 한 판 끝내면" : "🔒 B 등급 받으면"}</span>
                </li>
              ))}
            </ul>
            <p className="muted small">오늘의 시드는 다 같이 하는 판이라 세 시장이 모두 열려 있어요.</p>
          </section>
          )}

          <section className="card" aria-labelledby="today">
            <h2 id="today" className="sec-title">
              🏆 오늘의 1등
            </h2>
            {board.status === "loading" && <p className="muted small">불러오는 중…</p>}
            {board.status === "error" && <p className="muted small">순위를 못 불러왔어요.</p>}
            {board.status === "ready" &&
              (board.data.rows.length === 0 ? (
                <p className="empty">아직 오늘 완주한 사람이 없어요. 1등 자리가 비어 있어요!</p>
              ) : (
                <ol className="mini-board">
                  {board.data.rows.slice(0, 3).map((r) => (
                    <li key={r.rank}>
                      <span>{["🥇", "🥈", "🥉"][r.rank - 1]}</span>
                      <Ant char={(r.char ?? "office") as CharId} size={26} />
                      <b>{r.nickname}</b>
                      <Delta x={r.ret} />
                    </li>
                  ))}
                </ol>
              ))}
            <a href="#/rank" className="link">
              전체 순위 →
            </a>
          </section>
        </div>

        <p className="disclaimer">
          과거 데이터로 만든 학습용 시뮬레이션이에요. 투자 권유가 아니며, 실제 종목명은 판이 끝난 뒤에만 공개해요.
          <br />
          데이터: 유튜브 51개 채널 언급 · 국내·미국 주가 · 코인 시세(실제 과거 기록)
        </p>
      </main>

      <StoryIntro
        open={story}
        onClose={() => {
          setStory(false);
          write("ant:story", true);
        }}
        onManual={() => setManual(true)}
        onStart={first && !cont ? () => start("practice") : undefined}
      />
      <Manual
        open={manual}
        onClose={() => {
          setManual(false);
          write("ant:manual", true);
        }}
        onStart={first && !cont ? () => start("practice") : undefined}
      />

      {/* 내 개미 고르기(킥루의 선수 고르기) */}
      <Sheet
        open={!!pick}
        onClose={() => setPick(null)}
        title="어떤 개미로 갈까요?"
        wide
        footer={
          // 시작 버튼은 늘 화면 아래에 붙어 있다(예전엔 개미 6명을 다 내려야 보였다)
          <button className="btn primary block" onClick={() => pick && start(pick, char)} disabled={!!busy}>
            {busy ? "시장을 여는 중…" : `${CHAR_META[char].name}로 ${pick === "free" ? `${weeks}주 ` : ""}시작 ▶`}
          </button>
        }
      >
        {pick === "free" && (
          <div className="len-pick" role="radiogroup" aria-label="시즌 기간" data-ux="Segmented Control">
            {[
              [12, "12주", "약 5분 · 가볍게"],
              [24, "24주", "약 10분 · 길게 버티기"],
            ].map(([n, label, sub]) => (
              <button
                key={n}
                role="radio"
                aria-checked={weeks === n}
                className={weeks === n ? "on" : ""}
                onClick={() => {
                  setWeeks(n as number);
                  write("ant:weeks", n);
                  sfx("tick");
                }}
              >
                <b>⏱️ {label}</b>
                <span className="muted small">{sub}</span>
              </button>
            ))}
          </div>
        )}
        <p className="muted small">개미마다 특성이 달라서 전략이 바뀌어요. {pick === "daily" ? "오늘의 시드는 모두 같은 시장에서 12주 · 12종목으로 가볍게 겨뤄요." : `자유 플레이는 시장 구간이 무작위인 ${weeks}주 · 20종목이에요.`}</p>
        <ul className="char-grid" data-ux="Card Select · Radio Group">
          {CHARS.map((c) => {
            const m = CHAR_META[c];
            const ok = charUnlocked(c, p);
            return (
              <li key={c}>
                <button
                  className={`char-card ${char === c ? "on" : ""}`}
                  disabled={!ok}
                  aria-pressed={char === c}
                  onClick={() => {
                    save({ char: c });
                    setP(progress());
                    sfx("tick");
                  }}
                >
                  <Art name={`char_${c}`} className="cc-art" alt="" fallback={<Ant char={c} mood={char === c ? "happy" : "calm"} size={64} />} />
                  <b>
                    {m.icon} {m.name}
                  </b>
                  <span className="cc-cash">💵 시작 {won(m.cash)}</span>
                  <span className="muted small">{ok ? m.perk : `🔒 ${m.unlock}`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>

    </>
  );
}


/** 칭호: 마우스를 올리거나 누르면 무슨 칭호인지, 어떻게 받는지 보여 준다(휴대폰에서도) */
function TitleDex({ owned }: { owned: Record<string, number> }) {
  const [sel, setSel] = useState<string | null>(null);
  const cur = ALL_TITLES.find((t) => t.name === sel);
  return (
    <>
      <ul className="dex" aria-label="칭호">
        {ALL_TITLES.map((t) => {
          const has = !!owned[t.name];
          return (
            <li key={t.name}>
              <button
                className={`dex-btn ${has ? "on" : ""} ${sel === t.name ? "sel" : ""}`}
                onMouseEnter={() => setSel(t.name)}
                onFocus={() => setSel(t.name)}
                onClick={() => setSel(sel === t.name ? null : t.name)}
                aria-label={has ? `${t.name}: ${t.desc}` : `아직 없는 칭호: ${t.hint}`}
                aria-pressed={sel === t.name}
              >
                {has ? t.icon : "❔"}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="dex-tip" aria-live="polite">
        {cur ? (
          owned[cur.name] ? (
            <>
              <b>
                {cur.icon} {cur.name}
              </b>
              <span>
                {cur.desc} · {owned[cur.name]}번 받음
              </span>
            </>
          ) : (
            <>
              <b>❔ 아직 없는 칭호</b>
              <span>힌트: {cur.hint}</span>
            </>
          )
        ) : (
          <span className="muted">칭호에 마우스를 올리거나 눌러 보세요</span>
        )}
      </div>
    </>
  );
}
