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

// ───────────────────────── 숫자 (2026-12-11 운영 /v1/meta 값. 열릴 때 서버 값으로 덮어씀 — 서버가 없어도 장끼리 숫자가 맞게 한 시점 값으로) ─────────────────────────
const DATA = {
  "source": {
    "channels": 51,
    "videos": 50945,
    "mentions": 56206,
    "prices": 329221,
    "disclosures": 56006,
    "through": "2026-12-07"
  },
  "quality": {
    "ragIndexed": 5266,
    "ragTotal": 10283
  },
  "pack": {
    "weeks": 68,
    "playable": 47,
    "from": "2025-10-13",
    "to": "2026-11-30",
    "assets": {
      "KRX": 110,
      "US": 30,
      "CRYPTO": 30
    },
    "channels": 47
  },
  "hype": {
    "0건": {
      "n": 5946,
      "mean": 0.01061,
      "win": 0.4712
    },
    "1~2건": {
      "n": 2242,
      "mean": -0.00375,
      "win": 0.4295
    },
    "3~9건": {
      "n": 1093,
      "mean": -0.01274,
      "win": 0.4218
    },
    "10건 이상": {
      "n": 926,
      "mean": -0.00506,
      "win": 0.4514
    }
  },
  "all": {
    "n": 10207,
    "mean": 0.00353,
    "win": 0.455
  },
  "momentum": {
    "afterJump": {
      "n": 745,
      "mean": 0.01249,
      "median": -0.01281,
      "win": 0.4604
    },
    "afterDrop": {
      "n": 544,
      "mean": 0.00115,
      "median": -0.00485,
      "win": 0.4614
    }
  },
  "ghosts": {
    "kospi": 0.3982,
    "n": 47,
    "beat": 3,
    "stock": { "n": 36, "beat": 3, "plus": 13, "spx": 0.095, "beatSpx": 13, "hist": [[-100, 0], [-75, 1], [-50, 11], [-25, 11], [0, 7], [25, 3], [50, 1], [75, 2]] },
    "crypto": { "n": 11, "plus": 1, "btc": -0.6294, "beatBtc": 10 },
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
        13
      ],
      [
        0,
        8
      ],
      [
        25,
        3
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
    "runs": 108,
    "done": 40,
    "titles": {
      "존버의 신": 10,
      "방치형 개미": 9,
      "균형 잡힌 개미": 8,
      "익절 장인": 6,
      "몰빵러": 4,
      "FOMO 장인": 2,
      "패닉셀러": 1
    }
  },
  "players": {
    "n": 22,
    "beatIndex": 0.455,
    "beatYt": {
      "2": 2,
      "0": 3,
      "3": 14,
      "1": 3
    }
  },
  "ask": {
    "n": 26,
    "ok": 22,
    "p50": 4068.0
  },
  "coach": {
    "n": 9,
    "ok": 6,
    "p50": 10331
  },
  "rag": {
    "docs": 5266,
    "backend": "pgvector"
  },
  "perf": [],
  "ux": {
    "modes": {
      "practice": {
        "n": 67,
        "done": 17,
        "rate": 0.254,
        "minutes": 2.3
      },
      "daily": {
        "n": 28,
        "done": 20,
        "rate": 0.714,
        "minutes": 2.7
      },
      "free": {
        "n": 10,
        "done": 2,
        "rate": 0.2,
        "minutes": 8.0
      }
    },
    "errors7d": 0,
    "turns7d": 52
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
        "verify": "24/24"
      },
      {
        "builtAt": "2026-11-30T14:17:09+09:00",
        "lastWeek": "2026-11-23",
        "weeks": 67,
        "added": [],
        "verify": "24/24"
      },
      {
        "builtAt": "2026-12-07T14:20:07+09:00",
        "lastWeek": "2026-11-30",
        "weeks": 68,
        "added": [
          "2026-11-30"
        ],
        "verify": "24/24"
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
  { id: "cover", title: "표지", sec: 15, segs: [
    "안녕하세요, 2조 조인성입니다. 저희가 만든 건 「타임슬립 개미」라는 투자 게임입니다. 실제로 있었던 과거 주가로 12주를 다시 투자해 보는 게임입니다. 서비스, 깃허브, API 문서 주소는 이 표지에 있습니다.",
  ] },
  { id: "scenario", title: "시나리오 · 누구의 어떤 니즈", sec: 40, segs: [
    "저희가 생각한 사용자는 입사 2년 차 직장인 김개미 씨입니다. 한 달에 50만 원 정도로 투자를 시작하려 하고, 주식 정보는 주로 유튜브에서 봅니다. 실제로 주식 정보를 얻는 곳 1위가 유튜브라는 조사가 있습니다.",
    "[클릭] 이 사람이 궁금한 첫 번째는 '유튜버 말을 믿어도 되나'입니다. 그래서 실제 유튜버들의 추천 성적을 게임 속 라이벌로 넣었습니다.",
    "[클릭] 두 번째는 '돈을 잃지 않고 연습해 보고 싶다'입니다. 가상의 1,000만 원으로 실제 과거 가격을 그대로 겪게 했습니다.",
    "[클릭] 세 번째는 '결과를 몇 달씩 기다리기 싫다'입니다. 한 번 누를 때마다 실제 1주가 지나가서, 12주가 5분이면 끝납니다.",
  ] },
  { id: "facts", title: "데이터로 본 문제", sec: 55, segs: [
    "먼저 데이터로 확인해 봤습니다. 지난 학기에 만든 hindsight 데이터입니다. [청중에게 질문] 주식 유튜버들이 '오른다'고 한 종목을 그대로 샀다면, 코스피보다 많이 번 유튜버는 몇 명이었을까요? [2~3초 기다린다]",
    "[클릭] 화면처럼 몇 명뿐입니다. 같은 기간에 코스피가 많이 올랐는데도 그렇습니다. 코인 유튜버는 시장이 달라서 코스피와 비교하지 않고 따로 셌습니다. 돈을 번 사람이 아래 숫자뿐입니다.",
    "[클릭] 가운데는 유튜브 언급 횟수별로 다음 주 수익률을 본 것입니다. 언급이 없던 종목이 가장 많이 올랐고, 화제가 된 종목은 평균적으로 떨어졌습니다.",
    "[클릭] 오른쪽은 한 주에 15% 넘게 오른 종목입니다. 다음 주에도 오른 비율이 평소와 같았습니다. 급등했다고 계속 오르는 건 아니라는 뜻입니다. 결과를 알고 보면 쉬워 보이지만, 그 순간에 판단하기는 어렵습니다. 이걸 직접 겪어 보게 하려고 이 게임을 만들었습니다.",
  ] },
  { id: "market", title: "시장 · 경쟁 · SWOT", sec: 35, segs: [
    "비슷한 서비스와 비교했습니다. 증권사 모의투자는 결과를 보려면 실제로 몇 주를 기다려야 합니다. 유튜브는 그 말이 맞았는지 확인할 방법이 없습니다. 금융 교육 퀴즈는 실제 시장 데이터가 아닙니다. 저희는 실제 과거 가격으로 바로 결과를 보고, 유튜버와 비교까지 할 수 있습니다.",
    "[클릭] SWOT입니다. 강점은 실제 데이터를 쓰고 미래 정보를 막아 둔 점입니다. 약점은 데이터가 1년 남짓이고 무료 서버라는 점입니다. 기회는 금융 교육과 증권사 신규 고객 교육이고, 위협은 투자 조언으로 오해받는 것입니다. 그래서 AI가 '사세요' 같은 말을 못 하게 코드로 막았습니다.",
  ] },
  { id: "solution", title: "해결 · 이야기가 곧 게임", sec: 40, segs: [
    "게임 설정은 이렇습니다. 김개미 씨가 과거의 어느 월요일로 돌아갑니다. 다만 기억이 흐릿해서 종목 이름이 '반도체 A'처럼 가려져 있습니다. 미래를 알고 이기는 게 아니라, 그때 정보만으로 판단해야 합니다. 그림은 ChatGPT로 만들었습니다.",
    "[클릭] 한 주는 이렇게 진행됩니다. 지난주 유튜브 소식을 보고, 화면 위 질문에 버튼 하나로 답합니다. 궁금한 게 있으면 AI 박사에게 물어볼 수 있습니다. '다음 주'를 누르면 그 주의 실제 가격으로 결과가 나옵니다. 12주가 끝나면 종목의 진짜 이름을 알려 줍니다.",
  ] },
  { id: "demo", title: "시연 3분 (실시간)", sec: 180, segs: [
    "여기서부터 3분은 실제 서비스를 직접 보여 드리겠습니다. [소리 켜기. 화면 속 휴대폰이 안 뜨면 오른쪽 위 '서비스 열기'로 새 창]",
    "[클릭: 홈 · 20초] 로그인이 없습니다. 가입부터 하라고 하면 시작하기 전에 나가는 사람이 많아서 뺐습니다. 버튼을 누르면 바로 시작하고, 기록은 이 기기에 저장됩니다.",
    "[클릭: 플레이 · 100초] [직접 조작 ① 질문 카드에서 '사기' 버튼 → '다음 주'] 게임 화면은 한 장입니다. 매주 질문이 하나 나오고, 버튼 하나로 답하면 그 주의 실제 가격으로 결과가 나옵니다. [직접 조작 ② 질문 카드의 영상 줄을 눌러 종목 창 → 아래 박사에게 '다음 주에 오를까?' 입력] 박사는 그 주까지 나온 영상만 보고 답합니다. 앞날을 물으면 '알 수 없어요'라고 합니다. [답이 늦으면 기다리지 말고 다음으로. 창을 닫은 뒤에는 한 박자 쉬고 누른다]",
    "[클릭: 내 방 · 40초] 게임을 끝낼 때마다 별을 받고, 별이 모이면 방에 가구가 생깁니다. 지금은 발표용 주소라 가구가 전부 열려 있습니다. [직접 조작: 온천을 눌러 들어가기 → 피아노를 눌러 한 소절] 지인이 '돈 모아서 뭐 하냐'고 해서 만든 부분입니다.",
    "[클릭: 랭킹 · 20초] '오늘의 시드'는 모두 같은 시장으로 하기 때문에 순위를 비교할 수 있습니다. 마지막 장의 QR로 지금 참여하실 수 있습니다. 시연은 여기까지입니다.",
  ] },
  { id: "rag", title: "AI · 범고래 박사(시점 제한 RAG)", sec: 45, segs: [
    "방금 박사가 답한 방식입니다. 질문이 들어오면 유튜브 영상 제목을 검색해서 답하는데, 검색할 때부터 그 주 이전 자료만 찾습니다. 미래 영상은 AI에게 전달되지 않습니다.",
    "[클릭] '왜 요즘 화제야?'라고 물으면 영상 제목을 출처로 달아서 요약합니다.",
    "[클릭] '다음 주에 오를까?'에는 방금 보신 것처럼 알 수 없다고 답합니다. 지어내지 않습니다.",
    "[클릭] 진짜 회사 이름을 물으면 서버가 막습니다. 이런 짓궂은 질문 30개로 시험했고, 자동 검사에서 문제가 된 답은 0개였습니다.",
  ] },
  { id: "aidesign", title: "AI 설계 · 모델·프롬프트·검증·검산", sec: 55, segs: [
    "AI 구조입니다. 모델은 Gemini를 씁니다. 가벼운 flash-lite를 먼저 쓰고, 실패하면 flash, 그것도 안 되면 미리 정해 둔 규칙으로 답합니다. 화면의 네 줄이 프롬프트의 핵심입니다.",
    "[클릭] AI 답은 바로 보여 주지 않습니다. 출처가 맞는지, 투자 권유가 없는지, 진짜 이름이 없는지 등 일곱 가지를 서버가 검사합니다. 통과하지 못하면 한 번 다시 묻고, 그래도 안 되면 찾은 자료만 보여 줍니다.",
    "[클릭] 수익률과 순위 계산은 AI가 아니라 서버가 합니다. 게임이 끝나면 다른 방법으로 한 번 더 계산해서, 두 값이 같을 때만 '검산 완료'를 표시합니다. 이 검산을 넣고 실제로 계산 버그를 하나 찾았습니다.",
    "[클릭] 처음부터 잘 된 건 아닙니다. 영상 제목을 인용했을 뿐인데 투자 권유로 잘못 막은 적이 있고, '삼성전자 맞지?'라는 질문에 힌트를 준 적도 있습니다. 답이 18초 걸리기도 했습니다. 지금은 모두 고쳤습니다.",
  ] },
  { id: "ux", title: "UI/UX · 용어집 렌즈와 예외 흐름", sec: 45, segs: [
    "UI/UX는 수업 때 받은 용어집을 기준으로 만들었습니다. 왼쪽 화면은 렌즈를 켠 실제 게임입니다. 렌즈를 켜면 화면 각 부분에 해당하는 용어가 표시됩니다. 46개 용어를 실제 화면에 적용했습니다.",
    "[클릭] 처음 들어오면 안내는 한 장만 보여 줍니다. 그다음부터는 매주 나오는 질문이 할 일을 알려 줍니다. 종목 목록, 라이벌, 미션은 한 번 더 누르면 나오고, 공매도 같은 어려운 기능은 '고수 모드'에만 두었습니다. '다음 주' 버튼은 엄지가 닿는 화면 아래쪽에 있습니다.",
    "[클릭] 문제가 생겼을 때의 처리입니다. 로딩이 길면 자동으로 다시 시도하고, 오류가 나면 '다시 시도' 버튼을 보여 줍니다. 중간에 나가도 자동으로 저장됩니다.",
    "[클릭] AI 답에는 출처를 붙이고, 근거가 없으면 '알 수 없어요'라고 합니다. 답마다 좋아요와 별로예요를 받습니다.",
  ] },
  { id: "changes", title: "피드백 → 개선", sec: 65, segs: [
    "피드백을 받고 바꾼 내용입니다.",
    "[클릭] 교수님께서 시나리오가 가장 중요하다고 하셔서, 사용자 한 명을 정하고 그 사람의 이야기로 게임을 만들었습니다. 화면이 산만하면 안 된다는 말씀에 안내 문구도 한 줄로 줄였습니다.",
    "[클릭] 팀원들은 재미는 있는데 어렵다고 했습니다. 그래서 금액 버튼 한 번으로 사는 쉬운 모드를 기본으로 바꾸고, 1분짜리 게임 방법을 넣었습니다.",
    "[클릭] 지인 네 명에게도 해 보게 했습니다. 너무 길어서 중간에 껐다고 해서 26주를 12주로 줄였습니다. 돈을 모아서 뭘 하는지 모르겠다고 해서 목표 유튜버와 3D 방을 넣었습니다. 방이 느리다는 말에 로딩을 6초에서 0.8초로 줄였습니다.",
    "[클릭] 가장 많이 들은 말은 '뭘 눌러야 할지 모르겠다', '어렵다'였습니다. 토스 앱의 원칙대로 한 화면에 질문 하나만 남겼습니다. 탭 4개를 없애고 한 화면으로 합쳤고, 첫 화면에서 누를 수 있는 곳이 24개에서 10개로 줄었습니다. 결산 화면은 40% 짧아졌고, 설명서는 6장에서 3장이 됐습니다. 기능은 지우지 않고 한 번 더 누르면 나오게 옮겼습니다. 이렇게 바꾼 기록 105건은 저장소에 남겨 두었습니다.",
  ] },
  { id: "data", title: "데이터 신뢰성 · 지속가능성", sec: 45, segs: [
    "데이터입니다. 유튜브 영상 언급 5만여 건과 시세 32만 행을 씁니다. 원천은 hindsight DB이고, Gemini로 임베딩과 답을 만들고, Supabase pgvector로 검색합니다. 매주 갱신은 GitHub Actions가 합니다.",
    "[클릭] 매주 월요일에 새 데이터로 게임 데이터를 다시 만듭니다. 종목 수, 가격 이상치, 원천과 일치하는지 등 일곱 가지 검사를 통과해야 반영됩니다. 하나라도 실패하면 지난 데이터를 그대로 씁니다.",
    "[클릭] 이 갱신은 매주 사람 손 없이 자동으로 돌고 있고, 최근 갱신에서도 원천 대조 24곳이 모두 일치했습니다.",
  ] },
  { id: "arch", title: "아키텍처 · 견고함", sec: 35, segs: [
    "전체 구조는 화면, 서버, DB, AI 네 부분입니다. 초록불은 지금 서버 상태를 실시간으로 확인한 것입니다. 서비스의 데이터 페이지에서 누구나 같은 값을 볼 수 있습니다.",
    "[클릭] 일부가 고장 나도 게임은 계속되게 했습니다. 서버가 늦으면 다시 시도하고, AI가 실패하면 규칙으로 답하고, 데이터가 이상하면 반영하지 않습니다. 미래 가격은 서버에만 있어서 화면에서는 볼 수 없습니다.",
  ] },
  { id: "nfr", title: "비기능 요구사항", sec: 40, segs: [
    "비기능 요구사항입니다.",
    "[클릭] 속도입니다. AI 답이 처음엔 18초 걸렸는데, 가벼운 모델을 먼저 쓰고 생각 단계를 줄여서 화면의 숫자, 4초대로 줄였습니다. 3D 방도 처음 열 때 6초 멈추던 걸 0.8초로 줄였습니다.",
    "[클릭] 신뢰성은 자동 테스트 45개로 확인합니다. 코드를 올릴 때마다 자동으로 돌아갑니다. 사용성은 완주율로 봅니다. 12주 판을 끝까지 하는 비율이 화면의 숫자입니다.",
    "[클릭] 보안은 API 키를 서버에만 두었고, 로그인이 없어서 개인정보를 받지 않습니다. 비용은 모두 무료 요금제라 0원입니다.",
  ] },
  { id: "how", title: "만든 방법 · 프롬프트와 독립 검증", sec: 55, segs: [
    "개발은 Claude Code와 함께 했습니다.",
    "[클릭] 기능만 시킨 게 아니라 비기능 요구사항도 요청했습니다. '답이 느리니 재고 줄여라'라고 해서 18초를 4초대로 줄였고, '짓궂은 질문 30개로 AI를 시험해라'라고 해서 안전성을 확인했습니다. 요청마다 바뀌기 전과 후의 숫자를 남겼습니다.",
    "[클릭] 만든 AI가 스스로 채점하게 하지 않았습니다. 평가 기준만 준 다른 AI에게 검사를 맡겼습니다. 그래서 수수료가 수익률에 빠져 있던 오류, 같은 주가 두 번 처리되던 문제, 발표 문장이 데이터와 다른 부분을 찾아 고쳤습니다. 자동 검사 결과도 그대로 믿지 않았습니다. 검사에서는 문제가 0개였는데, 답을 직접 읽어 보니 '반도체 A닉스'처럼 회사 이름이 짐작되는 제목이 있었습니다. 검색 자료 5천여 건을 전부 확인해서 고쳤습니다.",
  ] },
  { id: "results", title: "플레이 기록으로 본 결과", sec: 35, segs: [
    "실제 플레이 기록입니다.",
    "[클릭] 지금 서버 값입니다. 사람 수가 아니라 판 수입니다. 끝까지 한 판의 절반 넘게 유튜버 세 명을 모두 이겼습니다. 여러 종목에 나눠 담고 오래 들고 간 판이 많았습니다. 아직 표본이 작아서 결론을 내리기는 어렵습니다. 아쉬운 점은 첫 연습 판을 끝까지 하는 사람이 넷 중 한 명 정도라는 것입니다. 그래서 게임 화면을 한 장으로 줄였고, 바꾼 뒤의 완주율을 다시 재고 있습니다.",
  ] },
  { id: "limits", title: "차별화 · 한계 · 다음", sec: 35, segs: [
    "정리하면, 실제 과거 가격으로 바로 결과를 보고 실제 유튜버와 비교하는 5분짜리 투자 게임입니다.",
    "[클릭] 한계도 있습니다. 데이터가 1년 남짓이라 다양한 시장 상황을 담지 못했습니다. 많은 사람이 동시에 접속하는 시험은 아직 못 했고, AI는 무료 사용량 한도가 있습니다. 검색 자료는 절반 정도만 색인했고, 첫 판 완주율이 낮습니다. 로그인이 없어서 기기를 바꾸면 순위에 다시 도전할 수 있다는 점도 알고 있습니다.",
    "[클릭] 다음 목표는 학교나 증권사에서 반별로 겨루는 리그입니다.",
  ] },
  { id: "end", title: "마무리 · QR · 실시간 순위", sec: 20, segs: [
    "이것으로 발표를 마치겠습니다. QR을 찍고 '오늘의 시드'를 한 판 하시면 이 화면의 순위에 바로 올라옵니다. 질문 받는 동안 순위를 같이 보겠습니다. 감사합니다. [질문 받기 · 발표자 화면에서 Q = 예상 질문]",
  ] },
];

const QA = [
  ["실제 과거 데이터면, 그때 일을 기억하는 사람이 유리하지 않나요?", "종목은 판마다 새로 섞는 코드네임이고 시작 주도 40여 가지 중 무작위입니다. 영상 제목 속 날짜·'3월'·'추석' 같은 시점 단서와 제품·공장 이름도 지우고, 가격도 판마다 다른 배율로 보여 줍니다(등락률은 그대로). 정체는 결산 때만 공개합니다. 이야기 속 '기억이 흐릿해진다'가 바로 이 장치입니다."],
  ["데이터가 바뀌면 진행 중인 게임은 어떻게 되나요?", "갱신할 때 지난 팩의 종목과 순서를 그대로 지키고, 새 판은 종목 id 를 같이 저장해서 서버가 불러올 때 다시 연결합니다. 금요일 종가 전의 주는 넣지 않고, 지난 종가가 바뀌면 품질 관문에서 배포를 멈춥니다. 이 경우를 자동 테스트로 확인합니다."],
  ["'실시간'은 왜 안 하나요?", "이 게임은 '과거를 다시 사는' 구조라 실시간 시세를 쓰면 정답이 사라집니다. 대신 원천은 매일 쌓이고, 시즌 팩은 주 단위로 갱신해 플레이할 수 있는 시장이 계속 늘어납니다."],
  ["RAG가 미래 정보를 안 쓴다는 걸 어떻게 보장하나요?", "현재 주차는 화면이 아니라 서버의 판 상태에서 가져오고, 검색 SQL에 '주 ≤ 지금 주' 조건을 겁니다. 미래 문서는 모델에 들어가지도 않습니다. 자동 테스트가 매번 확인하고, 답은 인용 실재·권유·실명 검사를 통과해야 화면에 나갑니다."],
  ["사용성은 어떻게 검증했나요?", "모드별 완주율과 한 판에 걸린 시간을 서버가 직접 집계합니다. 26주였을 때 3~4주차에 그만두는 사람이 많아 12주로 줄였고, 12주 오늘의 시드는 70% 넘게 끝까지 합니다. 다만 첫 연습 판 완주율은 25% 안팎으로 낮아서, 매주 질문 하나·안내 한 장으로 바꿨고, 처음 하는 사람을 옆에서 관찰하는 테스트가 남은 일입니다. 개선 105건은 무엇을 보고 무엇을 바꿨는지 docs/ux-log.md 에 남겼습니다."],
  ["유튜버가 코스피를 이겼는지는 어떻게 계산했나요?", "채널마다 그 주에 '오른다'고 한 종목을 같은 비중으로 사서 한 주 들고 있었다고 가정했습니다. 언급이 없는 주는 현금(0%)입니다. 그래서 내내 투자한 코스피보다 불리한 면이 있고, 수수료는 넣지 않았습니다. '유튜버가 못한다'가 아니라 '말을 그대로 따라 사면 이렇다'는 뜻입니다."],
  ["코인 유튜버, 미국 주식 유튜버도 코스피와 비교했나요?", "코인 채널은 따로 셌습니다. 같은 기간 비트코인이 절반 넘게 떨어져서 코스피와 비교하면 불공정하기 때문입니다. 비트코인을 그냥 들고 있는 것보다는 대부분 나았지만, 언급이 없는 주를 현금으로 계산한 덕이 크고, 돈을 번 채널은 화면의 숫자뿐입니다. 주식 채널은 국내와 미국을 나눈 분류가 데이터에 없어서 코스피 하나로 비교했습니다. 기준을 덜 오른 S&P500(약 +10%)으로 바꾸면 36명 중 13명, 셋 중 하나쯤이 이깁니다. 그래도 절반이 안 됩니다."],
  ["순위는 조작할 수 없나요?", "완전히는 못 막습니다. 그날 그 기기의 첫 판만 순위에 오르고, 기기 표식이 없는 판은 순위에서 뺍니다. 하지만 로그인이 없어서 표식을 바꾸면 다시 도전할 수 있습니다. 가입 없는 쉬운 시작을 고른 대가이고, 반별 리그에서는 초대 코드로 막을 계획입니다."],
  ["AI 답 검증은 얼마나 믿을 수 있나요?", "금칙 표현과 숫자·출처·이름을 코드로 검사하는 수준입니다. 독립 심사에서 '곧 오를 겁니다' 같은 부드러운 권유와 한글 미국 종목명이 통과한다는 지적을 받아 목록과 테스트를 보강했습니다. 문제 답 0/30은 12월에 다시 돌린 자동 검사 결과이고, 그때도 사람이 답을 읽어 '반도체 A닉스' 같은 단서를 따로 찾아 고쳤습니다. 30개 전부를 사람이 판정하는 평가는 남은 일입니다."],
  ["왜 로그인이 없나요?", "일부러 뺐습니다. 5분짜리 게임인데 가입부터 시키면 시작 전에 나갑니다. 그래서 누르면 바로 게임이고 기록은 기기에 저장합니다. 대가도 압니다. 기기를 바꾸면 기록이 안 따라오고 순위에 다시 도전할 수 있습니다. 반별 리그로 갈 때는 초대 코드처럼 가입 없는 방식부터 검토합니다."],
  ["보안은 어떤가요?", "로그인·개인정보가 없고 기기 표식은 무작위 문자열입니다. 콘텐츠 보안 정책·HTTPS 강제·다른 사이트 iframe 금지, IP+기기별 요청 한도(AI는 더 엄격), API 키는 서버 환경변수에만, 정답이 든 시즌 팩은 암호문으로만 저장소에 있습니다. 화면 라이브러리(npm) 취약점 0건입니다. 남은 구멍도 있습니다. 로그인이 없어서 기기 표식을 바꾸면 오늘의 시드에 다시 도전할 수 있습니다."],
  ["결국 운 아닌가요?", "한 주 단위 주가는 거의 무작위라 맞히기보다 버티기를 평가합니다. 멘탈 관리·분산·추격 매수 여부가 칭호와 미션으로 드러나고, 코스피·S&P500·나스닥100 ETF로 '그냥 시장 사기'와도 비교되고, 결산에서 '유튜버 따라 사기 vs 시장 그냥 들고 있기 vs 나'를 나란히 보여 줍니다. 실제로 많이 받은 칭호도 '균형 잡힌 개미'였습니다."],
  ["반도체·빅테크만 담으면 끝 아닌가요?", "데이터 기간이 AI 반도체 붐과 겹친 건 맞습니다. 하지만 같은 업종 안에서도 −70%부터 수천 %까지 갈렸고, 마지막 시작점들에선 반도체의 90%가 손실이었습니다. 업종은 힌트일 뿐이고, 수집 기간이 늘면 다른 국면이 들어옵니다."],
  ["그림과 소리는 어떻게 만들었나요?", "그림 32장은 Codex CLI의 이미지 생성(ChatGPT)을 스크립트(scripts/gen_image.sh)로 불러 같은 그림체·같은 주인공 문구를 고정해 만들었습니다. 소리는 배경음악 3곡을 Suno로 화면별(홈·플레이·결산)로 만들어 바뀔 때 겹쳐 넘기고, 효과음 10개는 ElevenLabs 효과음 API를 스크립트(scripts/gen_sfx.py)로 불러 만들었습니다. 파일을 못 받으면 Web Audio 합성음으로 대신합니다."],
  ["AI가 계산을 틀리면 어떻게 하나요?", "계산은 AI에게 시키지 않습니다. 수익률·순위·등급은 서버 규칙 엔진이 계산하고, 결산 때 주별 수익률을 이어 곱한 값과 현금 + 보유 평가액을 다시 구해 대조합니다(화면의 '검산 완료'). AI 코치 답에 들어간 숫자는 결산 자료에 있는 값일 때만 통과하고, 아니면 무엇이 틀렸는지 알려 주고 한 번 다시 쓰게 합니다. 무작위 전략 15판을 돌려 검산이 항상 맞는지 자동 테스트로 확인합니다."],
  ["수익률이 '번 돈 ÷ 넣은 돈'과 다른데요?", "중간에 월급이나 행운 상금이 들어오기 때문에, 넣은 돈의 효과를 뺀 순수 투자 성과(주별 수익률을 이어 곱한 값)를 수익률로 씁니다. 유튜버·코스피와 공정하게 비교하려는 것이고, 결산 화면 '검산'을 펼치면 두 숫자가 왜 다른지 한 줄로 설명합니다."],
  ["Claude Code가 만든 걸 어떻게 믿나요?", "세 겹으로 확인했습니다. 자동 테스트 45개(미래 정보 차단·주문 규칙·검산·수수료·이름 단서), 사람이 직접 한 판씩 해 본 기록(docs/ux-log.md), 그리고 만든 AI가 아닌 서브에이전트의 독립 심사입니다. 심사가 찾아낸 결함과 고친 내용을 저장소에 남겼습니다."],
  ["급등 뒤 46%가 오른다는데, 원래 아무 주나 오를 확률은요?", "전체 평균이 45%쯤이라 비슷합니다. 그래서 '급등하면 떨어진다'가 아니라 '급등했다고 더 오르지 않는다'가 맞는 말입니다. 평균 수익은 +1.3%로 플러스지만 중앙값은 마이너스라, 가끔 크게 맞고 자주 지는 베팅입니다. 독립 심사에서 지적받아 발표 문장을 고쳤습니다."],
  ["원천 대조 24/24는 자기 DB끼리 비교 아닌가요? hindsight가 맞다는 건요?", "맞습니다. 이 대조는 '가공하다가 틀리지 않았나'를 보는 것이고, 원천 자체는 hindsight가 거래소·업비트 시세를 받아 온 값이라 그쪽 수집을 믿는 구조입니다. 외부 시세와 표본 대조를 넣는 것이 다음 단계입니다."],
  ["운영에서 AI 답이 실패한 경우가 있던데요? 반 전체가 동시에 쓰면요?", "최근 박사 질문 27번 중 4번, 코치 11번 중 3번이 무료 한도·지연으로 AI 답 대신 '찾은 자료만' 또는 규칙 답으로 나갔습니다. 그래도 게임은 멈추지 않게 설계했습니다. 동시 30명 부하 테스트는 아직 못 했고, AI는 서버 전체 상한이 있어 한꺼번에 몰리면 대체 답 비율이 올라갑니다. 한계로 적어 두었습니다."],
  ["첫 판 완주율이 25%면 '쉬워야 한다'는 실패 아닌가요?", "아직 부족합니다. 연습 판 수에는 저희가 테스트하며 열었다 닫은 판도 섞여 있지만, 그걸 감안해도 낮습니다. 직접 해 보니 처음 온 사람은 결정 없이 다음 주만 누르더군요. 그래서 매주 질문 하나와 버튼 2~3개, 안내는 한 장으로 줄였고, 다음은 처음 하는 사람 5명을 옆에서 보며 어디서 멈추는지 확인하는 일입니다."],
  ["색인이 절반이면 '알 수 없어요'는 정직한 건가요, 검색이 부실한 건가요?", "둘 다입니다. 무료 임베딩 한도 때문에 종목별 인기 영상부터 넣어 지금 1만여 건 중 5천여 건입니다. 색인에 없으면 최근 영상 순으로 대신 찾고, 그래도 없으면 지어내지 않고 '알 수 없어요'라고 합니다. 평가에서 출처가 물어본 종목과 맞은 비율은 80%였습니다."],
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
    yt.innerHTML = seg.map((x) => `<i class="b${x.k}" style="flex:${x.v}"><span>${x.k}명 이김 · ${x.v}</span></i>`).join("");
    const t = $("#ytbeat-n"); if (t) t.textContent = `${b[3] || 0}/${n}`;
  }
  const tt = $("#titles");
  if (tt && D.plays?.titles) {
    const e = Object.entries(D.plays.titles).slice(0, 6), mx = Math.max(...e.map(([, v]) => v), 1);
    tt.innerHTML = e.map(([k, v]) => `<li><span>${k}</span><i style="--w:${(v / mx) * 100}%"></i><b>${v}</b></li>`).join("");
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
  $$("[data-team]").forEach((x) => (x.innerHTML = T.members.map((m) => (m === T.presenter ? `<b>${m}</b><small>발표</small>` : m)).join('<i class="sep">·</i>')));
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
      q.addData(CONFIG.service); q.make();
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
      s += `<rect class="${b + 25 > kos ? "win" : ""}" x="${i * bw + 4}" y="${BH - h}" width="${bw - 8}" height="${h}" rx="6" style="--d:${i * 60}ms"/>`;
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
    setTimeout(() => ctl.abort(), 6000);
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

  // 시작 위치: 주소의 #장.단계
  const m = location.hash.match(/^#(\d+)(?:\.(\d+))?/);
  if (m) { cur = Math.min(slides.length - 1, +m[1] - 1); step = Math.min(+(m[2] || 0), slides[cur]._max); }
  addEventListener("resize", fit);
  fit();
  render(true);
  if (stack && m) slides[cur].scrollIntoView();
})();
