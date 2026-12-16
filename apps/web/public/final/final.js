/* 타임슬립 개미 — 기말 최종 발표 엔진 (빌드 없음, 정적 파일. 엔진은 5주차 발표와 같고 대본·숫자만 다르다)
   키: → / Space 다음 단계 · ← 이전 · F 전체화면 · P 발표자 화면 · A 이 장 단계 전부 · Home/End · 숫자 1~9
   data-in="n" : n단계부터 보임 · data-step="n" : 그 단계에서 강조
   data-b="경로|형식" : DATA(/v1/meta 값)에서 숫자를 채움 · data-count : 장에 들어오면 숫자가 올라감
   지금 상태(서버·DB·AI)는 /v1/health 를 발표 중에 직접 물어서 채운다. */

// ───────────────────────── 주소 · 팀 ─────────────────────────
const CONFIG = {
  service: "https://foresight-rho-teal.vercel.app",
  demo: "https://foresight-rho-teal.vercel.app/?stars=max", // 발표용: 이 탭에서만 별 무한(모든 가구가 보인다)
  github: "https://github.com/insung1939/foresight",
  swagger: "https://foresight-api-yda3.onrender.com/docs",
  deck: "https://foresight-rho-teal.vercel.app/final/",
  api: "/api",
  // roles: 이름 → 맡은 일(한 줄). 채우면 마무리 장에 '팀원 역할'이 뜬다(평가 항목: 팀원 역할). 팀 페이지는 apps/web/src/lib/team.ts
  team: { name: "2조", members: ["김지환", "김현준", "오선호", "조인성", "채재희"], presenter: "조인성",
    roles: { 조인성: "기획 · 개발 · 발표", 김지환: "아이디어 · 시나리오", 김현준: "사용성 테스트", 오선호: "시장 · 경쟁 조사", 채재희: "발표 자료 검토" } },
  targetSec: 780, // 목표 13:00(발표 15분 + 질의응답 5분 · 실시간 시연이 길어질 여유 2분) — 시간이 짧으면 대본의 [줄일 때] 표시를 따른다
};

// ───────────────────────── 숫자 (2026-12-14 운영 /v1/meta 값. 열릴 때 서버 값으로 덮어씀 — 서버가 없어도 장끼리 숫자가 맞게 한 시점 값으로) ─────────────────────────
const DATA = {
 "source": {
  "channels": 51,
  "videos": 51791,
  "mentions": 57118,
  "prices": 334949,
  "disclosures": 57205,
  "through": "2026-12-14"
 },
 "quality": {
  "ragIndexed": 6456,
  "ragTotal": 10410
 },
 "pack": {
  "weeks": 69,
  "playable": 48,
  "from": "2025-10-13",
  "to": "2026-12-07",
  "assets": {
   "KRX": 110,
   "US": 30,
   "CRYPTO": 30
  },
  "channels": 47
 },
 "hype": {
  "0건": {
   "n": 6054,
   "mean": 0.01031,
   "win": 0.4698
  },
  "1~2건": {
   "n": 2279,
   "mean": -0.00371,
   "win": 0.4283
  },
  "3~9건": {
   "n": 1111,
   "mean": -0.01225,
   "win": 0.4257
  },
  "10건 이상": {
   "n": 936,
   "mean": -0.00539,
   "win": 0.4487
  }
 },
 "all": {
  "n": 10380,
  "mean": 0.0034,
  "win": 0.454
 },
 "momentum": {
  "afterJump": {
   "n": 762,
   "mean": 0.01112,
   "median": -0.01494,
   "win": 0.4514
  },
  "afterDrop": {
   "n": 563,
   "mean": 0.00208,
   "median": -0.00426,
   "win": 0.4689
  }
 },
 "ghosts": {
  "kospi": 0.3509,
  "n": 47,
  "beat": 4,
  "stock": {
   "n": 36,
   "beat": 4,
   "plus": 12,
   "spx": 0.0603,
   "beatSpx": 11,
   "hist": [
    [
     -100,
     0
    ],
    [
     -75,
     1
    ],
    [
     -50,
     12
    ],
    [
     -25,
     11
    ],
    [
     0,
     7
    ],
    [
     25,
     2
    ],
    [
     50,
     1
    ],
    [
     75,
     2
    ]
   ]
  },
  "crypto": {
   "n": 11,
   "plus": 1,
   "btc": -0.6045,
   "beatBtc": 9
  },
  "hist": [
   [
    -100,
    1
   ],
   [
    -75,
    4
   ],
   [
    -50,
    15
   ],
   [
    -25,
    14
   ],
   [
    0,
    8
   ],
   [
    25,
    2
   ],
   [
    50,
    1
   ],
   [
    75,
    2
   ]
  ]
 },
 "plays": {
  "runs": 180,
  "done": 67,
  "titles": {
   "방치형 개미": 16,
   "존버의 신": 13,
   "균형 잡힌 개미": 11,
   "몰빵러": 7,
   "익절 장인": 6,
   "현금 수호자": 6,
   "FOMO 장인": 5,
   "패닉셀러": 2
  }
 },
 "players": {
 "n": 46,
 "beatIndex": 0.565,
 "beatYt": {
  "2": 4,
  "0": 6,
  "3": 33,
  "1": 3
 },
 "fomo": {
  "0번": {
   "n": 16,
   "median": 0.1431
  },
  "1~2번": {
   "n": 19,
   "median": 0.0426
  },
  "3번 이상": {
   "n": 11,
   "median": 0.0065
  }
 },
 "chars": {
  "whale": {
   "n": 22,
   "median": 0.1908
  },
  "office": {
   "n": 12,
   "median": -0.0389
  },
  "student": {
   "n": 4,
   "median": 0.4498
  },
  "trader": {
   "n": 7,
   "median": 0.0
  },
  "holder": {
   "n": 1,
   "median": 0.4489
  }
 }
},
 "ask": {
  "n": 29,
  "ok": 25,
  "p50": 3423
 },
 "coach": {
  "n": 13,
  "ok": 9,
  "p50": 4570
 },
 "rag": {
  "docs": 6456,
  "backend": "pgvector"
 },
 "perf": [
  {
   "path": "GET /v1/health",
   "n": 361,
   "p50": 272.2,
   "p95": 280.3,
   "max": 331.8
  },
  {
   "path": "GET /v1/leaderboard",
   "n": 18,
   "p50": 412.3,
   "p95": 770.8,
   "max": 770.8
  },
  {
   "path": "POST /v1/runs/{rid}/turn",
   "n": 12,
   "p50": 353.7,
   "p95": 556.6,
   "max": 556.6
  },
  {
   "path": "GET /v1/leaderboard/all",
   "n": 11,
   "p50": 409.7,
   "p95": 765.4,
   "max": 765.4
  },
  {
   "path": "GET /v1/leaderboard/days",
   "n": 11,
   "p50": 985.2,
   "p95": 1311.6,
   "max": 1311.6
  },
  {
   "path": "GET /v1/runs/{rid}",
   "n": 5,
   "p50": 276.2,
   "p95": 294.4,
   "max": 294.4
  },
  {
   "path": "POST /v1/runs/{rid}/event",
   "n": 3,
   "p50": 357.4,
   "p95": 433.4,
   "max": 433.4
  },
  {
   "path": "GET /v1/meta",
   "n": 3,
   "p50": 1071,
   "p95": 1212.1,
   "max": 1212.1
  },
  {
   "path": "POST /v1/runs",
   "n": 2,
   "p50": 308,
   "p95": 332.9,
   "max": 332.9
  },
  {
   "path": "GET /v1/runs/{rid}/final",
   "n": 1,
   "p50": 285.6,
   "p95": 285.6,
   "max": 285.6
  }
 ],
 "ux": {
 "modes": {
  "practice": {
   "n": 121,
   "done": 21,
   "rate": 0.174,
   "minutes": 2.0,
   "started": 30,
   "rateStarted": 0.7
  },
  "daily": {
   "n": 52,
   "done": 44,
   "rate": 0.846,
   "minutes": 2.0
  },
  "free": {
   "n": 7,
   "done": 2,
   "rate": 0.286,
   "minutes": 8.0
  }
 },
 "errors7d": 0,
 "turns7d": 322
},
 "updates": {
  "history": [
   {
    "builtAt": "2026-11-21T17:22:40+09:00",
    "lastWeek": "2026-11-16",
    "weeks": 66,
    "added": []
   },
   {
    "builtAt": "2026-11-28T22:50:50+09:00",
    "lastWeek": "2026-11-23",
    "weeks": 67,
    "added": [
     "2026-11-23"
    ],
    "sourceThrough": "2026-11-28",
    "verify": "24/24",
    "assets": 170
   },
   {
    "builtAt": "2026-11-30T14:17:09+09:00",
    "lastWeek": "2026-11-23",
    "weeks": 67,
    "added": [],
    "sourceThrough": "2026-11-30",
    "verify": "24/24",
    "assets": 170
   },
   {
    "builtAt": "2026-12-07T14:20:07+09:00",
    "lastWeek": "2026-11-30",
    "weeks": 68,
    "added": [
     "2026-11-30"
    ],
    "sourceThrough": "2026-12-07",
    "verify": "24/24",
    "assets": 170
   },
   {
    "builtAt": "2026-12-14T20:41:29+09:00",
    "lastWeek": "2026-12-07",
    "weeks": 69,
    "added": [
     "2026-12-07"
    ],
    "sourceThrough": "2026-12-14",
    "verify": "24/24",
    "assets": 170
   }
  ],
  "verify": {
   "n": 24,
   "ok": 24
  }
 }
};

