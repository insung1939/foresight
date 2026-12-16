"""AI 질문이 한꺼번에 몰리는 시험(로컬 전용): N명이 동시에 박사에게 묻는 동안 다른 N명은 12주를 끝까지 한다.

    cd api && ../.venv/bin/python ../scripts/load_test_ai.py [사람 수] [AI 응답 시간(초)]

Gemini 는 부르지 않고 '정해진 시간 뒤에 답하는 가짜 AI'로 바꾼다(무료 한도를 쓰지 않게). DB 는 임시 SQLite 이지만
연결 수는 운영과 같은 3 + 4개로 묶는다. 그래서 재는 것은 'AI 를 기다리는 동안 게임이 막히는가'이지 운영 서버의 속도가 아니다."""
import json
import os
import statistics
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request

N = int(sys.argv[1]) if len(sys.argv) > 1 else 30
WAIT = float(sys.argv[2]) if len(sys.argv) > 2 else 4.0
os.environ.update(DATABASE_URL=f"sqlite:///{tempfile.mkdtemp()}/load.db", RATE_LIMIT="0")
sys.path.insert(0, os.getcwd())
import sqlalchemy  # noqa: E402
import uvicorn  # noqa: E402

_make = sqlalchemy.create_engine
sqlalchemy.create_engine = lambda url, **k: _make(url, **{**k, "pool_size": 3, "max_overflow": 4, "pool_timeout": 10,
                                                        "connect_args": {"check_same_thread": False, "timeout": 30}})
from app import ai, main, rag  # noqa: E402


def slow(*_a, **_k):
    time.sleep(WAIT)
    return {"answer": "지금까지 나온 자료로는 알 수 없어요.", "cites": []}, {}, ai.Usage(), 1


main.ai_mod.ask = slow
rag.embed_query = lambda *_: (_ for _ in ()).throw(RuntimeError("임베딩 안 씀"))
srv = uvicorn.Server(uvicorn.Config(main.app, port=8765, log_level="critical"))
threading.Thread(target=srv.run, daemon=True).start()
while not srv.started:
    time.sleep(0.1)
B = "http://127.0.0.1:8765/v1"
lock = threading.Lock()
res = {"ask": [], "turn": []}
codes: dict[str, dict[int, int]] = {"ask": {}, "turn": {}}


def call(kind, path, body, dev):
    t = time.perf_counter()
    try:
        with urllib.request.urlopen(urllib.request.Request(B + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "X-Device": dev}), timeout=90) as r:
            out, code = json.load(r), r.status
    except urllib.error.HTTPError as e:
        out, code = {}, e.code
    with lock:
        if kind:
            res[kind].append(time.perf_counter() - t)
            codes[kind][code] = codes[kind].get(code, 0) + 1
    return code, out


runs = [call(None, "/runs", {"mode": "free"}, f"test-load-{i}")[1] for i in range(N * 2)]


def asker(r):
    call("ask", f"/runs/{r['id']}/ask", {"question": "왜 요즘 화제야?"}, "test-load-a")


def player(r):
    v = r["view"]
    for _ in range(20):
        if v["done"]:
            return
        code, o = call("turn", f"/runs/{r['id']}/turn", {"orders": [], "choice": 1 if v["pending"] else None, "t": v["t"]}, "test-load-p")
        if code != 200:
            return
        v = o["view"]


ths = [threading.Thread(target=asker, args=(r,)) for r in runs[:N]] + [threading.Thread(target=player, args=(r,)) for r in runs[N:]]
[t.start() for t in ths]
[t.join() for t in ths]
for k, name in (("ask", "박사 질문"), ("turn", "게임 진행")):
    x = sorted(res[k])
    bad = sum(c for s, c in codes[k].items() if s != 200)
    print(f"{name}: 요청 {len(x)} · 오류 {bad} {codes[k]} · 중앙값 {statistics.median(x):.2f}초 · 95% {x[int(len(x) * .95)]:.2f}초")
