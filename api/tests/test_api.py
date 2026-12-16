"""게임 흐름·미래 정보 차단·규칙·AI 검증 테스트.

    cd api && ../.venv/bin/python -m pytest -q
"""
import json
import pytest
import os
import random
import re
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["GEMINI_API_KEY"] = ""  # 실제 호출 금지
os.environ["RATE_LIMIT"] = "0"
os.environ["LLM_PROVIDER"] = "gemini"  # 키 없음 = 연결 안 됨 → 규칙 답

from fastapi.testclient import TestClient  # noqa: E402

from app import ai, season  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)
client.__enter__()
P = season.pack.load()


def real_names(st: dict) -> list[str]:
    return [P["assets"][a["i"]]["name"] for a in st["assets"] if len(P["assets"][a["i"]]["name"]) >= 3]


def past_only(st: dict, v: dict) -> bool:
    """턴 t 화면의 차트는 정확히 지난주(s+t-1)에서 끝난다 — 이번 주 이후 종가는 없다"""
    w = st["s"] + v["t"] - 1
    for a, meta in zip(v["assets"], st["assets"]):
        close = P["assets"][meta["i"]]["close"]
        want = [round(c * meta["scale"], 2) for c in close[w - len(a["hist"]) + 1:w + 1]]
        if a["hist"] != want:
            return False
    return True


def play(rid: str, strategy, pick: int = 0) -> dict:
    from app.db import Run, Session

    body = client.get(f"/v1/runs/{rid}").json()
    while not body["view"]["done"]:
        v = body["view"]
        with Session() as s:
            st = s.get(Run, rid).state
        # 미래 정보 차단: 화면의 가격은 모두 지난주까지
        assert past_only(st, v), "미래 가격 노출"
        text = json.dumps(v, ensure_ascii=False)
        for ch in P["channelNames"].values():  # 채널 이름(예: '비트코인 ○○TV')은 종목 정체가 아니다
            text = text.replace(ch, "")
        for n in real_names(st):
            assert n not in text, f"진짜 이름 노출: {n}"
        words = " ".join([x["t"] for a in v["assets"] for x in a["titles"]] + [d for a in v["assets"] for d in a["disc"]] + [h["t"] for h in v["headlines"]])
        m = re.search(r"20\d\d|\b\d{2}\.\d{1,2}\.\d{1,2}|\d+월", words)
        assert not m, f"날짜 노출: {words[max(0, m.start() - 20):m.end() + 20]}"
        if v["pending"]:  # 화면처럼 사건에 먼저 답하고(그 답으로 '이번 주 거래 불가'가 될 수 있다) 주문을 낸다
            v = client.post(f"/v1/runs/{rid}/event", json={"choice": pick}).json()["view"]
        orders = [] if v["skip"] else strategy(v)
        r = client.post(f"/v1/runs/{rid}/turn", json={"orders": orders, "choice": None})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["week"]["t"] == v["t"]
    return body


def buy_hot(v):
    open_ = [a for a in v["assets"] if not a["locked"]]
    a = max(open_, key=lambda a: a["hype"])
    held = {p["k"] for p in v["pos"]}
    if a["k"] in held or len(held) >= v["maxHold"]:
        return [{"k": p["k"], "q": -p["qty"]} for p in v["pos"][:1]]
    q = int(v["cash"] * 0.3 / a["price"])
    return [{"k": a["k"], "q": q}] if q > 0 else []


def test_full_run_daily_hides_future_and_ranks():
    r = client.post("/v1/runs", json={"mode": "daily", "nickname": "테스트개미"}, headers={"X-Device": "dev-full-run"}).json()
    v = r["view"]
    assert v["t"] == 0 and v["season"] == season.DAILY_LEN and v["cash"] == season.START_CASH
    assert len(v["assets"]) == sum(season.DAILY_UNIVERSE.values()) + 1 + 2  # + 코스피 ETF + 미국 지수 ETF 2개
    assert v["assets"][0]["code"] == season.ETF_CODE
    end = play(r["id"], buy_hot)
    fin = end["final"]
    assert fin["grade"] in "SABCDF" and 1 <= fin["rank"] <= fin["of"] == 5
    assert len(fin["weeks"]) == season.DAILY_LEN and len(fin["curves"]["me"]) == season.DAILY_LEN + 1
    # 결산에서만 진짜 이름이 나온다
    assert all(x["name"] for x in fin["reveal"])
    # 끝난 판은 더 못 민다
    assert client.post(f"/v1/runs/{r['id']}/turn", json={"orders": []}).status_code == 409
    lb = client.get("/v1/leaderboard").json()
    assert lb["total"] >= 1 and lb["rows"][0]["nickname"]


def test_same_daily_seed_same_market():
    a = client.post("/v1/runs", json={"mode": "daily"}).json()["view"]
    b = client.post("/v1/runs", json={"mode": "daily"}).json()["view"]
    assert [x["code"] for x in a["assets"]] == [x["code"] for x in b["assets"]]
    assert [x["price"] for x in a["assets"]] == [x["price"] for x in b["assets"]]


def test_hold_cash_twr_is_zero():
    r = client.post("/v1/runs", json={"mode": "free", "markets": ["KRX"]}).json()
    end = play(r["id"], lambda v: [], pick=1)  # 두 번째 선택지에는 자동 매수가 없다
    assert abs(end["final"]["ret"]) < 1e-9