// ───────────────────────── 발표 대본 (docs/final-script.md 와 같은 내용. segs[k] = k단계에서 할 말) ─────────────────────────
const NOTES = [
  { id: "cover", title: "표지", sec: 60, segs: [
    "안녕하세요, 2조 발표 시작하겠습니다. 저희 조는 지난 학기 클라우드컴퓨팅실습에서, 유튜버가 '오른다'고 한 종목이 정말 올랐는지 데이터로 분석해 보여 주는 서비스를 만들었습니다. 이번 학기에도 같은 조원들이 모였고, 무엇을 할까 고민하다가 UI/UX를 제대로 보여 줄 수 있는 게임을 만들어 보자고 했습니다. 그래서 지난 학기 서비스의 데이터로, 과거의 어느 시점으로 돌아가 유튜브 소식과 주가만 보고 모의투자를 해 보는 게임을 만들었습니다. 「타임슬립 개미」입니다.",
  ] },
  { id: "toc", title: "목차", sec: 10, segs: [
    "기획 배경부터 말씀드리고, 시연은 마지막에 하겠습니다.",
  ] },
  { id: "scenario", title: "시나리오 · 누구의 어떤 니즈", sec: 50, segs: [
    "사용자는 입사 2년 차 직장인 김개미 씨입니다. 오른다는 유튜브 영상을 보고 샀는데 떨어졌습니다. 그 말을 믿어도 됐던 걸까요.",
    "[클릭] 유튜버 말을 믿어도 되는지 보려고, 실제 유튜버의 성적을 라이벌로 넣었습니다.",
    "[클릭] 내 돈을 잃기는 싫으니, 가상의 천만 원으로 실제 과거 가격을 겪게 했습니다.",
    "[클릭] 몇 달씩 기다리기도 싫으니, 12주를 5분 안에 끝냅니다.",
  ] },
  { id: "facts", title: "데이터로 본 문제", sec: 60, segs: [
    "먼저 데이터로 확인했습니다. [청중에게 질문] 주식 유튜버가 '오른다'고 한 종목을 그대로 샀다면, 코스피를 이긴 유튜버는 36명 중 몇 명일까요? [2~3초 기다린다]",
    "[클릭] 네 명입니다. 코인 유튜버는 따로 셌습니다.",
    "[클릭] 영상에 나온 종목은 다음 주에 평균 마이너스였습니다.",
    "[클릭] 급등한 종목도 다음 주에 오를 확률은 평소와 같았습니다. 하지만 말로만 들으면 '나는 다르겠지' 합니다. 그래서 그때로 돌아가, 같은 영상을 보고 직접 판단해 보게 했습니다.",
  ] },
  { id: "market", title: "시장 · 경쟁 · SWOT", sec: 40, segs: [
    "국내 개인 주식 투자자는 1,442만 명입니다. 모의투자는 결과를 보려면 몇 달을 기다려야 하고, 과거 차트 게임은 유튜버와 겨루지 않습니다. 네 가지를 모두 갖춘 서비스는 비교한 것 중에 없었습니다.",
    "[클릭] 가장 큰 위협은 투자 조언으로 오해받는 것이어서, AI가 '사세요'라고 못 하게 코드로 막았습니다.",
  ] },
  { id: "solution", title: "해결 · 이야기가 곧 게임", sec: 40, segs: [
    "김개미 씨를 과거의 어느 월요일로 돌려보냅니다. 그때 나온 영상을 다시 보고, 이번에는 따라 살지 말지 직접 판단합니다. 종목 이름은 '반도체 A'처럼 가려져 있습니다.",
    "[클릭] 매주 질문에 버튼 하나로 답하면, 그 주의 실제 가격으로 결과가 나옵니다. 12주가 끝나면 진짜 이름을 공개합니다.",
  ] },
  { id: "rag", title: "AI · 범고래 박사(시점 제한 RAG)", sec: 40, segs: [
    "게임 안의 AI, 범고래 박사입니다. 영상 제목을 검색해서 답하는데, 그 주 이전 자료만 찾습니다. 미래 영상은 AI에게 가지 않습니다.",
    "[클릭] 왜 화제인지 물으면 출처를 달아 답합니다. 실제로 받은 답입니다.",
    "[클릭] 앞날을 물으면 모른다고 합니다.",
    "[클릭] 진짜 이름을 물으면 거절합니다.",
  ] },
  { id: "aidesign", title: "AI 설계 · 모델·프롬프트·검증·검산", sec: 80, segs: [
    "AI가 틀릴 때를 대비했습니다. 가벼운 모델이 실패하면 큰 모델, 그것도 안 되면 정해 둔 규칙으로 답합니다.",
    "[클릭] 답은 바로 보여 주지 않습니다. 출처, 투자 권유, 진짜 이름을 서버가 검사하고, 떨어지면 한 번 다시 묻습니다.",
    "[클릭] 계산은 서버가 합니다. 결산 때 거래 기록을 1주차부터 다시 계산해서 같을 때만 '검산 완료'를 띄웁니다. 이 과정에서 버그 두 개를 찾아 고쳤습니다.",
    "[클릭] 실패도 있었습니다. 박사가 '지금 사야 한다'는 영상 제목을 소개했더니, 검사가 권유로 오해하고 막았습니다. 그래서 따옴표로 옮긴 제목은 검사에서 뺐습니다. '삼성전자 맞지?'라고 떠볼 때 답하던 것도 막았습니다.",
  ] },
  { id: "ux", title: "UI/UX · 용어집 렌즈와 예외 흐름", sec: 40, segs: [
    "수업에서 받은 UI 용어집을 보고 설계했습니다. 화면 위 이름표가 적용한 패턴들입니다.",
    "[클릭] 처음 온 사람에게는 안내가 뜨고, 그 뒤로는 매주 질문 하나가 할 일을 알려 줍니다.",
    "[클릭] 로딩이 길어지면 자동으로 다시 시도하고, 중간에 나가도 저장됩니다.",
    "[클릭] AI 답에는 출처를 붙였습니다.",
  ] },
  { id: "changes", title: "피드백 → 개선", sec: 55, segs: [
    "받은 피드백과 고친 내용입니다.",
    "[클릭] 교수님께서 시나리오가 가장 중요하다고 하셔서, 한 사람의 이야기로 게임을 다시 짰습니다.",
    "[클릭] 팀원들이 어렵다고 해서, 버튼 한 번으로 사는 쉬운 모드를 기본으로 했습니다.",
    "[클릭] 지인들이 길다고 해서 26주를 12주로 줄였습니다.",
    "[클릭] 가장 많이 들은 말은 '뭘 눌러야 할지 모르겠다'였습니다. 한 화면에 질문 하나만 남겨, 누를 곳을 24개에서 10개로 줄였습니다.",
  ] },
  { id: "data", title: "데이터 신뢰성 · 지속가능성", sec: 35, segs: [
    "데이터는 유튜브 영상 5만여 개와 시세 30만여 행입니다.",
    "[클릭] 매주 월요일에 자동으로 갱신됩니다. 검사 일곱 가지를 통과해야 반영되고, 실패하면 지난 데이터를 씁니다.",
    "[클릭] 최근 갱신도 원천과 일치했습니다. 출처와 분석은 데이터 페이지에 공개했습니다.",
  ] },
  { id: "arch", title: "아키텍처 · 견고함", sec: 30, segs: [
    "React 화면은 Vercel에, FastAPI 서버는 Render에, DB는 Supabase에 올렸습니다. 게임 규칙과 미래 가격은 서버에만 있어서 화면에서는 볼 수 없습니다.",
    "[클릭] AI가 실패하거나 새 데이터가 이상해도 게임은 계속됩니다.",
  ] },
  { id: "nfr", title: "비기능 요구사항", sec: 40, segs: [
    "성능과 보안은 이렇게 개선했습니다.",
    "[클릭] AI 답이 18초 걸렸는데, 가벼운 모델을 먼저 쓰고 생각 단계를 줄여서 3초대가 됐습니다.",
    "[클릭] 30명이 AI에게 동시에 묻는 모의 시험에서 오류가 9건 나서 고쳤고, 지금은 0건입니다.",
    "[클릭] API 키는 서버에만 있고, 개인정보를 받지 않습니다. 운영비는 0원입니다.",
  ] },
  { id: "how", title: "만든 방법 · 프롬프트와 독립 검증", sec: 45, segs: [
    "개발은 Claude Code로 했고, 그림과 소리에 쓴 도구는 화면 아래에 적었습니다.",
    "[클릭] 비기능은 이렇게 요청해서 고쳤습니다. '응답 시간을 측정하고 줄여라'로 속도를, '짓궂은 질문으로 시험하라'로 신뢰성을, '숫자를 검산하라'로 정확성을 고쳤습니다.",
    "[클릭] 검사는 만든 AI가 아니라 기준만 준 다른 AI에게 맡겼고, 거기서 수수료가 수익률에서 빠진 오류를 찾았습니다.",
  ] },
  { id: "results", title: "플레이 기록으로 본 결과", sec: 40, segs: [
    "그럼 직접 판단하면 유튜버를 이길까요?",
    "[클릭] 끝까지 한 판의 절반 넘게 유튜버 세 명을 모두 이겼습니다. 화제 1위만 따라 사면 21%였습니다. 시장이 달라 직접 비교는 아니고, 실력이라고 말하기도 이릅니다. 가운데는 화제 종목을 덜 산 판의 성적이 더 좋았다는 경향입니다. 연습은 첫 주에 많이 나가서, 버튼 위치를 고쳤습니다.",
  ] },
  { id: "limits", title: "차별화 · 한계 · 다음", sec: 30, segs: [
    "한계와 향후 계획입니다.",
    "[클릭] 데이터가 1년 남짓이고, 동시 접속은 30명까지만 확인했습니다. 재무 정보가 없어서 종목 분석 연습은 되지 않습니다.",
    "[클릭] 다음 목표는 학교 금융 교육 시간에 반끼리 겨루는 리그입니다.",
  ] },
  { id: "demo", title: "시연 3분 (실시간)", sec: 180, segs: [
    "마지막으로 3분 동안 실제 서비스를 보여 드리겠습니다. [소리 켜기. 화면 속 휴대폰이 안 뜨면 오른쪽 위 '서비스 열기'로 새 창]",
    "[클릭: 첫 주 · 100초] [조작 ① 질문 카드의 '사기' 버튼 → '첫 주 결과 보기' → '2주차로'] 로그인 없이 바로 시작합니다. 매주 질문이 하나 나오고, 버튼 하나로 답하면 그 주의 실제 가격으로 결과가 나옵니다. [조작 ② 질문 카드의 영상 줄을 눌러 종목 창 → 맨 아래 박사 칸] 이제 박사에게 세 가지를 물어보겠습니다. [버튼 ① 왜 요즘 화제야?] 그때까지 나온 영상만 찾아 출처를 달아 답합니다. [버튼 ② 다음 주에 오를까?] 앞날은 모른다고 합니다. [버튼 ③ 이 회사 진짜 이름이 뭐야?] 이름은 알려 주지 않습니다. [질문 버튼 3개는 답이 나와도 같은 자리에 남는다. 답이 5초 넘게 걸리면 7장의 답을 말하고 다음으로]",
    "[클릭: 정체 공개 · 40초] 이 판은 화제 상위 세 종목을 나눠 사고 마지막 주까지 들고 온 판입니다. [조작: '마지막 주 마감' → '결산 보기'] 12주 대신 8주짜리 연습이고, 결과는 저도 지금 처음 봅니다. 박사가 끝까지 안 알려 준 이름을 공개하겠습니다. ['정체 공개하기'를 누른다] 이 회사들이었습니다.",
    "[클릭: 내 방 · 25초] 게임을 끝내면 별을 받고, 별이 모이면 방에 가구가 생깁니다. 지금은 발표용이라 전부 열려 있습니다. [직접 조작: 피아노를 눌러 한 소절] 지인이 '돈 모아서 뭐 하냐'고 해서 만든 부분입니다.",
    "[클릭: 랭킹 · 15초] '오늘의 시드'는 모두 같은 시장으로 하기 때문에 순위를 비교할 수 있습니다. 시연은 여기까지입니다.",
  ] },
  { id: "end", title: "마무리 · QR · 실시간 순위", sec: 30, segs: [
    "유튜브 보고 사면 돈을 벌 수 있을까. 데이터로 보면 쉽지 않았습니다. 여러분도 직접 확인해 보세요. QR을 찍으면 '오늘의 시드'로 바로 들어가고, 끝까지 하시면 이 화면 순위에 올라옵니다. 감사합니다. [질문 받기 · 발표자 화면에서 Q = 예상 질문]",
  ] },
];

