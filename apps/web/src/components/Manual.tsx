// 게임 설명서: '시작 화면에 매뉴얼이 있으면 좋겠다', '게임을 이해하기 조금 어렵다'(현장 후기)
// 처음 온 사람에게는 한 번 저절로 뜨고, 홈·플레이 어디서든 다시 열 수 있다. 한 장에 한 가지만.
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Ant } from "./Characters";
import { Sheet } from "./ui";

interface Page {
  icon: string;
  title: string;
  lines: [string, string][]; // [아이콘, 한 줄]
  tip?: string;
}

// 6장 → 3장(후기 '어렵다'): 할 일 · 한 주 · 알아 둘 것. 나머지는 해 보면서 알게 한다
const PAGES: Page[] = [
  {
    icon: "🎯",
    title: "이 게임은요",
    lines: [
      ["⏪", "과거로 돌아가, 그때 실제 주가로 투자해요. 한 번 누르면 실제 1주가 지나가요."],
      ["💵", "가상의 1,000만 원으로 시작해요. 첫 판은 8주 연습, 그다음은 12주예요."],
      ["🏁", "유튜버 라이벌과 코스피보다 많이 벌면 이겨요."],
    ],
  },
  {
    icon: "🔁",
    title: "매주 할 일은 하나",
    lines: [
      ["❓", "맨 위 '이번 주 질문'에 버튼 하나로 답해요."],
      ["▶", "'다음 주'를 누르면 그 주의 진짜 가격으로 결과가 나와요."],
      ["💰", "위쪽 큰 숫자는 지금까지 번 돈이에요."],
    ],
    tip: "모르겠으면 '쉬기'를 골라도 돼요. 쉬는 것도 전략이에요.",
  },
  {
    icon: "💡",
    title: "알아 두면 좋은 것",
    lines: [
      ["🙈", "종목 이름은 '반도체 A'처럼 가려 뒀어요. 판이 끝나면 공개해요."],
      ["🐳", "종목을 누르면 범고래 박사에게 '왜 화제야?'를 물어볼 수 있어요."],
      ["😱", "많이 잃으면 멘탈이 깎이고, 0이 되면 전부 팔아 버려요(패닉셀). 위험할 때만 화면에 떠요."],
      ["🎓", "익숙해지면 홈에서 고수 모드: 수량 입력 · 공매도 · 자동 손절 같은 전략 카드."],
    ],
  },
];

export function Manual({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart?: () => void }) {
  const [i, setI] = useState(0);
  const pg = PAGES[i];
  const last = i === PAGES.length - 1;
  const close = () => {
    onClose();
    setTimeout(() => setI(0), 300);
  };
  return (
    <Sheet open={open} onClose={close} title="📖 게임 방법" wide>
      <div className="manual" data-ux="Onboarding · Carousel">
        <div className="mn-dots" role="tablist" aria-label="설명서 쪽">
          {PAGES.map((p, k) => (
            <button key={k} role="tab" aria-selected={k === i} aria-label={`${k + 1}쪽: ${p.title}`} className={k === i ? "on" : ""} onClick={() => setI(k)}>
              {p.icon}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={i} className="mn-page" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.18 }}>
            <h3>
              <span className="mn-ic">{pg.icon}</span> {pg.title}
            </h3>
            <ul>
              {pg.lines.map(([ic, t]) => (
                <li key={t}>
                  <span className="mn-li">{ic}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            {pg.tip && (
              <p className="mn-tip">
                <Ant char="office" mood="happy" size={34} />
                <span>{pg.tip}</span>
              </p>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="mn-nav">
          <button className="btn ghost" onClick={() => setI(i - 1)} disabled={i === 0}>
            ← 이전
          </button>
          <span className="muted small">
            {i + 1} / {PAGES.length}
          </span>
          {last ? (
            <button
              className="btn primary"
              onClick={() => {
                close();
                onStart?.();
              }}
            >
              {onStart ? "시작하기 ▶" : "알겠어요"}
            </button>
          ) : (
            <button className="btn primary" onClick={() => setI(i + 1)} data-autofocus>
              다음 →
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