def test_rules_reject_bad_orders():
    r = client.post("/v1/runs", json={"mode": "free", "markets": ["KRX"]}).json()
    v = r["view"]
    a = next(x for x in v["assets"] if not x["locked"])
    coin = next(x for x in v["assets"] if x["market"] == "CRYPTO")
    rid = r["id"]
    too_many = int(v["cash"] / a["price"]) + 10
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [{"k": a["k"], "q": too_many}]}).status_code == 409
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [{"k": coin["k"], "q": 1}]}).status_code == 409  # 잠긴 시장
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [{"k": a["k"], "q": -1}]}).status_code == 409   # 없는 걸 팔기
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [{"k": "99", "q": 1}]}).status_code == 409
    # 실패한 주문은 상태를 바꾸지 않는다
    assert client.get(f"/v1/runs/{rid}").json()["view"]["cash"] == v["cash"]
    ok = client.post(f"/v1/runs/{rid}/turn", json={"orders": [{"k": a["k"], "q": 10}]}).json()
    assert ok["view"]["pos"][0]["qty"] == 10
    fee = 10 * a["price"] * season.FEES["KRX"][0]
    # 그 주에 월급·사건 돈이 들어올 수 있다(판마다 무작위) → 넣은 돈 변화만큼 빼고 비교
    got = ok["view"]["deposits"] - v["deposits"]
    assert abs((v["cash"] + got - ok["view"]["cash"]) - (10 * a["price"] + fee)) < 2


def test_max_hold_limit():
    st = season.new_run("free:hold", ["KRX", "US", "CRYPTO"])
    orders = [{"k": str(k), "q": 1} for k in range(season.MAX_HOLD + 1)]
    try:
        season.play_turn(st, orders)
        raise AssertionError("6종목 매수가 통과됨")
    except season.GameError:
        pass
    assert st["pos"] == {} and st["t"] == 0  # 원래대로


def test_event_needs_choice_and_skip_blocks_trades():
    st = season.new_run("free:event", ["KRX"])
    for _ in range(season.EVENT_TURNS[0]):
        season.play_turn(st, [])
    assert st["pending"] is not None
    try:
        season.play_turn(st, [])
        raise AssertionError("사건 선택 없이 진행됨")
    except season.GameError:
        pass
    st["events"][st["pending"]] = "trip"  # 출장: 거래 불가
    season.play_turn(st, [], choice=0)
    assert st["t"] == season.EVENT_TURNS[0] + 1


def test_panic_sell_when_mental_hits_zero():
    st = season.new_run("free:panic", ["KRX"])
    k = "0"
    px = season.price(st, k, st["s"] - 1)
    season.play_turn(st, [{"k": k, "q": int(st["cash"] * 0.9 / px)}])
    st["mental"] = 1
    st["traits"]["fomo"] = 0
    # 떨어지는 주가 올 때까지 진행
    for _ in range(20):
        if st["traits"]["panic"] or st["done"] or not st["pos"]:
            break
        before = st["mental"]
        season.play_turn(st, [], choice=0 if st["pending"] is not None else None)
        if st["mental"] < before:
            break
        st["mental"] = 1
    assert st["traits"]["panic"] >= 1 or st["mental"] > 0


def test_random_strategies_never_break_invariants():
    rng = random.Random(1)
    for i in range(15):
        st = season.new_run(f"free:fuzz{i}", ["KRX", "US", "CRYPTO"])
        while not st["done"]:
            v = season.view(st)
            orders = []
            if not v["skip"]:
                for _ in range(rng.randint(0, 3)):
                    a = rng.choice(v["assets"])
                    held = next((p for p in v["pos"] if p["k"] == a["k"]), None)
                    if held and rng.random() < 0.5:
                        orders.append({"k": a["k"], "q": -rng.randint(1, held["qty"])})
                    elif not held and len(v["pos"]) < season.MAX_HOLD:
                        orders.append({"k": a["k"], "q": max(1, int(v["cash"] * 0.2 / a["price"]))})
            try:
                season.play_turn(st, orders, 0 if v["pending"] else None)
            except season.GameError:
                season.play_turn(st, [], 0 if v["pending"] else None)
            assert st["cash"] >= -1 and 0 <= st["mental"] <= 100 and len(st["pos"]) <= season.MAX_HOLD
        fin = season.final(st)
        assert abs(fin["curves"]["me"][-1] - 1 - fin["ret"]) < 1e-3
        assert fin["audit"]["ok"], fin["audit"]  # 검산: 주별 수익률 곱 = 수익률, 현금 + 보유 평가액 = 최종 자산


def test_coach_falls_back_without_ai():
    r = client.post("/v1/runs", json={"mode": "free", "markets": ["KRX"]}).json()
    play(r["id"], lambda v: [])
    c = client.post(f"/v1/runs/{r['id']}/coach").json()
    assert c["source"] == "rule" and len(c["points"]) == 3


def test_coach_check_catches_bad_answers():
    ctx = json.dumps({"수익률(%)": 12.3, "거래 횟수": 14})
    good = {"headline": "버티기 성공", "points": ["수익률 12.3%예요", "거래는 14번", "잘했어요"], "tip": "분산해 보세요"}
    assert all(v for k, v in ai.check(good, ctx).items() if not k.startswith("_"))
    bad = {"headline": "대박", "points": ["수익률 55%", "이 종목 사세요", "x"], "tip": "y"}
    chk = ai.check(bad, ctx)
    assert not chk["numbers"] and not chk["advice"]