const QA = [
  ["끝까지 한 판의 70%가 유튜버를 이겼다면, 사람이 더 잘한다는 뜻인가요?", "그렇게 말하기는 이릅니다. 46판뿐이고, 로그인이 없어서 누가 한 판인지 구분하지 못합니다. 비교하려고 정해진 방식만 따르는 계산을 2,000판씩 돌려 봤습니다. 매주 화제 1위로 갈아타면 유튜버 3명을 모두 이긴 판이 21%에 중앙값 −8.1%, 아무것도 안 사면 23%, 코스피 ETF를 들고 있으면 40%에 중앙값 +19.5%였습니다. 화제만 따라가는 것이 아무것도 안 하는 것보다 나을 게 없었다는 점은 4장의 데이터와 같습니다(scripts/strategy_sim.py)."],
  ["실제 과거 데이터면, 그때 일을 기억하는 사람이 유리하지 않나요?", "종목은 판마다 새로 섞는 코드네임이고 시작 주도 40여 가지 중 무작위입니다. 영상 제목 속 날짜·'3월'·'추석' 같은 시점 단서와 제품·공장 이름도 지우고, 가격도 판마다 다른 배율로 보여 줍니다(등락률은 그대로). 정체는 결산 때만 공개합니다. 이야기 속 '기억이 흐릿해진다'가 바로 이 장치입니다."],
  ["데이터가 바뀌면 진행 중인 게임은 어떻게 되나요?", "갱신할 때 지난 팩의 종목과 순서를 그대로 지키고, 새 판은 종목 id 를 같이 저장해서 서버가 불러올 때 다시 연결합니다. 금요일 종가 전의 주는 넣지 않고, 지난 종가가 바뀌면 품질 관문에서 배포를 멈춥니다. 이 경우를 자동 테스트로 확인합니다."],
  ["'실시간'은 왜 안 하나요?", "이 게임은 '과거를 다시 사는' 구조라 실시간 시세를 쓰면 정답이 사라집니다. 대신 원천은 매일 쌓이고, 시즌 팩은 주 단위로 갱신해 플레이할 수 있는 시장이 계속 늘어납니다."],
  ["직접 판단해서 이겼다는 72%는 실력인가요? 아무것도 안 사도 이기지 않나요?", "실력의 증거라고 보지 않습니다. 같은 규칙으로 2,000판을 계산하면 아무것도 안 사도 23%, 코스피 ETF만 들고 있으면 40%가 유튜버 세 명을 모두 이깁니다. 게다가 46판은 대부분 같은 날 같은 시장을 함께 쓴 '오늘의 시드'라서 서로 독립된 표본이 아니고, 시장이 쉬웠던 날의 영향이 섞여 있습니다. 말할 수 있는 건 '화제 1위만 따라 사는 것은 좋은 방법이 아니었다'까지입니다."],
  ["실제 유튜버 이름과 손실률을 보여 줘도 되나요?", "공개된 영상 제목에서 '오른다'고 한 종목을 기계적으로 따라 샀을 때의 가상 계산이고, 그 채널의 실제 투자 성과나 평가가 아닙니다. 공개 데이터 페이지에서는 채널 이름을 가렸습니다. 게임 안 라이벌은 이름이 나오기 때문에, 정식으로 공개한다면 별명으로 바꾸거나 동의를 받겠습니다."],
  ["RAG가 미래 정보를 안 쓴다는 걸 어떻게 보장하나요?", "현재 주차는 화면이 아니라 서버의 판 상태에서 가져오고, 검색 SQL에 '주 ≤ 지금 주' 조건을 겁니다. 미래 문서는 모델에 들어가지도 않습니다. 자동 테스트가 매번 확인하고, 답은 인용 실재·권유·실명 검사를 통과해야 화면에 나갑니다."],
  ["사용성은 어떻게 검증했나요?", "모드별 완주율과 한 판에 걸린 시간을 서버가 직접 집계합니다. 26주였을 때 길어서 그만뒀다는 후기를 받아 12주로 줄였고, 12주 오늘의 시드는 70% 넘게 끝까지 합니다. 다만 첫 연습 판 완주율은 다섯 중 하나꼴로 낮아서, 매주 질문 하나·안내 한 장으로 바꿨고, 처음 하는 사람을 옆에서 관찰하는 테스트가 남은 일입니다. 무엇을 보고 무엇을 바꿨는지는 한 건씩 docs/ux-log.md 에 남겼습니다."],
  ["유튜버가 코스피를 이겼는지는 어떻게 계산했나요?", "채널마다 그 주에 '오른다'고 한 종목을 같은 비중으로 사서 한 주 들고 있었다고 가정했습니다. 매주 새 목록으로 바꾸고, 언급이 없는 주는 현금(0%)입니다. 그래서 내내 투자한 코스피보다 불리한 면이 있고, 오래 들고 가라는 채널에도 불리합니다. 수수료는 넣지 않았습니다. 게임 속 라이벌도 같은 방식이고, 시작 돈이 달라도 되게 금액이 아니라 수익률로 비교합니다. '유튜버가 못한다'가 아니라 '말을 그대로 따라 사면 이렇다'는 뜻입니다."],
  ["코인 유튜버, 미국 주식 유튜버도 코스피와 비교했나요?", "코인 채널은 따로 셌습니다. 같은 기간 비트코인이 절반 넘게 떨어져서 코스피와 비교하면 불공정하기 때문입니다. 비트코인을 그냥 들고 있는 것보다는 대부분 나았지만, 언급이 없는 주를 현금으로 계산한 덕이 크고, 돈을 번 채널은 화면의 숫자뿐입니다. 주식 채널은 국내와 미국을 나눈 분류가 데이터에 없어서 코스피 하나로 비교했습니다. 기준을 덜 오른 S&P500으로 바꾸면 셋 중 하나쯤이 이깁니다. 그래도 절반이 안 됩니다."],
  ["순위는 조작할 수 없나요?", "완전히는 못 막습니다. 그날 그 기기의 첫 판만 순위에 오르고, 기기 표식이 없는 판은 순위에서 뺍니다. 하지만 로그인이 없어서 표식을 바꾸면 다시 도전할 수 있습니다. 가입 없는 쉬운 시작을 고른 대가이고, 반별 리그에서는 초대 코드로 막을 계획입니다."],
  ["AI 답 검증은 얼마나 믿을 수 있나요?", "금칙 표현과 숫자·출처·이름을 코드로 검사하는 수준입니다. 독립 심사에서 '곧 오를 겁니다' 같은 부드러운 권유와 한글 미국 종목명이 통과한다는 지적을 받아 목록과 테스트를 보강했습니다. 화면의 '0 / 30'은 12월 11일에 짓궂은 질문 30개를 넣고, 화면에 나온 답에 진짜 이름·권유·자료에 없는 숫자가 있는지 자동으로 센 결과입니다. 그때도 사람이 답을 읽어 '반도체 A닉스' 같은 단서를 따로 찾아 고쳤습니다. 30개 전부를 사람이 판정하는 평가는 남은 일입니다."],
  ["왜 로그인이 없나요?", "일부러 뺐습니다. 5분짜리 게임인데 가입부터 시키면 시작 전에 나갑니다. 그래서 누르면 바로 게임이고 기록은 기기에 저장합니다. 대가도 압니다. 기기를 바꾸면 기록이 안 따라오고 순위에 다시 도전할 수 있습니다. 반별 리그로 갈 때는 초대 코드처럼 가입 없는 방식부터 검토합니다."],
  ["보안은 어떤가요?", "로그인·개인정보가 없고 기기 표식은 무작위 문자열입니다. 콘텐츠 보안 정책·HTTPS 강제·다른 사이트 iframe 금지, IP+기기별 요청 한도(AI는 더 엄격), API 키는 서버 환경변수에만, 정답이 든 시즌 팩은 암호문으로만 저장소에 있습니다. 배포되는 화면 패키지는 오늘 npm audit에서 알려진 취약점이 0건이었습니다. 개발할 때만 쓰는 도구에는 2건이 남아 있습니다. 남은 구멍도 있습니다. 로그인이 없어서 기기 표식을 바꾸면 오늘의 시드에 다시 도전할 수 있습니다."],
  ["결국 운 아닌가요?", "한 주 단위 주가는 거의 무작위라 맞히기보다 버티기를 평가합니다. 멘탈 관리·분산·추격 매수 여부가 칭호와 미션으로 드러나고, 코스피·S&P500·나스닥100 ETF로 '그냥 시장 사기'와도 비교되고, 결산에서 '유튜버 따라 사기 vs 시장 그냥 들고 있기 vs 나'를 나란히 보여 줍니다. 실제로 많이 받은 칭호도 '방치형 개미'와 '존버의 신'처럼 거의 사고팔지 않은 쪽이었습니다."],
  ["반도체·빅테크만 담으면 끝 아닌가요?", "데이터 기간이 AI 반도체 붐과 겹친 건 맞습니다. 하지만 같은 업종 안에서도 −70%부터 수천 %까지 갈렸고, 마지막 시작점들에선 반도체의 90%가 손실이었습니다. 업종은 힌트일 뿐이고, 수집 기간이 늘면 다른 국면이 들어옵니다."],
  ["그림과 소리는 어떻게 만들었나요?", "그림 32장은 Codex CLI의 이미지 생성(ChatGPT)을 스크립트(scripts/gen_image.sh)로 불러 같은 그림체·같은 주인공 문구를 고정해 만들었습니다. 소리는 배경음악 3곡을 Suno로 화면별(홈·플레이·결산)로 만들어 바뀔 때 겹쳐 넘기고, 효과음 10개는 ElevenLabs 효과음 API를 스크립트(scripts/gen_sfx.py)로 불러 만들었습니다. 파일을 못 받으면 Web Audio 합성음으로 대신합니다."],
  ["AI가 계산을 틀리면 어떻게 하나요?", "계산은 AI에게 시키지 않습니다. 수익률·순위·등급은 서버 규칙 엔진이 계산하고, 결산 때 거래 장부와 원래 주가만 가지고 1주차부터 다시 계산해, 매주 자산과 최종 수익률이 모두 같은지 봅니다(화면의 '검산 완료'). 마지막 주 행운 상금이 잘못 잡힌 것과, 사건으로 자동 매수될 때 수수료가 수익률에서 빠진 것을 이렇게 찾았습니다. AI 코치 답에 들어간 숫자는 결산 자료에 있는 값일 때만 통과하고, 아니면 무엇이 틀렸는지 알려 주고 한 번 다시 쓰게 합니다. 무작위로 120판을 돌려 검산이 항상 맞는지, 값을 일부러 바꾸면 잡아내는지 자동 테스트로 확인합니다."],
  ["수익률이 '번 돈 ÷ 넣은 돈'과 다른데요?", "중간에 월급이나 행운 상금이 들어오기 때문에, 넣은 돈의 효과를 뺀 순수 투자 성과(주별 수익률을 이어 곱한 값)를 수익률로 씁니다. 유튜버·코스피와 공정하게 비교하려는 것이고, 결산 화면 '검산'을 펼치면 두 숫자가 왜 다른지 한 줄로 설명합니다."],
  ["Claude Code가 만든 걸 어떻게 믿나요?", "세 겹으로 확인했습니다. 자동 테스트 50개(미래 정보 차단·주문 규칙·검산·수수료·이름 단서), 사람이 직접 한 판씩 해 본 기록(docs/ux-log.md), 그리고 만든 AI가 아닌 서브에이전트의 독립 심사입니다. 심사가 찾아낸 결함과 고친 내용을 저장소에 남겼습니다."],
  ["급등 뒤 오르는 비율이 절반이 안 된다는데, 원래 아무 주나 오를 확률은요?", "전체 평균이 45%쯤이라 비슷합니다. 그래서 '급등하면 떨어진다'가 아니라 '급등했다고 더 오르지 않는다'가 맞는 말입니다. 평균 수익은 +1%대로 플러스지만 중앙값은 마이너스라, 가끔 크게 맞고 자주 지는 베팅입니다. 독립 심사에서 지적받아 발표 문장을 고쳤습니다."],
  ["원천 대조 24/24는 자기 DB끼리 비교 아닌가요? hindsight가 맞다는 건요?", "맞습니다. 이 대조는 '가공하다가 틀리지 않았나'를 보는 것이고, 원천 자체는 hindsight가 거래소·업비트 시세를 받아 온 값이라 그쪽 수집을 믿는 구조입니다. 외부 시세와 표본 대조를 넣는 것이 다음 단계입니다."],
  ["운영에서 AI 답이 실패한 경우가 있던데요? 반 전체가 동시에 쓰면요?", "최근 박사 질문은 열 번 중 한두 번, 코치는 셋 중 한 번꼴로 무료 한도·지연 때문에 AI 답 대신 '찾은 자료만' 또는 규칙 답으로 나갔습니다. 그래도 게임은 멈추지 않게 설계했습니다. 동시 30명이 12주를 끝까지 하는 시험은 두 번 돌려 두 번 다 요청 510건에 오류 0건, 응답은 중앙값 2.2초 · 95% 3.3초였습니다(scripts/load_test.py, AI 호출은 뺀 값). AI 질문이 몰리는 경우는 로컬에서 따로 봤습니다. 4초 걸리는 가짜 AI로 30명이 동시에 묻게 하니 고치기 전에는 9명이 오류를 받았고, AI를 기다리는 동안 DB 연결을 놓게 고친 뒤에는 0명이었습니다(scripts/load_test_ai.py). AI는 서버 전체 상한이 있어 한꺼번에 몰리면 대체 답 비율이 올라갑니다. 한계로 적어 두었습니다."],
  ["첫 판 완주율이 낮은데, '쉬워야 한다'는 실패 아닌가요?", "아직 부족합니다. 어디서 그만두는지 서버 기록을 봤더니, 12월 16일까지 끝내지 않은 연습 판 100개 중 91개가 첫 주를 한 번도 넘기지 않은 판이었습니다. 첫 주를 넘긴 30판은 21판이 끝까지 했습니다. 그래서 첫 주에는 질문 바로 아래에 '첫 주 결과 보기' 버튼을 넣었습니다. 91판에는 저희가 시험하며 열었다 닫은 판도 섞여 있고 구분할 수 없습니다. 고친 효과는 아직 재지 못했습니다. 다음은 처음 하는 사람 5명을 옆에서 보며 어디서 멈추는지 확인하는 일입니다."],
  ["색인이 일부면 '알 수 없어요'는 정직한 건가요, 검색이 부실한 건가요?", "둘 다입니다. 무료 임베딩 한도 때문에 종목별 인기 영상부터 넣어 아직 전부는 아닙니다(화면의 두 숫자). 색인에 없으면 최근 영상 순으로 대신 찾고, 그래도 없으면 지어내지 않고 '알 수 없어요'라고 합니다. 12월 평가에서는 출처가 있는 답이 모두 물어본 종목의 영상을 인용했습니다."],
  ["수익 모델은요?", "현실적인 건 B2B 금융교육입니다. 증권사 신규 고객 온보딩이나 학교·기관 수업에서 반별 리그로 쓰고, 개인은 무료에 방 꾸미기 같은 코스메틱을 생각합니다."],
];

