"""사람의 판단 대신 '정해진 방식'으로만 샀다면? — 발표 15장의 비교 기준.

    cd api && ../.venv/bin/python ../scripts/strategy_sim.py [판 수]

오늘의 시드와 같은 규칙(12주 · 14종목 · 직장인 개미)으로 시드만 바꿔 여러 판을 돌린다.
사건은 자동 매수가 없는 두 번째 선택지를 고르고, 행운 카드는 첫 장을 뒤집는다(모든 방식이 같은 조건).
"""
import os
import statistics
import sys
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/sim.db"
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))
from app import season as g  # noqa: E402

p = g.pack.load()


def qty(st, k, cash):
    a = p["assets"][st["assets"][int(k)]["i"]]
    return int(cash * 0.999 / (g.price(st, k, st["s"] + st["t"] - 1) * (1 + g._fee(st, a["market"], 0))))


def nothing(st):
    return []


def market(st):
    """첫 주에 코스피 ETF 를 사서 끝까지"""
    n = qty(st, "0", st["cash"])
    return [{"k": "0", "q": n}] if st["t"] == 0 and n else []


def hype(st):
    """매주 지난주 유튜브 언급 1위로 갈아타기"""
    w = st["s"] + st["t"] - 1
    top = next(k for k in g._hype_rank(st, w) if p["assets"][st["assets"][int(k)]["i"]]["sector"] != "지수")
    if top in st["pos"]:
        return []
    sells = [{"k": k, "q": -q["qty"]} for k, q in st["pos"].items()]
    cash = st["cash"] + sum(q["qty"] * g.price(st, k, w) * (1 - g._fee(st, p["assets"][st["assets"][int(k)]["i"]]["market"], 1)) for k, q in st["pos"].items())
    n = qty(st, top, cash)
    return sells + ([{"k": top, "q": n}] if n else [])


def main(n):
    for name, f in (("아무것도 안 사기", nothing), ("코스피 ETF 들고 있기", market), ("매주 화제 1위로 갈아타기", hype)):
        rets, all3 = [], 0
        for i in range(n):
            st = g.new_run(f"sim:{i}", None, "daily", "office", nonce=str(i))
            g.pick_luck(st, 0)
            while not st["done"]:
                if st["pending"] is not None:
                    g.choose(st, 1)
                g.play_turn(st, [] if st["skip"] else f(st))
            fin = g.final(st)
            assert fin["audit"]["ok"]
            rets.append(fin["ret"])
            all3 += all(b["ret"] < fin["ret"] for b in fin["board"] if b["who"] == "yt")
        print(f"{name}: {n}판 · 유튜버 3명 모두 이김 {all3 / n:.1%} · 수익률 중앙값 {statistics.median(rets):+.1%}")


main(int(sys.argv[1]) if len(sys.argv) > 1 else 2000)
