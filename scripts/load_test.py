"""동시 접속 시험: N명이 한꺼번에 새 판을 열어 12주를 끝까지 한다(한 반 = 30명).
  python scripts/load_test.py [주소] [사람 수]
기기 이름을 test-load-* 로 보내므로 플레이 통계·순위에는 들어가지 않는다. AI(박사·코치)는 부르지 않는다."""
import json
import statistics
import sys
import threading
import time
import urllib.error
import urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
N = int(sys.argv[2]) if len(sys.argv) > 2 else 30
lat: list[float] = []
errs: list[str] = []
done = 0
lock = threading.Lock()


def call(method: str, path: str, body: dict | None, dev: str):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "X-Device": dev})
    t = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            out, code = json.load(r), r.status
    except urllib.error.HTTPError as e:
        out, code = {}, e.code
    with lock:
        lat.append(time.perf_counter() - t)
    return code, out


def user(i: int):
    global done
    dev = f"test-load-{i}"
    try:
        code, r = call("POST", "/v1/runs", {"mode": "free"}, dev)
        if code != 200:
            raise RuntimeError(f"새 판 {code}")
        rid, v = r["id"], r["view"]
        for week in range(30):
            if v.get("done"):
                break
            orders = [{"k": v["assets"][0]["k"], "q": 10}] if week == 0 else []
            code, r = call("POST", f"/v1/runs/{rid}/turn", {"orders": orders, "t": v["t"]}, dev)
            if code == 409:  # 사건이 있는 주: 첫 선택지로
                code, r = call("POST", f"/v1/runs/{rid}/turn", {"orders": [], "choice": 0, "t": v["t"]}, dev)
            if code != 200:
                raise RuntimeError(f"{week + 1}주 {code}")
            v = r["view"]
        code, _ = call("GET", f"/v1/runs/{rid}/final", None, dev)
        if code != 200:
            raise RuntimeError(f"결산 {code}")
        with lock:
            done += 1
    except Exception as e:  # noqa: BLE001
        with lock:
            errs.append(f"{i}: {e}")


t0 = time.perf_counter()
ths = [threading.Thread(target=user, args=(i,)) for i in range(N)]
[t.start() for t in ths]
[t.join() for t in ths]
wall = time.perf_counter() - t0
lat.sort()
q = lambda p: lat[min(len(lat) - 1, int(len(lat) * p))]
print(json.dumps({"users": N, "finished": done, "requests": len(lat), "errors": len(errs), "wallSec": round(wall, 1),
                  "p50": round(statistics.median(lat), 2), "p95": round(q(0.95), 2), "max": round(lat[-1], 2),
                  "rps": round(len(lat) / wall, 1), "sample": errs[:3]}, ensure_ascii=False))