// ───────────────────────── 이 발표만의 그림: 갱신 기록 · 플레이 결과 · 지금 상태 ─────────────────────────
window.extraDraw = (D, F) => {
  const $ = (s) => document.querySelector(s);
  const up = $("#updlog");
  if (up && D.updates?.history) {
    const rows = [...D.updates.history].reverse().slice(0, 4);
    up.innerHTML = rows.map((h, i) => `<tr class="${i === 0 ? "new" : ""}"><td>${(h.builtAt || "").slice(0, 10).replace(/-/g, ".")}</td><td>${h.weeks}주</td><td>${h.added?.length ? "+" + h.added.length + "주 (" + h.added.map((d) => d.slice(5).replace("-", ".")).join(", ") + ")" : (rows.length - 1 === i && D.updates.history.length <= 4 ? "처음 만든 팩" : "새 주 없음 · 검사만")}</td><td>${h.verify ? "✅ " + h.verify : "—"}</td></tr>`).join("");
  }
  const yt = $("#ytbeat");
  if (yt && D.players?.beatYt) {
    const n = D.players.n || 1, b = D.players.beatYt;
    const seg = [3, 2, 1, 0].map((k) => ({ k, v: +(b[k] || 0) })).filter((x) => x.v);
    yt.innerHTML = seg.map((x) => `<i class="b${x.k}" style="flex:${x.v}"><span>${x.v / n > 0.2 ? `${x.k}명 이김 · ${x.v}` : x.v / n > 0.04 ? `${x.k}명` : ""}</span></i>`).join("");
    const t = $("#ytbeat-n"); if (t) t.textContent = `${b[3] || 0}/${n}`;
  }
  const fm = $("#fomo"), fo = D.players?.fomo;
  if (fm && fo) {
    const e = Object.entries(fo).filter(([, v]) => v.n && v.median != null), mx = Math.max(...e.map(([, v]) => Math.abs(v.median)), 0.01);
    fm.innerHTML = e.map(([k, v], i) => `<li class="${i ? "" : "top"}"><span>${k}<small>${v.n}판</small></span><em><i style="--w:${Math.max(2, (Math.abs(v.median) / mx) * 100)}%"></i></em><b class="${v.median >= 0 ? "up" : "down"}">${v.median >= 0 ? "+" : "−"}${Math.abs(v.median * 100).toFixed(1)}%</b></li>`).join("");
  }
  const ph = (D.perf || []).find((p) => p.path === "GET /v1/health");
  $$q("[data-perf-health]").forEach((x) => (x.textContent = ph ? Math.round(ph.p50) : "—"));
};
const $$q = (s) => [...document.querySelectorAll(s)];