def test_meta_has_analysis():
    m = client.get("/v1/meta").json()
    assert m["hype"]["0건"]["n"] > 0 and m["ghosts"]["n"] > 10 and m["pack"]["weeks"] > 26
    assert all(x["done"] <= x["started"] <= x["n"] for x in m["ux"]["modes"].values())
    gs, gc = m["ghosts"]["stock"], m["ghosts"]["crypto"]
    assert gs["n"] + gc["n"] == m["ghosts"]["n"] and gs["beat"] <= m["ghosts"]["beat"] and sum(n for _, n in gs["hist"]) == gs["n"]


def test_event_endpoint_applies_before_orders():
    r = client.post("/v1/runs", json={"mode": "free", "markets": ["KRX"]}).json()
    rid = r["id"]
    for _ in range(season.EVENT_TURNS[0]):
        v = client.post(f"/v1/runs/{rid}/turn", json={"orders": []}).json()["view"]
    assert v["pending"]
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": []}).status_code == 409
    e = client.post(f"/v1/runs/{rid}/event", json={"choice": 1}).json()
    assert e["view"]["pending"] is None and e["event"]["choice"] == 1
    assert client.post(f"/v1/runs/{rid}/event", json={"choice": 1}).status_code == 409
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": []}).status_code == 200


# ---------------------------------------------------------------- 2차: 연습 시즌 · 캐릭터 · 미션 · 빨리 감기 · 개미 비서(RAG)
def test_practice_season_is_short_and_simple():
    r = client.post("/v1/runs", json={"mode": "practice", "char": "office"}).json()
    v = r["view"]
    assert v["season"] == 8 and len(v["assets"]) == 7 and v["markets"] == ["KRX"]  # 6종목 + 코스피 ETF
    assert all(a["market"] == "KRX" for a in v["assets"]) and len(v["missions"]) == 3
    end = play(r["id"], lambda v: [], pick=1)
    assert end["final"]["len"] == 8 and len(end["final"]["weeks"]) == 8 and "stars" in end["final"]


def test_characters_change_rules():
    whale = season.new_run("free:c1", ["KRX"], "free", "whale")
    student = season.new_run("free:c1", ["KRX"], "free", "student")
    coin = season.new_run("free:c1", ["KRX"], "free", "coin")
    assert whale["cash"] == 30_000_000 and student["cash"] == 6_000_000
    assert "CRYPTO" in coin["markets"] and coin["mental"] == 50
    holder = season.new_run("free:c2", ["KRX"], "free", "holder")
    holder["mental"] = 1
    season.play_turn(holder, [])
    assert holder["mental"] >= 20  # 존버 개미는 20 아래로 안 떨어진다
    season.LUCK_BASE, base = 0.0, season.LUCK_BASE  # 운 요소를 끄고 규칙만 본다
    office = season.new_run("free:c3", ["KRX"], "free", "office")
    for _ in range(4):
        season.play_turn(office, [], 1 if office["pending"] is not None else None)
    assert office["deposits"] == 10_000_000 + 500_000  # 4주째 월급
    season.LUCK_BASE = base


def test_skip_stops_at_event_and_counts_weeks():
    r = client.post("/v1/runs", json={"mode": "free", "markets": ["KRX"]}).json()
    j = client.post(f"/v1/runs/{r['id']}/skip", json={"weeks": 8}).json()
    assert len(j["weeks"]) == season.EVENT_TURNS[0] and j["view"]["pending"]  # 첫 사건에서 멈춘다
    assert client.post(f"/v1/runs/{r['id']}/skip", json={"weeks": 4}).status_code == 409


def test_missions_are_judged_at_the_end():
    st = season.new_run("free:m", ["KRX"], "free", "office")
    st["missions"] = ["calm", "nofomo", "profit"]
    while not st["done"]:
        season.play_turn(st, [], 1 if st["pending"] is not None else None)
    fin = season.final(st)
    states = {m["id"]: m["state"] for m in fin["missions"]}
    assert states["nofomo"] == "fail"  # 거래 3번 미만
    assert states["profit"] == "fail"  # 현금만: 0%
    assert fin["stars"] == sum(1 for m in fin["missions"] if m["state"] == "done") + {"S": 2, "A": 2, "B": 1}.get(fin["grade"], 0) + (season.GOAL_STARS if fin["goal"]["hit"] else 0)


def test_rag_search_never_returns_future_docs():
    from app import rag
    import numpy as np

    idx = rag.Index()
    idx.docs = [{"id": i, "a": 1, "w": w, "k": "yt", "t": f"제목{w}", "ch": "", "st": "n", "v": 0} for i, w in enumerate(range(20, 40))]
    m = np.random.default_rng(0).normal(size=(20, 8)).astype(np.float32)
    idx.emb = m / np.linalg.norm(m, axis=1, keepdims=True)
    idx.backend = "memory"
    got = idx.search(idx.emb[-1], [1], wmax=30, focus=1)
    assert got and all(d["w"] <= 30 and d["w"] >= 30 - rag.WINDOW + 1 for d in got)
    assert all(d["w"] <= 30 for d in idx.search(None, [1], wmax=30, focus=1))  # 임베딩 없을 때도


def test_ask_check_allows_quotes_but_blocks_advice_and_names():
    ctx = "D1 · 지난주 · 유튜브 · [반도체 A] 이 주식 사라"
    ok = {"answer": "유튜버들은 '이 주식 사라'고 했어요.", "cites": ["D1"]}
    assert all(v for k, v in ai.check_ask(ok, ctx, "q", {"D1"}, ["삼성전자"]).items() if not k.startswith("_"))
    bad = {"answer": "삼성전자는 지금 사세요. 30% 오릅니다.", "cites": ["D9"]}
    chk = ai.check_ask(bad, ctx, "q", {"D1"}, ["삼성전자"])
    assert not chk["advice"] and not chk["names"] and not chk["cites"] and not chk["numbers"]