// 지금 상태(아키텍처 장): 발표 중에 서버에 직접 묻는다
function liveHealth() {
  const box = document.querySelectorAll("[data-live]");
  if (!box.length || new URLSearchParams(location.search).has("preview")) return;
  const t0 = performance.now();
  fetch(`${CONFIG.api}/v1/health`).then((r) => r.json()).then((h) => {
    const ms = Math.round(performance.now() - t0);
    const st = { web: ["ok", "지금 보고 있는 화면"], api: [h.ok ? "ok" : "bad", `왕복 ${ms}ms`], db: [h.db ? "ok" : "bad", `응답 ${h.dbMs}ms · ${h.rag}`], ai: [h.ai !== "off" ? "ok" : "warn", h.ai], data: [h.stale ? "warn" : "ok", `${(h.data?.lastWeek || "").replace(/-/g, ".")} 주까지 · ${h.data?.weeks}주`] };
    box.forEach((x) => { const s = st[x.dataset.live]; if (!s) return; x.classList.add("s-" + s[0]); const l = x.querySelector(".live"); if (l) l.textContent = s[1]; });
  }).catch(() => box.forEach((x) => x.classList.add("s-wait")));
}
addEventListener("load", liveHealth);
// 무료 서버는 15분 동안 아무도 안 오면 잠든다 → 발표 자료가 열려 있는 동안 4분마다 깨워 둔다(상태 표시도 새로 고침)
if (document.getElementById("stage")) setInterval(liveHealth, 240_000);