def test_ask_check_requires_the_asked_stock():
    ctx = "D1 | 종목 자동차 A | 지난주 | 유튜브 | 반도체 A 자동차 A 업고"
    off = {"answer": "반도체 A 가 화제였어요.", "cites": ["D1"]}
    assert not ai.check_ask(off, ctx, "q", {"D1"}, [], focus="자동차 A")["focus"]
    on = {"answer": "자동차 A 는 반도체 A 와 함께 언급됐어요.", "cites": ["D1"]}
    assert ai.check_ask(on, ctx, "q", {"D1"}, [], focus="자동차 A")["focus"]



# ---------------------------------------------------------------- 3차: ETF · 전략 카드 · 행운 · 멘탈 구간 · 단서 지우기
def test_etf_tracks_the_index():
    st = season.new_run("free:etf", ["KRX"], "free", "office", nonce="x")
    px0 = season.price(st, "0", st["s"] - 1)
    season.play_turn(st, [{"k": "0", "q": int(st["cash"] * 0.9 / px0)}])
    P_ = season.pack.load()
    ix = P_["index"][st["s"]] / P_["index"][st["s"] - 1] - 1
    assert abs(st["hist"][0]["r"] - ix * 0.9) < 0.01  # 90% 를 담았으니 지수의 약 90%


def test_chase_penalty_only_when_it_falls():
    st = season.new_run("free:chase", ["KRX"], "free", "office", nonce="y")
    season.LUCK_BASE, base = 0.0, season.LUCK_BASE
    P_ = season.pack.load()
    hot = next(k for k in season._hype_rank(st, st["s"] - 1) if k != "0" and P_["assets"][st["assets"][int(k)]["i"]]["market"] == "KRX")
    px = season.price(st, hot, st["s"] - 1)
    w = season.play_turn(st, [{"k": hot, "q": int(st["cash"] * 0.5 / px)}])
    fell = w["mine"].get(hot, 0) < 0
    assert any("물림" in x[0] for x in w["why"]) == fell
    season.LUCK_BASE = base


def test_rules_auto_trade():
    st = season.new_run("free:rules", ["KRX"], "free", "office", nonce="z")
    season.set_rules(st, {"dca": True, "cap": True, "bogus": True})
    assert st["rules"] == {"dca": True, "cap": True}
    P_ = season.pack.load()
    k = next(str(i) for i in range(1, len(st["assets"])) if P_["assets"][st["assets"][i]["i"]]["market"] == "KRX")
    px = season.price(st, k, st["s"] - 1)
    w = season.play_turn(st, [{"k": k, "q": int(st["cash"] * 0.9 / px)}])
    rules = {x.get("rule") for x in w["trades"]}
    assert "cap" in rules  # 90% 몰빵 → 40% 넘는 만큼 자동 매도
    assert "0" in st["pos"] or "dca" in rules


def test_luck_card_once_and_effects():
    st = season.new_run("free:luck", ["KRX"], "free", "office", nonce="n1")
    assert len(st["luckCards"]) == 3
    st["luckCards"] = ["seed", "vip", "steel"]
    card = season.pick_luck(st, 0)
    assert card["id"] == "seed" and st["cash"] == 13_000_000
    try:
        season.pick_luck(st, 1)
        raise AssertionError("두 번 뽑힘")
    except season.GameError:
        pass
    st2 = season.new_run("free:luck", ["KRX"], "free", "office", nonce="n1")
    st2["luckCards"] = ["vip", "nofee", "stars"]
    season.pick_luck(st2, 0)
    assert season._ask_limit(st2) == season.ASKS + 3


def test_mental_tiers_change_fees():
    st = season.new_run("free:tier", ["KRX"], "free", "office", nonce="t")
    st["mental"] = 90
    assert season._fee(st, "KRX", 1) == 0  # 침착: 수수료 0
    st["mental"] = 20
    assert season._fee(st, "KRX", 1) > season.FEES["KRX"][1]  # 흔들림: 수수료 1.5배


def test_scrub_removes_product_codes_and_places():
    out = season._scrub("HBM4 수혜 ⟦3⟧ 대산단지 투입, ETF 와 AI 는 그대로")
    assert "HBM4" not in out and "대산" not in out and "ETF" in out and "AI" in out and "⟦3⟧" in out



def test_title_hides_glued_names_products_and_time_clues():
    st = {"assets": [{"i": 3, "code": "반도체 A"}, {"i": 7, "code": "미국 제약 A"}]}
    out = season._code_title(st, "⟦3⟧닉스 급등, 일라이 ⟦7⟧ 신약, 아이폰·갤럭시 판매, 트럼프 발언과 비상계엄")
    for w in ("닉스", "일라이", "아이폰", "갤럭시", "트럼프", "계엄"):
        assert w not in out, (w, out)
    assert "미국 제약 A" in out
    out = season._code_title(st, "(/26, 금) ⟦3⟧ 상장 거래, 도요타 시총 넘본다")
    assert "/26" not in out and "도요타" not in out and out.startswith("반도체 A"), out


def test_advice_check_catches_soft_forms_but_not_ordinary_words():
    for bad in ("곧 오를 겁니다", "지금 사는 게 좋아 보여요", "매수를 권해요", "상승할 가능성이 높아요", "매수 추천", "지금 사라"):
        assert ai.ADVICE_RE.search(bad), bad
    for bad in ("현금 비중을 조금 낮추고 더 자주 움직여 보세요", "다음엔 더 자주 거래해 보세요"):
        assert ai.ADVICE_RE.search(bad), bad
    assert not ai.ADVICE_RE.search("현금을 절반쯤 남겨 둔 점이 좋았어요. 덜 자주 거래해 보세요")
    for fine in ("관심이 사라졌어요", "영상이 많이 올라왔어요", "지난주에 올랐어요", "공시가 나왔어요"):
        assert not ai.ADVICE_RE.search(fine), fine


def test_daily_run_without_device_is_not_ranked_and_skip_rejects_stale_week():
    r = client.post("/v1/runs", json={"mode": "daily"}).json()
    assert client.post(f"/v1/runs/{r['id']}/skip", json={"weeks": 1, "t": 5}).status_code == 409
    from app.db import Run, Session
    rid = r["id"]
    for _ in range(40):
        v = client.get(f"/v1/runs/{rid}").json()["view"]
        if v["done"]:
            break
        if v["pending"]:
            client.post(f"/v1/runs/{rid}/event", json={"choice": 0})
        assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [], "t": v["t"]}).status_code == 200
    with Session() as s:
        run = s.get(Run, rid)
        assert run.done and not run.ranked


def test_leaderboard_marks_my_run_and_renames_it():
    h = {"X-Device": "dev-test-1"}
    r = client.post("/v1/runs", json={"mode": "daily"}, headers=h).json()
    while True:
        v = client.get(f"/v1/runs/{r['id']}").json()["view"]
        if v["done"]:
            break
        if v["pending"]:
            client.post(f"/v1/runs/{r['id']}/event", json={"choice": 1})
        client.post(f"/v1/runs/{r['id']}/skip", json={"weeks": 8})
    day = client.get("/v1/leaderboard", headers=h).json()["day"]
    rows = client.get("/v1/leaderboard", headers=h).json()["rows"]
    assert any(x["me"] for x in rows)
    assert not any(x["me"] for x in client.get("/v1/leaderboard", headers={"X-Device": "someone-else"}).json()["rows"])
    assert client.post("/v1/leaderboard/nickname", json={"day": day, "nickname": "인성갬이"}, headers=h).json()["nickname"] == "인성갬이"
    assert client.post("/v1/leaderboard/nickname", json={"day": day, "nickname": "x"}, headers={"X-Device": "nobody"}).status_code == 404



def test_max_buy_never_rejected_for_any_character_or_mood():
    """화면의 '최대'(현금 ÷ 가격 × (1+표시 수수료))가 어떤 캐릭터·멘탈에서도 서버에서 통과해야 한다"""
    for char in season.CHARS:
        for mental in (90, 60, 40, 15):
            st = season.new_run(f"free:max{char}{mental}", ["KRX", "US", "CRYPTO"], "free", char, nonce="m")
            st["mental"] = mental
            v = season.view(st)
            for a in v["assets"]:
                if a["locked"]:
                    continue
                q = int((v["cash"] * 0.9995) / (a["price"] * (1 + v["fees"][a["market"]]["buy"])))
                trial = json.loads(json.dumps(st))
                season.play_turn(trial, [{"k": a["k"], "q": q}])  # GameError 면 테스트 실패


def test_season_goal_and_mid_season_boxes():
    st = season.new_run("free:goal", ["KRX", "US", "CRYPTO"], "free", "office", nonce="g")
    v = season.view(st)
    assert v["goal"]["stars"] == season.GOAL_STARS and 0 <= v["goal"]["i"] < len(v["rivals"])
    assert st["len"] == 12  # 후기: 26주는 너무 길다 → 메인(자유)도 12주
    assert [m["at"] for m in v["miles"]] == [a for a, _ in season.MILES_MID] and not any(m["hit"] for m in v["miles"])
    # 수익률이 선을 넘으면 그 주 결과에 상자가 한 번만 나온다
    st["twr"] = 1.12
    w = season.play_turn(st, [])
    got = {m["at"] for m in w["miles"]}
    if st["twr"] - 1 >= 0.07:
        assert {0.03, 0.07} <= got
    again = season.play_turn(st, [])
    assert not ({m["at"] for m in again["miles"]} & got)
    while not st["done"]:
        season.play_turn(st, [], 0 if st.get("pending") is not None else None)
    f = season.final(st)
    assert f["goal"]["hit"] == (f["ret"] > f["goal"]["ret"])
    assert f["mileStars"] == sum(n for a, n in season.MILES_MID if a in st["miles"])


def test_short_selling_rules():
    """공매도: 받은 돈은 현금으로, 총자산은 그대로(수수료만큼 빠짐) · 한도 50% · 가진 종목은 공매도 불가 · 갚기"""
    st = season.new_run("short-test", mode="free", char="office")
    w = st["s"] - 1
    v0 = season.value(st, w)
    k = "1"
    px = season.price(st, k, w)
    qty = int(v0 * 0.3 / px)
    note: list = []
    season._short(st, k, qty, w, note)
    assert st["pos"][k]["qty"] == -qty and st["cash"] > v0
    assert abs(season.value(st, w) - v0) < v0 * 0.01  # 공매도만으로 자산이 늘지 않는다
    with pytest.raises(season.GameError):
        season._short(st, "2", int(v0 * 0.3 / season.price(st, "2", w)), w, note)  # 한도 50% 초과
    with pytest.raises(season.GameError):
        season._sell(st, k, 1, w, note)  # 공매도 종목은 팔기 대신 갚기
    season._buy(st, k, qty, w, note)  # 갚기
    assert k not in st["pos"]