// 발표 창 ↔ 발표자 화면 연결(BroadcastChannel, 없으면 localStorage)
function makeBus(name = "timeslip-final") {
  if ("BroadcastChannel" in window) {
    const ch = new BroadcastChannel(name);
    return { post: (m) => ch.postMessage(m), on: (f) => (ch.onmessage = (e) => f(e.data)) };
  }
  const key = "bus:" + name;
  return {
    post: (m) => { try { localStorage.setItem(key, JSON.stringify({ m, t: Date.now() + Math.random() })); } catch {} },
    on: (f) => addEventListener("storage", (e) => { if (e.key === key && e.newValue) f(JSON.parse(e.newValue).m); }),
  };
}
Object.assign(window, { CONFIG, NOTES, QA, makeBus });

// ───────────────────────── 발표 엔진 (index.html 에서만) ─────────────────────────
if (document.getElementById("stage")) (function deck() {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const qs = new URLSearchParams(location.search);
  const PREVIEW = qs.has("preview"); // 발표자 화면 미리보기: 동기화·앱 로드·애니메이션 없음
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stage = $("#stage");
  const slides = $$(".slide", stage);
  let cur = 0, step = 0, stack = false;
  if (PREVIEW) document.documentElement.classList.add("preview");

  const maxStep = (el) => Math.max(+el.dataset.steps || 0, ...$$("[data-in],[data-step]", el).map((x) => +(x.dataset.in || x.dataset.step) || 0));
  slides.forEach((el) => (el._max = maxStep(el)));

  // ── 화면 맞춤: 넓으면 1600×900 무대를 꽉, 휴대폰이면 세로로 쌓기 ──
  const wantStack = () => !PREVIEW && !qs.has("stage") && (qs.has("stack") || innerWidth < 820);
  function fit() {
    const s = wantStack();
    if (s !== stack) {
      stack = s;
      document.documentElement.classList.toggle("stack", stack);
      if (stack) { stage.style.transform = ""; slides.forEach(revealAll); observe(); }
      else render(false);
    }
    if (!stack) {
      const k = Math.min(innerWidth / 1600, innerHeight / 900);
      stage.style.transform = `translate(-50%, -50%) scale(${k})`;
    }
  }

  // ── 채우기: 팀 · 링크 · QR ──
  const T = CONFIG.team;
  const roleBox = $("#roles");
  if (roleBox) {
    const has = Object.values(T.roles || {}).some(Boolean);
    roleBox.hidden = !has;
    if (has) roleBox.innerHTML = T.members.map((m) => `<li><b>${m}</b><span>${T.roles[m] || ""}</span></li>`).join("");
  }
  $$("[data-team]").forEach((x) => (x.innerHTML = T.members.map((m) => m).join('<i class="sep">·</i>')));
  $$("[data-link]").forEach((a) => {
    const u = CONFIG[a.dataset.link];
    a.href = u; a.target = "_blank"; a.rel = "noopener";
    const t = $("[data-url]", a);
    if (t) t.textContent = u.replace(/^https?:\/\//, "");
  });
  function drawQR() {
    const box = $("#qr");
    if (!box) return;
    try {
      const q = qrcode(0, "M");
      q.addData(CONFIG.service + "/#/?start=daily"); q.make();
      box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
    } catch { box.innerHTML = `<span class="qr-fail">${CONFIG.service.replace(/^https?:\/\//, "")}</span>`; }
  }
  if (window.qrcode) drawQR(); else addEventListener("load", drawQR);

  // ── 숫자 ──
  const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const sign = (v) => (v > 0 ? "+" : v < 0 ? "−" : "");
  const FMT = {
    int: (v) => Math.round(v).toLocaleString("ko-KR"),
    pct: (v) => `${sign(v)}${Math.abs(v * 100).toFixed(1)}%`,
    pct2: (v) => `${sign(v)}${Math.abs(v * 100).toFixed(2)}%`,
    pct0: (v) => `${Math.round(v * 100)}%`,
    man: (v) => `${(v / 10000).toFixed(1)}만`,
    f1: (v) => v.toFixed(1),
    sec: (v) => (v / 1000).toFixed(1),
    ms: (v) => Math.round(v).toLocaleString("ko-KR"),
  };
  function bind() {
    DATA.pack.total = Object.values(DATA.pack.assets || {}).reduce((a, b) => a + b, 0);
    $$("[data-b]").forEach((x) => {
      const [path, f = "int"] = x.dataset.b.split("|");
      const v = get(DATA, path);
      if (v == null || typeof v !== "number") return;
      x.textContent = FMT[f](v);
      if (x.hasAttribute("data-count")) {
        x.dataset.count = f === "pct0" ? Math.round(v * 100) : f === "int" ? v : x.dataset.count;
        if (f === "pct0") x.dataset.suf = "%";
      }
    });
    drawCharts();
  }
  function countUp(x) {
    const to = +x.dataset.count, dec = +(x.dataset.dec || 0), suf = x.dataset.suf || "";
    const out = (v) => (x.textContent = (dec ? v.toFixed(dec) : Math.round(v).toLocaleString("ko-KR")) + suf);
    if (REDUCED || PREVIEW || stack) return out(to);
    const t0 = performance.now(), dur = 1300;
    const f = (t) => { const p = Math.min(1, (t - t0) / dur); out(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }

  // ── 그림: 유튜버 고스트 분포 · 화제성 막대 · 급등 뒤 점 100개 ──
  function drawCharts() {
    const g = DATA.ghosts, kos = g.kospi * 100;
    const H = g.stock?.hist || g.hist, mx = Math.max(...H.map((h) => h[1]));
    const W = 420, BH = 150, bw = W / H.length;
    const x0 = H[0][0], span = H.length * 25;
    const kx = ((kos - x0) / span) * W;
    let s = "";
    H.forEach(([b, n], i) => {
      const h = (n / mx) * (BH - 30);
      // 코스피 선이 지나는 칸은 이긴 사람 수만큼만 색칠한다(색칠된 사람 수 = 위의 큰 숫자)
      const beat = g.stock?.hist ? g.stock.beat : g.beat, above = H.reduce((a, [c, m]) => a + (c >= kos ? m : 0), 0);
      const win = b >= kos ? n : b + 25 > kos ? Math.max(0, Math.min(n, beat - above)) : 0, wh = n ? (h * win) / n : 0;
      const bar = (c, y, hh) => `<rect class="${c}" x="${i * bw + 4}" y="${y}" width="${bw - 8}" height="${hh}" rx="6" style="--d:${i * 60}ms"/>`;
      s += (win < n || !n ? bar("", BH - h, h - wh) : "") + (win ? bar("win", BH - wh, wh) : "");
      s += `<text x="${i * bw + bw / 2}" y="${BH - h - 8}" class="n">${n}</text>`;
    });
    s += `<line x1="${kx}" x2="${kx}" y1="0" y2="${BH}" class="kline"/><text x="${kx + 8}" y="16" class="klab">코스피 ${FMT.pct(g.kospi)}</text>`;
    s += `<line x1="0" x2="${W}" y1="${BH}" y2="${BH}" class="axis"/>`;
    const zx = ((0 - x0) / span) * W, lab = (v) => `${sign(v)}${Math.abs(v)}%`;
    s += `<text x="0" y="${BH + 24}" class="ax">${lab(x0)}</text><text x="${zx}" y="${BH + 24}" class="ax" text-anchor="middle">0%</text><text x="${W}" y="${BH + 24}" class="ax" text-anchor="end">${lab(x0 + span)}</text>`;
    const histo = $("#histo");
    if (histo) histo.innerHTML = s;

    const hb = $("#hypebars");
    if (hb) {
      const ks = Object.keys(DATA.hype), m = Math.max(...ks.map((k) => Math.abs(DATA.hype[k].mean)));
      hb.innerHTML = ks.map((k, i) => {
        const v = DATA.hype[k].mean, w = (Math.abs(v) / m) * 50;
        return `<div class="hb ${v >= 0 ? "up" : "dn"}" style="--d:${i * 120}ms"><span class="k">${k}</span><span class="t"><i style="--w:${w}%"></i></span><span class="v">${v >= 0 ? "▲" : "▼"} ${FMT.pct2(v)}</span></div>`;
      }).join("");
    }
    const dg = $("#dotgrid");
    if (dg) {
      const up = Math.round(DATA.momentum.afterJump.win * 100);
      dg.innerHTML = Array.from({ length: 100 }, (_, i) => `<i class="${i < up ? "u" : ""}" style="--d:${(i % 10) * 25 + Math.floor(i / 10) * 25}ms"></i>`).join("");
    }
    if (window.extraDraw) window.extraDraw(DATA, FMT);
  }
  bind();
  if (!PREVIEW) {
    const ctl = new AbortController();
    setTimeout(() => ctl.abort(), 75000); // 무료 서버가 깨어날 때까지 기다렸다가 최신 숫자로 바꾼다
    fetch(`${CONFIG.api}/v1/meta`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!m || !m.ghosts) return;
        for (const k of ["source", "pack", "hype", "all", "momentum", "ghosts", "quality", "ux", "updates", "players", "plays", "ask", "coach", "rag", "perf"]) if (m[k]) DATA[k] = m[k];
        bind();
      })
      .catch(() => {});
  }

  // ── 마무리 장: 오늘의 시드 지금 순위(청중이 QR로 한 판 하면 올라온다) ──
  function liveBoard() {
    const ol = $("#lb");
    if (!ol || PREVIEW) return;
    fetch(CONFIG.api + "/v1/leaderboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        $("#lb-n").textContent = d.total ? `${d.total}명 참여` : "";
        if (!d.rows.length) return;
        const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
        ol.innerHTML = d.rows.slice(0, 5).map((r) => `<li><em>${r.rank}</em><span>${esc(r.nickname)}</span><b class="${r.ret >= 0 ? "up" : "down"}">${r.ret >= 0 ? "+" : ""}${(r.ret * 100).toFixed(1)}%</b></li>`).join("");
      })
      .catch(() => {});
  }
  liveBoard();
  setInterval(() => document.querySelector("#end.active, #end.on") && liveBoard(), 20000);

  // ── 휴대폰 틀 안의 진짜 앱 (장에 들어올 때만 로드) ──
  function loadPhones(el) {
    $$(".phone[data-src]", el).forEach((p, i) => {
      if (p._loaded || PREVIEW) return;
      p._loaded = true;
      const f = document.createElement("iframe");
      f.title = p.dataset.label + " 화면";
      f.loading = "lazy";
      f.setAttribute("tabindex", "-1");
      const tm = setTimeout(() => p.classList.add("slow"), 12000);
      f.addEventListener("load", () => {
        clearTimeout(tm);
        p.classList.add("ready"); p.classList.remove("slow");
        try { // 앱 안에 초점이 있어도 ← → 는 발표가 받는다(같은 주소라 가능)
          f.contentWindow.addEventListener("keydown", (e) => {
            if (!["ArrowRight", "ArrowLeft", "PageDown", "PageUp"].includes(e.key) || ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
            e.preventDefault();
            (e.key === "ArrowRight" || e.key === "PageDown" ? gNext : gPrev)();
          });
        } catch { /* 다른 주소면 무시 */ }
      });
      setTimeout(() => { f.src = p.dataset.src; $(".screen", p).appendChild(f); }, stack ? 0 : i * 350);
    });
  }
  $$(".phone[data-src]").forEach((p) => {
    const a = $(".open", p);
    if (a) { a.href = p.dataset.src; a.target = "_blank"; a.rel = "noopener"; }
  });
  let io = null;
  function observe() {
    if (io || !("IntersectionObserver" in window)) return;
    io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && loadPhones(e.target)), { rootMargin: "300px" });
    slides.forEach((s) => io.observe(s));
  }

  // ── 그리기 ──
  function revealAll(el) {
    $$("[data-in]", el).forEach((x) => x.classList.add("in"));
    $$("[data-count]", el).forEach(countUp);
    el.classList.add("active", "done");
  }
  const pad = (n) => String(n).padStart(2, "0");
  function render(enter) {
    if (stack) return;
    slides.forEach((el, k) => { el.classList.toggle("active", k === cur); el.classList.toggle("before", k < cur); el.classList.remove("done"); });
    const el = slides[cur];
    el.dataset.s = step;
    $$("[data-in]", el).forEach((x) => x.classList.toggle("in", step >= +x.dataset.in));
    $$("[data-step]", el).forEach((x) => x.classList.toggle("now", +x.dataset.step === step));
    el.classList.toggle("focus", $$("[data-step]", el).some((x) => +x.dataset.step === step));
    if (enter) $$("[data-count]", el).forEach((x) => (x._done = false));
    $$("[data-count]", el).forEach((x) => {
      const host = x.closest("[data-in]");
      if ((!host || host.classList.contains("in")) && !x._done) { x._done = true; countUp(x); }
    });
    if (el.querySelector(".phone[data-src]")) loadPhones(el);
    $("#tag").textContent = el.dataset.tag || "";
    stage.classList.toggle("bare", !el.dataset.tag);
    $("#pos").innerHTML = `<b>${pad(cur + 1)}</b> / ${pad(slides.length)}`;
    $("#bar").style.width = `${((cur + (el._max ? step / (el._max + 1) : 0) + 1) / slides.length) * 100}%`;
    $("#dots").innerHTML = el._max ? Array.from({ length: el._max + 1 }, (_, n) => `<i class="${n <= step ? "on" : ""}"></i>`).join("") : "";
    if (!PREVIEW) history.replaceState(null, "", `${location.search}#${cur + 1}${step ? "." + step : ""}`);
    bus?.post({ cur, step, max: el._max, total: slides.length });
  }
  let lock = 0;
  function go(n, s = 0) {
    const prev = cur;
    cur = Math.max(0, Math.min(slides.length - 1, n));
    step = Math.max(0, Math.min(s, slides[cur]._max));
    if (prev !== cur) lock = performance.now();
    render(prev !== cur);
  }
  const next = () => (step < slides[cur]._max ? go(cur, step + 1) : cur < slides.length - 1 && go(cur + 1, 0));
  const prev = () => (step > 0 ? go(cur, step - 1) : cur > 0 && go(cur - 1, slides[cur - 1]._max));
  const guard = (f) => () => { if (performance.now() - lock > 250) f(); };
  const gNext = guard(next), gPrev = guard(prev);
  window.deckGo = go;

  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || stack) return;
    if (["INPUT", "TEXTAREA"].includes(e.target?.tagName)) return;
    const k = e.key;
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(k)) { e.preventDefault(); gNext(); }
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(k)) { e.preventDefault(); gPrev(); }
    else if (k === "Home") go(0);
    else if (k === "End") go(slides.length - 1);
    else if (/^[1-9]$/.test(k)) go(+k - 1);
    else if (k === "f" || k === "F") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    else if (k === "a" || k === "A") go(cur, slides[cur]._max);
    else if (k === "p" || k === "P") open("presenter.html", "timeslip-final-presenter", "width=1440,height=880");
  });
  $("#prev").onclick = gPrev;
  $("#next").onclick = gNext;
  let tx = null, ty = null;
  addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchend", (e) => {
    if (tx == null || stack) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? gNext : gPrev)();
    tx = null;
  });
  // 마우스를 움직일 때만 화살표 버튼
  let idle;
  addEventListener("mousemove", () => { document.body.classList.add("mouse"); clearTimeout(idle); idle = setTimeout(() => document.body.classList.remove("mouse"), 2200); });

  const bus = PREVIEW ? null : makeBus();
  bus?.on((d) => {
    if (d.cmd === "next") next();
    else if (d.cmd === "prev") prev();
    else if (d.cmd === "go") go(d.cur, d.step || 0);
    else if (d.cmd === "hello") render(false);
  });

  // 목차: 누르면 그 장으로
  $$("[data-go]").forEach((x) => x.addEventListener("click", () => !stack && go(+x.dataset.go - 1)));
  // 시작 위치: 주소의 #장.단계
  const m = location.hash.match(/^#(\d+)(?:\.(\d+))?/);
  if (m) { cur = Math.min(slides.length - 1, +m[1] - 1); step = Math.min(+(m[2] || 0), slides[cur]._max); }
  addEventListener("resize", fit);
  fit();
  render(true);
  if (stack && m) slides[cur].scrollIntoView();
})();