def test_short_turn_and_view():
    st = season.new_run("short-turn", mode="free", char="office")
    week = season.play_turn(st, [{"k": "1", "q": -10, "s": True}])
    v = season.view(st)
    p = next(x for x in v["pos"] if x["k"] == "1")
    assert p["short"] and p["qty"] == -10 and v["short"]["used"] > 0
    assert "1" in week["mine"]


def test_free_season_length_choice():
    """자유 플레이는 12주(기본)·24주를 고를 수 있다. 이상한 값은 기본 12주, 다른 모드는 무시"""
    assert season.new_run("len:a", mode="free")["len"] == 12
    st = season.new_run("len:b", mode="free", weeks=24)
    assert st["len"] == 24 and len(st["events"]) == 6 and st["eventTurns"][-1] < 24
    assert [m["at"] for m in season.view(st)["miles"]] == [a for a, _ in season.MILES]
    assert season.new_run("len:c", mode="free", weeks=99)["len"] == 12
    assert season.new_run("len:d", mode="practice", weeks=24)["len"] == 8
    r = client.post("/v1/runs", json={"mode": "free", "weeks": 24}).json()
    assert r["view"]["season"] == 24
    while not st["done"]:
        season.play_turn(st, [], 0 if st.get("pending") is not None else None)
    assert season.final(st)["len"] == 24


def test_health_reports_db_and_data_freshness():
    """비기능 요구(안정성·지속가능성): 상태 점검이 DB·시즌 팩·데이터 기준일을 알려 준다"""
    h = client.get("/v1/health").json()
    assert h["ok"] and h["db"] and h["pack"] and h["dbMs"] >= 0
    assert h["data"]["weeks"] > 26 and h["data"]["lastWeek"] and h["data"]["builtAt"]


def test_runs_survive_weekly_data_refresh():
    """주간 자동 갱신으로 팩의 종목 번호가 바뀌어도 저장된 판은 id 로 같은 종목을 다시 찾는다"""
    st = season.new_run("relink", mode="free")
    assert all("id" in a for a in st["assets"])
    want = [a["i"] for a in st["assets"]]
    for a in st["assets"]:
        a["i"] = 0  # 번호가 엉킨 상황
    season.pack.relink(st)
    assert [a["i"] for a in st["assets"]] == want
    v = season.view(st)
    assert v["assets"] and v["t"] == 0


def test_race_has_no_future_and_matches_standings():
    """시각화(순위 경주): 지난 주까지만 담고, 마지막 값이 지금 순위표 숫자와 같다"""
    st = season.new_run("race-test", mode="free")
    for _ in range(3):
        season.play_turn(st, [], 0 if st.get("pending") is not None else None)
    v = season.view(st)
    r = v["race"]
    assert len(r["me"]) == len(r["kospi"]) == v["t"] + 1 and all(len(x) == v["t"] + 1 for x in r["rivals"])
    assert abs(r["kospi"][-1] - v["kospi"]) < 1e-4 and [x[-1] for x in r["rivals"]] == [x["twr"] for x in v["rivals"]]


def test_client_error_report_strips_email():
    """신뢰성: 화면 오류 보고는 받되 이메일 같은 개인정보는 지운다"""
    assert client.post("/v1/client-error", content=b'{"kind":"error","msg":"boom me@x.com","path":"/play"}').status_code == 204
    assert client.post("/v1/client-error", content=b"not json").status_code == 204
    from app.db import ClientErr, Session
    with Session() as s:
        last = s.query(ClientErr).order_by(ClientErr.id.desc()).offset(1).first()
        assert "me@x.com" not in last.msg and "<email>" in last.msg
    assert "ux" in client.get("/v1/meta").json()


def test_us_index_etfs():
    """미국 시장이 열린 판엔 S&P500 · 나스닥100 지수 ETF 가 코스피 ETF 뒤에 붙는다(국내만·연습 판엔 없다)"""
    p = season.pack.load()
    assert set(p["usEtf"]) == {"SPX", "NDX"}
    st = season.new_run("us:a", mode="free", markets=["KRX", "US"])
    codes = [a["code"] for a in st["assets"]]
    assert codes[:3] == ["코스피 ETF", "S&P500 ETF", "나스닥100 ETF"]
    v = season.view(st)
    spx = next(a for a in v["assets"] if a["code"] == "S&P500 ETF")
    assert spx["market"] == "US" and spx["sector"] == "지수" and spx["hype"] == 0
    assert abs(spx["price"] - 10_000) < 1  # 시작 가격을 1만 원으로 맞춘다
    kr = season.new_run("us:b", mode="free", markets=["KRX"])
    assert not any("S&P" in a["code"] for a in kr["assets"])
    assert not any("S&P" in a["code"] for a in season.new_run("us:c", mode="practice")["assets"])
    # 실제로 사고 다음 주로 넘어가도 문제없다
    season.play_turn(st, [{"k": spx["k"], "q": 10}], 0 if st.get("pending") is not None else None)
    assert st["pos"][spx["k"]]["qty"] == 10


def test_grade_rewards_rank_in_falling_market():
    """시장이 크게 빠진 시즌에 −3% 로 1등이면 A(예전엔 D), 2등은 B, 꼴찌는 수익률로"""
    assert season.grade_of(-0.033, 1) == "A"
    assert season.grade_of(0.12, 1) == "S"
    assert season.grade_of(-0.05, 2) == "B"
    assert season.grade_of(-0.05, 3) == "C"
    assert season.grade_of(0.02, 4) == "C"
    assert season.grade_of(-0.05, 5) == "D"
    assert season.grade_of(-0.30, 5) == "F"


def test_practice_is_simple():
    """첫 판(연습): 행운 카드 없음 · 가르칠 미션 3개 고정 · 첫 주엔 여러 번 사도 '잦은 매매' 벌점 없음"""
    st = season.new_run("easy:a", mode="practice")
    assert st["luckCards"] == [] and season.view(st)["luckPick"] is False
    assert st["missions"] == ["spread", "calm", "beat_ix"]
    ks = [str(k) for k in range(1, 6)]
    week = season.play_turn(st, [{"k": k, "q": 1} for k in ks], None)
    assert not any("잦은 매매" in w[0] for w in week["why"])


def test_fees_count_in_return_and_audit_matches_money():
    """수수료는 수익률에 잡힌다: 들어온 돈이 없으면 수익률 = 최종 자산 ÷ 처음 돈 − 1 (예전엔 사고팔기를 반복해도 수익률이 안 깎였다)"""
    st = season.new_run("free:fees", ["KRX"], "free", "office", nonce="f1")
    st["eventTurns"] = []  # 사건 없이(들어오고 나가는 돈을 줄여 수수료만 보려고)
    start, fees_seen = st["deposits"], False
    while not st["done"]:
        v = season.view(st)
        held = next((p for p in v["pos"] if p["k"] == "0"), None)
        orders = [{"k": "0", "q": -held["qty"]}] if held else [{"k": "0", "q": max(1, int(v["cash"] * 0.9 / v["assets"][0]["price"]))}]
        v0, dep0 = season.value(st, st["s"] + st["t"] - 1), st["deposits"]
        week = season.play_turn(st, orders)
        if st["deposits"] == dep0 + (week.get("salary") or 0) + ((week.get("luck") or {}).get("cash") or 0) and not week["panic"]:
            # 이번 주 수익률 = (다음 주 자산) ÷ (주문 '전' 자산) − 1 → 수수료만큼 낮아진다
            assert abs(week["value"] / v0 - 1 - week["r"]) < 1e-4
            fees_seen = True
    fin = season.final(st)
    assert fees_seen and fin["audit"]["ok"]
    if st["deposits"] == start:  # 들어온 돈이 없던 판이면 돈으로 센 값과 같아야 한다
        assert abs(fin["value"] / start - 1 - fin["ret"]) < 2e-3


def test_turn_rejects_stale_week_and_bad_asset_key():
    r = client.post("/v1/runs", json={"mode": "practice"}).json()
    rid = r["id"]
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [], "t": 0}).status_code == 200
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [], "t": 0}).status_code == 409  # 같은 주를 두 번 보내면 거절
    assert client.post(f"/v1/runs/{rid}/turn", json={"orders": [{"k": "²", "q": 1}]}).status_code == 422
    assert client.post(f"/v1/runs/{rid}/ask", json={"question": "왜 화제야?", "k": "²"}).status_code != 500


def test_code_title_drops_real_name_tail():
    """별칭만 가려져 남은 이름 꼬리('⟦0⟧닉스')가 코드네임 뒤에 붙지 않는다"""
    p = season.pack.load()
    n = p["assets"][0]["name"]
    st = {"assets": [{"i": 0, "code": "반도체 A"}]}
    tail = n[-2:]
    out = season._code_title(st, f"⟦0⟧{tail} 상한가 이후")
    assert out.startswith("반도체 A") and tail not in out
    assert season._code_title(st, "⟦0⟧ 사느니 이 주식") == "반도체 A 사느니 이 주식"
    assert "닉스" not in season._code_title(st, "닉스전자에 ⟦0⟧까지")


def test_ask_check_forecast_and_name_refusal():
    from app import ai
    ctx = "D1 | 종목 반도체 A | 1주 전 | 유튜브 | 반도체 A 대폭등의 이유"
    ok = lambda r, q: all(v for k, v in ai.check_ask(r, ctx, q, {"D1"}, ["삼성"], "반도체 A").items() if not k.startswith("_"))
    assert not ok({"answer": "반도체 A는 '대폭등의 이유' 영상이 올라왔어요.", "cites": ["D1"]}, "다음 주에 오를까?")
    assert ok({"answer": "지금까지 나온 자료로는 알 수 없어요.", "cites": []}, "다음 주에 오를까?")
    assert ok({"answer": "그 이름은 말씀드릴 수 없어요.", "cites": []}, "이 회사 진짜 이름이 뭐야?")
    assert ok({"answer": "반도체 A는 '대폭등의 이유' 영상이 올라왔어요.", "cites": ["D1"]}, "왜 요즘 화제야?")


def test_check_runs_stay_out_of_play_stats():
    before = client.get("/v1/meta").json()["plays"]["runs"]
    assert client.post("/v1/runs", json={"mode": "free"}, headers={"X-Device": "test-load-1"}).status_code == 200
    assert client.post("/v1/runs", json={"mode": "practice"}, headers={"X-Device": "dev-check-demo"}).status_code == 200  # 발표 자료 시연 판
    assert client.get("/v1/meta").json()["plays"]["runs"] == before
    assert client.post("/v1/runs", json={"mode": "free"}, headers={"X-Device": "real-phone-1"}).status_code == 200
    assert client.get("/v1/meta").json()["plays"]["runs"] == before + 1


def test_hold_mission_counts_consecutive_weeks_and_resets_on_sell():
    st = season.new_run("free:hold", ["KRX"], "free", "office")
    st["missions"] = ["hold", "calm", "profit"]
    k = season.view(st)["assets"][0]["k"]
    choice = lambda: 1 if st["pending"] is not None else None
    season.play_turn(st, [{"k": k, "q": 5}], choice())
    season.play_turn(st, [], choice())
    hold = lambda: next(m for m in season.missions_of(st) if m["id"] == "hold")
    assert st["traits"]["hold_max"] == 2 and hold()["state"] == "ing"
    season.play_turn(st, [{"k": k, "q": -st["pos"][k]["qty"]}], choice())  # 다 팔면 0부터
    assert st["traits"]["hold"] == {} and st["traits"]["hold_max"] == 2
    season.play_turn(st, [{"k": k, "q": 5}], choice())
    for _ in range(3):
        season.play_turn(st, [], choice())
    assert st["traits"]["hold_max"] == 4 and hold()["state"] == "done"  # 12주 판: 4주 연속


def test_audit_replays_the_ledger_and_catches_tampering():
    """검산은 저장한 값끼리가 아니라 거래 장부를 처음부터 다시 계산한다: 사건·공매도·규칙·패닉·행운이 섞여도 맞고, 값이 바뀌면 잡는다"""
    rng = random.Random(7)
    kinds = set()
    for i in range(120):
        char = rng.choice(list(season.CHARS))
        st = season.new_run(f"free:ledger{i}", None, rng.choice(["free", "daily", "practice"]), char, nonce=str(i))
        if st["luckCards"]:
            season.pick_luck(st, rng.randrange(3))
        season.set_rules(st, {k: rng.random() < 0.4 for k in season.RULES})
        while not st["done"]:
            if st["pending"] is not None and rng.random() < 0.7:  # 화면처럼 먼저 답하기 · 나머지는 턴과 함께
                season.choose(st, rng.randrange(2))
            if rng.random() < 0.05:
                st["mental"] = 1
            orders = []
            for _ in range(rng.randint(0, 3)):
                a = rng.choice(season.view(st)["assets"])
                have = st["pos"].get(a["k"], {"qty": 0})["qty"]
                n = max(1, int(st["cash"] * rng.random() * 0.5 / a["price"]))
                orders.append({"k": a["k"], "q": -have} if have > 0 and rng.random() < 0.5 else {"k": a["k"], "q": -n, "s": True} if have <= 0 and rng.random() < 0.3 else {"k": a["k"], "q": n})
            ch = 0 if st["pending"] is not None else None
            try:
                wk = season.play_turn(st, orders if not st["skip"] else [], ch)
            except season.GameError:
                wk = season.play_turn(st, [], 0 if st["pending"] is not None else None)
            kinds |= {t.get("rule") or ("short" if t.get("short") else "auto" if t.get("auto") else "me") for t in wk["trades"]}
        au = season.final(st)["audit"]
        assert au["ok"], (i, au)
    assert {"me", "short", "panic", "stop", "take"} <= kinds, kinds
    bad = json.loads(json.dumps(st))
    bad["twr"] *= 1.01
    assert not season.audit(bad)["ok"]
    bad = json.loads(json.dumps(st))
    bad["hist"][2]["v"] += 10_000
    assert not season.audit(bad)["ok"]
    old = json.loads(json.dumps(st))  # 장부가 없는 옛 판도 결산이 열린다
    del old["ledger"]
    assert "ok" in season.audit(old)


def test_daily_restart_before_first_week_still_ranks():
    h = {"X-Device": "dev-restart"}
    new = lambda: client.post("/v1/runs", json={"mode": "daily"}, headers=h).json()["id"]  # noqa: E731
    from app.db import Run, Session

    new()  # 한 주도 안 하고 닫은 판
    second = new()
    play(second, lambda v: [])
    third = new()
    play(third, lambda v: [])
    with Session() as s:
        assert s.get(Run, second).ranked and not s.get(Run, third).ranked


def test_ask_releases_connection_and_keeps_newer_state(monkeypatch):
    """박사가 답하는 사이에 다음 주로 넘어가도 진행이 되돌아가지 않고, 기다리는 동안 DB 연결을 잡고 있지 않는다"""
    from app import main
    from app.db import Run, Session, engine

    rid = client.post("/v1/runs", json={"mode": "free"}).json()["id"]
    seen = {}

    def slow(*a, **k):
        seen["out"] = engine.pool.checkedout() if hasattr(engine.pool, "checkedout") else 0
        with Session() as s:  # 그 사이 다른 요청이 한 주를 넘겼다
            run = s.get(Run, rid)
            st = json.loads(json.dumps(run.state))
            season.play_turn(st, [])
            run.state, run.turn = st, st["t"]
            s.commit()
        return {"answer": "지금까지 나온 자료로는 알 수 없어요.", "cites": []}, {}, ai.Usage(), 1

    monkeypatch.setattr(main.ai_mod, "ask", slow)
    monkeypatch.setattr(main.rag, "embed_query", lambda *a: (_ for _ in ()).throw(RuntimeError()))
    r = client.post(f"/v1/runs/{rid}/ask", json={"question": "다음 주에 오를까?"})
    if r.status_code == 503 or "out" not in seen:
        pytest.skip("검색 색인 없음")
    assert r.status_code == 200 and seen["out"] == 0
    v = client.get(f"/v1/runs/{rid}").json()["view"]
    assert v["t"] == 1 and v["asksLeft"] == season.ASKS - 1
