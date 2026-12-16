"""「타임슬립 개미」 API.

흐름: POST /v1/runs(새 판) → POST /v1/runs/{id}/turn × 8·12·24(한 주씩) → GET /v1/runs/{id}/final(결산·정체 공개)
규칙은 season.py, 화면은 보여주기만 한다. 다음 주 가격·진짜 이름·날짜는 턴을 제출하거나 판이 끝나야 나간다.
"""
from __future__ import annotations

import math
import re
import secrets
import statistics
import time
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session as S

from . import ai as ai_mod
from . import rag
from . import season as game
from .db import AiLog, ClientErr, Run, Session, init_db, now
from .ops import STARTED, OpsMiddleware, perf_summary
from .settings import ALLOWED_ORIGINS

KST = timezone(timedelta(hours=9))


@asynccontextmanager
async def lifespan(_app):
    init_db()
    game.pack.load()
    rag.index.load()
    yield


app = FastAPI(
    lifespan=lifespan,
    title="타임슬립 개미 API",
    version="2.0.0",
    description="실제 과거 시장 12주(또는 24주)를 다시 사는 투자 시뮬레이션. 데이터: hindsight(YouTube 언급·주가). AI: 범고래 박사(시점 제한 RAG) · 결산 코치 — Gemini, Supabase pgvector.",
)
app.add_middleware(GZipMiddleware, minimum_size=800)
app.add_middleware(OpsMiddleware)
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"])


def db():
    with Session() as s:
        yield s


# 견고함: DB 가 잠깐 끊겨도 500 대신 '잠시 뒤 다시'(503 + Retry-After). 화면은 이 응답을 받으면 자동으로 다시 시도한다
from sqlalchemy.exc import DBAPIError, OperationalError, TimeoutError as PoolTimeout  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402


@app.exception_handler(OperationalError)
@app.exception_handler(DBAPIError)
@app.exception_handler(PoolTimeout)  # 한꺼번에 몰려 연결이 모자랄 때도 500 대신 잠시 뒤 다시
async def db_down(_req: Request, _e: Exception):
    return JSONResponse({"detail": "저장소에 잠깐 연결이 안 돼요. 잠시 뒤 다시 해 주세요(진행은 저장돼 있어요)."}, status_code=503, headers={"Retry-After": "5"})


def today_kst() -> str:
    return datetime.now(KST).date().isoformat()


def get_run(s: S, rid: str) -> Run:
    r = s.get(Run, rid)
    if not r:
        raise HTTPException(404, "게임을 찾을 수 없어요")
    game.pack.relink(r.state)  # 데이터가 주간 갱신돼도 같은 종목을 가리키게
    return r


NICK_BAD = re.compile(r"(시발|씨발|병신|개새|좆|fuck|shit)", re.I)


def clean_nick(raw: str | None) -> str | None:
    if not raw:
        return None
    n = re.sub(r"[^0-9A-Za-z가-힣_ ]", "", raw).strip()[:12]
    if not n or NICK_BAD.search(n):
        return None
    return n


def out(r: Run, **extra) -> dict:
    return {"id": r.id, "mode": r.mode, "day": r.day, "nickname": r.nickname, "view": game.view(r.state), **extra}


# ---------------------------------------------------------------- 게임
class NewRun(BaseModel):
    mode: str = Field("daily", pattern="^(daily|free|practice)$", description="daily = 오늘의 시드(모두 같은 시장) · free = 무작위 · practice = 연습 시즌(8주·국내 6종목)")
    char: str = Field("office", pattern="^(office|student|whale|holder|trader|coin)$", description="내 개미(특성이 다르다)")
    markets: list[str] | None = Field(None, description="거래할 수 있는 시장(KRX·US·CRYPTO). 오늘의 시드는 무시하고 모두 연다")
    nickname: str | None = None
    weeks: int | None = Field(None, description="자유 플레이 기간(12 또는 24주, 기본 12). 다른 모드는 무시")


class Order(BaseModel):
    k: str = Field(..., pattern=r"^[0-9]{1,3}$", description="종목 번호(view.assets[].k)")
    q: int = Field(..., description="수량. 사면 +(공매도 종목이면 갚기), 팔면 −")
    s: bool = Field(False, description="공매도(q 는 −). 가진 게 없는 종목을 빌려서 판다")


class Turn(BaseModel):
    orders: list[Order] = Field(default_factory=list, max_length=20)
    choice: int | None = Field(None, description="이번 주 사건이 있으면 고른 선택지 번호")
    t: int | None = Field(None, ge=0, description="화면이 보고 있는 주차(view.t). 서버의 주차와 다르면 409 — 느린 응답 뒤 다시 눌러도 같은 주문이 두 번 처리되지 않는다")


class Nick(BaseModel):
    nickname: str


@app.post("/v1/client-error", tags=["상태"], summary="화면 오류 보고(신뢰성 지표). 메시지·경로만, 개인정보 없음", status_code=204)
async def client_error(request: Request, s: S = Depends(db)):
    raw = (await request.body())[:2000]
    try:
        import json as _json
        j = _json.loads(raw or b"{}")
    except ValueError:
        j = {}
    kind = str(j.get("kind") or "error")[:16]
    msg = re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "<email>", str(j.get("msg") or ""))[:300]  # 혹시 모를 개인정보 지우기
    path = str(j.get("path") or "")[:80]
    s.add(ClientErr(kind=kind, msg=msg, path=path))
    s.commit()


@app.get("/v1/health", tags=["상태"], summary="상태 점검: 서버·DB·시즌 팩·검색 색인·AI 가 살아 있는지와 데이터가 언제 것인지")
def health():
    t0 = time.perf_counter()
    try:
        with Session() as s:
            s.execute(select(1))
        db_ok = True
    except Exception:  # noqa: BLE001 — 점검은 실패해도 응답한다
        db_ok = False
    db_ms = round((time.perf_counter() - t0) * 1000, 1)
    p = game.pack.data if game.pack.ok else {}
    weeks = p.get("weeks") or []
    # 데이터가 3주 넘게 안 바뀌면 '오래됨'(주간 자동 갱신이 멈춘 신호 → uptime 점검이 알림). 게임은 계속 된다
    stale = bool(weeks) and (datetime.now(KST).date() - datetime.fromisoformat(weeks[-1]).date()).days > 21
    return {
        "stale": stale,
        "ok": bool(game.pack.ok and db_ok), "pack": game.pack.ok, "db": db_ok, "dbMs": db_ms,
        "ai": ai_mod.provider() or "off", "rag": rag.index.backend, "uptime": int(time.time() - STARTED),
        "data": {"builtAt": p.get("builtAt"), "lastWeek": weeks[-1] if weeks else None, "weeks": len(weeks)},
    }


@app.post("/v1/runs", tags=["게임"], summary="새 판 — 시장 구간·종목·코드네임·라이벌을 시드로 정한다")
def new_run(request: Request, body: NewRun | None = None, s: S = Depends(db)):
    body = body or NewRun()
    rid = secrets.token_urlsafe(12)
    day = today_kst() if body.mode == "daily" else None
    seed = f"daily:{day}" if day else f"{body.mode}:{rid}"
    markets = None if day else body.markets
    st = game.new_run(seed, markets, body.mode, body.char, nonce=rid, weeks=body.weeks)
    r = Run(id=rid, mode=body.mode, day=day, device=(request.headers.get("x-device") or "")[:40] or None,
            nickname=clean_nick(body.nickname), state=st, char=st["char"])
    s.add(r)
    s.commit()
    return out(r)


@app.get("/v1/runs/{rid}", tags=["게임"], summary="진행 상태(새로고침·이어하기)")
def get_state(rid: str, s: S = Depends(db)):
    r = get_run(s, rid)
    return out(r, final=game.final(r.state) if r.done else None)


@app.post("/v1/runs/{rid}/turn", tags=["게임"], summary="한 주 진행: 주문(+사건 선택) 제출 → 이번 주 결과와 다음 주 화면")
def turn(rid: str, body: Turn, s: S = Depends(db)):
    r = get_run(s, rid)
    st = dict(r.state)
    if body.t is not None and body.t != st["t"]:
        raise HTTPException(409, "이미 처리된 주예요. 화면을 새로 고칠게요")
    try:
        week = game.play_turn(st, [o.model_dump() for o in body.orders], body.choice)
    except game.GameError as e:
        raise HTTPException(409, str(e)) from e
    r.state = st
    r.turn = st["t"]
    r.updated_at = now()
    fin = _finish(s, r, st)
    s.commit()
    return out(r, week=week, final=fin)


def _finish(s: S, r: Run, st: dict) -> dict | None:
    """판이 끝났으면 결산을 계산해 분석용 열을 채운다(Supabase 에 쌓여 데이터 페이지 분석에 쓰인다)"""
    fin = None
    if st["done"] and not r.done:
        fin = game.final(st)
        r.done, r.ret, r.grade, r.title, r.finished_at = True, fin["ret"], fin["grade"], fin["title"]["name"], now()
        r.stars, r.fomo, r.trades = fin["stars"], st["traits"]["fomo"], st["traits"]["trades"]
        r.beat_yt = sum(1 for b in fin["board"] if b["who"] == "yt" and b["ret"] < fin["ret"])
        r.beat_ix = fin["ret"] > next(b["ret"] for b in fin["board"] if b["who"] == "index")
        if r.mode == "daily" and r.device:
            # 그날 그 기기가 '처음 진행한' 판만 순위에 오른다(끝까지 본 뒤 새 판으로 다시 도전해 미래를 알고 오르는 것 방지).
            # 한 주도 넘기지 않고 닫은 판은 아직 아무 미래도 못 봤으니 세지 않는다
            first_id = s.scalar(select(Run.id).where(Run.day == r.day, Run.device == r.device, Run.mode == "daily",
                                                     or_(Run.turn > 0, Run.id == r.id))
                                .order_by(Run.created_at, Run.id).limit(1))
            r.ranked = first_id == r.id
        # 기기 표식이 없는 판은 '첫 판'인지 알 수 없으므로 순위에 올리지 않는다
    return fin


class Pick(BaseModel):
    card: int = Field(..., ge=0, le=2)


@app.post("/v1/runs/{rid}/luck", tags=["게임"], summary="행운 카드: 시즌 시작에 뒤집힌 카드 3장 중 1장(운 요소)")
def luck(rid: str, body: Pick, s: S = Depends(db)):
    r = get_run(s, rid)
    st = dict(r.state)
    try:
        card = game.pick_luck(st, body.card)
    except game.GameError as e:
        raise HTTPException(409, str(e)) from e
    r.state, r.updated_at = st, now()
    s.commit()
    return out(r, card=card)


class RulesIn(BaseModel):
    rules: dict[str, bool] = Field(default_factory=dict, description="stop · take · dca · cap")


@app.post("/v1/runs/{rid}/rules", tags=["게임"], summary="전략 카드(자동 규칙) 켜고 끄기: 자동 손절·익절·적립식·몰빵 방지")
def rules(rid: str, body: RulesIn, s: S = Depends(db)):
    r = get_run(s, rid)
    st = dict(r.state)
    if st["done"]:
        raise HTTPException(409, "끝난 판이에요")
    game.set_rules(st, body.rules)
    r.state, r.updated_at = st, now()
    s.commit()
    return out(r)


@app.get("/v1/rules", tags=["게임"], summary="전략 카드·행운 카드·멘탈 구간 설명")
def rules_info():
    return {"rules": game.RULES, "luck": game.LUCK,
            "tiers": [game.mental_tier(x) | {"from": x} for x in (80, 50, 30, 0)]}


class Skip(BaseModel):
    weeks: int = Field(4, ge=1, le=8)
    t: int | None = Field(None, ge=0, description="화면이 보고 있는 주차. 서버의 주차와 다르면 409(느린 응답 뒤 다시 눌러 두 번 넘어가는 것 방지)")


@app.post("/v1/runs/{rid}/skip", tags=["게임"], summary="빨리 감기: 주문 없이 최대 n주(사건·패닉·끝에서 멈춤)")
def skip(rid: str, body: Skip, s: S = Depends(db)):
    r = get_run(s, rid)
    st = dict(r.state)
    if body.t is not None and body.t != st["t"]:
        raise HTTPException(409, "이미 처리된 주예요. 화면을 새로 고칠게요")
    try:
        weeks = game.play_weeks(st, body.weeks)
    except game.GameError as e:
        raise HTTPException(409, str(e)) from e
    if not weeks:
        raise HTTPException(409, "지금은 넘길 수 없어요(사건에 먼저 답해 주세요)")
    r.state, r.turn, r.updated_at = st, st["t"], now()
    fin = _finish(s, r, st)
    s.commit()
    return out(r, weeks=weeks, final=fin)


@app.get("/v1/chars", tags=["게임"], summary="고를 수 있는 내 개미와 특성")
def chars():
    return [{"id": k, "name": v["name"], "perk": v["perk"], "cash": v["cash"], "mental": v["mental"]} for k, v in game.CHARS.items()]


class Choice(BaseModel):
    choice: int = Field(..., ge=0, le=3)


@app.post("/v1/runs/{rid}/event", tags=["게임"], summary="이번 주 사건에 답하기(주문 전에) → 바뀐 화면과 자동 매매 내역")
def event(rid: str, body: Choice, s: S = Depends(db)):
    r = get_run(s, rid)
    st = dict(r.state)
    try:
        res = game.choose(st, body.choice)
    except game.GameError as e:
        raise HTTPException(409, str(e)) from e
    r.state = st
    r.updated_at = now()
    s.commit()
    return out(r, event=res)


@app.get("/v1/runs/{rid}/final", tags=["게임"], summary="결산: 순위·등급·칭호·코드네임 정체 공개·곡선")
def final(rid: str, s: S = Depends(db)):
    r = get_run(s, rid)
    try:
        return {"id": r.id, "nickname": r.nickname, "mode": r.mode, "day": r.day, **game.final(r.state),
                "place": _place(s, r)}
    except game.GameError as e:
        raise HTTPException(409, str(e)) from e


@app.post("/v1/runs/{rid}/nickname", tags=["랭킹"], summary="랭킹에 보일 이름")
def nickname(rid: str, body: Nick, s: S = Depends(db)):
    r = get_run(s, rid)
    n = clean_nick(body.nickname)
    if not n:
        raise HTTPException(422, "이름은 한글·영문·숫자 12자까지예요")
    r.nickname = n
    s.commit()
    return {"nickname": n}


# ---------------------------------------------------------------- AI 코치
def coach_summary(st: dict, fin: dict) -> dict:
    t = fin["title"]
    return {
        "기간(주)": fin["len"], "수익률(%)": round(fin["ret"] * 100, 1), "순위": f"{fin['rank']}/{fin['of']}", "등급": fin["grade"], "칭호": t["name"],
        "라이벌 수익률(%)": {b["name"]: round(b["ret"] * 100, 1) for b in fin["board"] if b["who"] != "me"},
        "거래 횟수": t["stats"]["trades"], "추격 매수 횟수": t["stats"]["fomo"], "패닉셀 횟수": t["stats"]["panic"],
        "평균 현금 비중(%)": round(t["stats"]["cashRatio"] * 100), "최대 종목 비중 평균(%)": round(t["stats"]["concentration"] * 100),
        "크게 잃고 판 횟수": t["stats"]["cut"], "크게 벌고 판 횟수": t["stats"]["take"],
        "최저 멘탈": min(fin["mental"] or [70]), "인생 이벤트 선택": [
            f"{game.EV[e]['title']}: {game.EV[e]['choices'][c]['label']}" for e, c in st["traits"]["events"]],
    }


def coach_fallback(fin: dict) -> dict:
    t = fin["title"]
    st = t["stats"]
    pts = [t["why"]]
    pts.append(f"거래 {st['trades']}번, 추격 매수 {st['fomo']}번이었어요." if st["fomo"] else f"거래 {st['trades']}번, 추격 매수는 없었어요.")
    pts.append("라이벌 유튜버보다 앞섰어요." if fin["rank"] == 1 else "유튜버 라이벌을 다 이기진 못했어요. 그들도 맞히는 건 절반 정도예요.")
    tip = "다음 판엔 화제 1위 종목을 사기 전에 한 주만 기다려 보세요." if st["fomo"] >= 2 else "다음 판엔 종목을 3개 이상 나눠 담아 보세요."
    return {"headline": f"{t['icon']} {t['name']}", "points": pts, "tip": tip, "source": "rule"}


@app.post("/v1/runs/{rid}/coach", tags=["AI"], summary="AI 코치: 내 거래 습관 세 줄 돌아보기(검증 통과한 답만, 실패하면 규칙 답)")
def coach(rid: str, s: S = Depends(db)):
    r = get_run(s, rid)
    if not r.done:
        raise HTTPException(409, "판을 끝내면 코치를 부를 수 있어요")
    if r.coach:
        return r.coach
    fin = game.final(r.state)
    summary = coach_summary(r.state, fin)
    s.commit()  # AI 를 기다리는 동안 DB 연결을 붙잡지 않는다(여럿이 동시에 물으면 연결이 모자라 게임까지 멈췄다)
    t0 = time.perf_counter()
    try:
        resp, chk, usage, _ = ai_mod.coach(summary)
        text = " ".join([resp.get("headline", ""), *resp.get("points", []), resp.get("tip", "")])
        ans = {**resp, "source": "ai", "model": usage.model or ai_mod.model_name(),
               # 화면에 '검증 통과'를 근거와 함께 보여 준다: 답 속 숫자 몇 개가 모두 내 기록에 있는 값인지, 몇 번째 시도에 통과했는지
               "verified": {"numbers": len(ai_mod._numbers(text)), "tries": _}}
        s.add(AiLog(run_id=rid, kind="coach", ok=True, checks={k: v for k, v in chk.items() if not k.startswith("_")},
                    answer=str(resp), latency_ms=usage.latency_ms, tokens_in=usage.tokens_in,
                    tokens_out=usage.tokens_out, model=ans["model"]))
    except (ai_mod.LLMUnavailable, ValueError) as e:
        ans = coach_fallback(fin)
        s.add(AiLog(run_id=rid, kind="coach", ok=False, checks={"error": type(e).__name__, "detail": str(e)[:200]},
                    latency_ms=int((time.perf_counter() - t0) * 1000), model=ai_mod.model_name()))
    r.coach = ans
    s.commit()
    return ans


# ---------------------------------------------------------------- 개미 비서(시점 제한 RAG)
class AskIn(BaseModel):
    question: str = Field(..., min_length=2, max_length=120)
    k: str | None = Field(None, description="지금 보고 있는 종목 번호(그 종목 자료를 먼저 찾는다)")


def _ago(n: int) -> str:
    return "지난주" if n <= 0 else f"{n + 1}주 전"


@app.post("/v1/runs/{rid}/ask", tags=["AI"], summary="범고래 박사(개미 비서): 지금까지 나온 유튜브 영상 제목만 찾아(pgvector) Gemini 가 출처와 함께 답한다. 시즌당 3번")
def ask(rid: str, body: AskIn, s: S = Depends(db)):
    r = get_run(s, rid)
    st = dict(r.state)
    if st["done"]:
        raise HTTPException(409, "끝난 판이에요")
    if st.get("asks", 0) >= game._ask_limit(st):
        raise HTTPException(409, f"이번 시즌 질문 {game._ask_limit(st)}번을 다 썼어요")
    if not rag.index.ready:
        raise HTTPException(503, "개미 비서가 아직 준비 중이에요")
    s.commit()  # AI 를 기다리는 동안 DB 연결을 붙잡지 않는다
    p = game.pack.load()
    wmax = st["s"] + st["t"] - 1
    pool = {a["i"]: str(k) for k, a in enumerate(st["assets"])}
    focus = st["assets"][int(body.k)]["i"] if body.k and body.k.isascii() and body.k.isdigit() and int(body.k) < len(st["assets"]) else None
    t0 = time.perf_counter()
    mode = "vector"
    try:
        qv, _ = rag.embed_query(body.question, rag.index.model)
    except Exception:
        qv = rag.keyword_vector(body.question)  # 임베딩 한도·장애 → 단어 겹침 → 그래도 없으면 최근 순
        mode = "keyword" if qv is not None else "recent"
    docs = rag.index.search(qv, list(pool), wmax, focus)
    cites = []
    for i, d in enumerate(docs, 1):
        code = st["assets"][int(pool[d["a"]])]["code"]
        txt = game._code_title(st, d["t"])
        kind = "공시" if d["k"] == "disc" else "유튜브"
        ch = game._ch_name(d["ch"]) if d["ch"] else ""
        meta = f"채널 {ch}" + (" · 낙관적 제목" if d["st"] == "b" else "") if d["k"] == "yt" else ""
        cites.append({"id": f"D{i}", "code": code, "k": pool[d["a"]], "kind": kind, "ago": _ago(wmax - d["w"]),
                      "text": txt, "ch": ch, "score": round(float(d["score"]), 3),
                      "_line": f"D{i} | 종목 {code} | {_ago(wmax - d['w'])} | {kind}{f' ({meta})' if meta else ''} | {txt}"})
    focus_code = st["assets"][int(body.k)]["code"] if focus is not None else None
    n_focus = sum(1 for c in cites if c["code"] == focus_code)
    context = (f"[지금 보고 있는 종목] {focus_code} — 이 종목 자료 {n_focus}건. 이 종목 자료가 없으면 그 사실을 먼저 말하고, 다른 종목 자료는 참고로만.\n"
               if focus_code else "") + "\n".join(c["_line"] for c in cites)
    # 진짜 이름: 이번 판 종목만이 아니라 모든 종목 이름을 막는다(사용자가 짐작한 이름을 되풀이해도 정답 힌트가 되므로)
    banned = sorted({a["name"] for a in p["assets"][:p["etf"]] if len(a["name"]) >= 2} | {"삼성", "하이닉스", "현대", "카카오", "네이버"}
                    # 영문 이름으로만 들어 있는 미국 종목·코인의 한글 이름 · 줄임말 · 티커
                    | {"엔비디아", "테슬라", "애플", "마이크로소프트", "구글", "알파벳", "아마존", "넷플릭스", "팔란티어", "브로드컴", "일라이", "릴리",
                       "비트코인", "이더리움", "리플", "솔라나", "도지", "삼전", "하닉", "엔솔", "현차",
                       "NVDA", "TSLA", "AAPL", "MSFT", "GOOGL", "AMZN", "NFLX", "PLTR", "BTC", "XRP"})
    ans: dict
    ok = False
    try:
        if not cites:
            raise ValueError("검색 결과 없음")
        resp, chk, usage, attempts = ai_mod.ask(body.question, context, {c["id"] for c in cites}, banned, focus_code if n_focus else None)
        used = [c for c in cites if c["id"] in set(resp.get("cites", []))]
        ans = {"answer": resp["answer"], "cites": used, "source": "ai", "model": usage.model or ai_mod.model_name()}
        ok = True
        row = AiLog(run_id=rid, kind="ask", question=body.question, ok=True, docs=len(cites), attempts=attempts,
                    checks={k: v for k, v in chk.items() if not k.startswith("_")}, answer=resp["answer"],
                    latency_ms=int((time.perf_counter() - t0) * 1000), tokens_in=usage.tokens_in, tokens_out=usage.tokens_out, model=ans["model"])
        s.add(row)
        s.commit()
        ans["logId"] = row.id
    except (ai_mod.LLMUnavailable, ValueError) as e:
        reason = getattr(e, "kind", "check") if isinstance(e, ai_mod.LLMUnavailable) else ("empty" if not cites else "check")
        msg = {"check": "AI 답이 검증(출처·숫자·권유·실명)을 통과하지 못해서, 찾은 자료만 보여드릴게요.",
               "quota": "AI 무료 사용량이 잠깐 찼어요. 찾은 자료만 보여드릴게요.",
               "busy": "AI가 바빠요. 찾은 자료만 보여드릴게요.", "timeout": "AI 답이 늦어져서, 찾은 자료만 보여드릴게요.",
               "empty": "지금까지 나온 자료에서 관련된 내용을 찾지 못했어요."}.get(reason, "AI에 연결하지 못해서, 찾은 자료만 보여드릴게요.")
        ans = {"answer": msg, "cites": cites[:3], "source": "search", "reason": reason}
        s.add(AiLog(run_id=rid, kind="ask", question=body.question, ok=False, docs=len(cites),
                    checks={"error": type(e).__name__, "detail": str(e)[:200]}, latency_ms=int((time.perf_counter() - t0) * 1000), model=ai_mod.model_name()))
    if ok:
        # 답을 기다리는 사이에 한 주가 지났을 수 있다 → 지금 저장된 판을 다시 읽어 질문 횟수만 올린다(옛 상태로 덮어쓰지 않게)
        s.refresh(r)
        game.pack.relink(r.state)
        st = dict(r.state)
        st["asks"] = st.get("asks", 0) + 1
        r.state = st
    s.commit()
    for c in ans["cites"]:
        c.pop("_line", None)
    return {**ans, "left": game._ask_limit(st) - st.get("asks", 0), "searched": len(cites), "backend": rag.index.backend, "searchMode": mode}


class Vote(BaseModel):
    vote: int = Field(..., ge=-1, le=1)


@app.post("/v1/ai/{log_id}/feedback", tags=["AI"], summary="AI 답변 평가(👍/👎)")
def ai_feedback(log_id: int, body: Vote, s: S = Depends(db)):
    row = s.get(AiLog, log_id)
    if not row:
        raise HTTPException(404, "기록이 없어요")
    row.feedback = body.vote
    s.commit()
    return {"ok": True}


# ---------------------------------------------------------------- 랭킹
def _place(s: S, r: Run) -> dict | None:
    if not (r.done and r.mode == "daily" and r.ranked):
        return None
    q = select(func.count()).select_from(Run).where(Run.day == r.day, Run.ranked.is_(True))
    total = s.scalar(q)
    better = s.scalar(q.where(Run.ret > r.ret))
    return {"rank": better + 1, "total": total, "top": round((better + 1) / total, 3)}


@app.get("/v1/leaderboard/days", tags=["랭킹"], summary="지난 날짜별 오늘의 시드(참여 수·1등) — 최근 30일")
def leaderboard_days(s: S = Depends(db)):
    rows = s.execute(select(Run.day, func.count(), func.max(Run.ret)).where(Run.ranked.is_(True), Run.day.is_not(None))
                     .group_by(Run.day).order_by(Run.day.desc()).limit(30)).all()
    out_ = []
    for day, n, best in rows:
        top = s.scalars(select(Run).where(Run.day == day, Run.ranked.is_(True)).order_by(Run.ret.desc()).limit(1)).first()
        out_.append({"day": day, "n": n, "best": best, "winner": (top.nickname or "익명 개미") if top else None,
                     "char": top.char if top else None})
    return {"days": out_, "today": today_kst()}


@app.get("/v1/leaderboard/all", tags=["랭킹"], summary="명예의 전당: 모든 날짜를 통틀어 상위 30")
def leaderboard_all(s: S = Depends(db)):
    rows = s.scalars(select(Run).where(Run.ranked.is_(True)).order_by(Run.ret.desc()).limit(30)).all()
    return {"rows": [{"rank": i + 1, "nickname": r.nickname or "익명 개미", "ret": r.ret, "grade": r.grade, "title": r.title,
                      "char": r.char, "day": r.day} for i, r in enumerate(rows)]}


class DayNick(BaseModel):
    day: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    nickname: str


@app.post("/v1/leaderboard/nickname", tags=["랭킹"], summary="순위에 오른 내 판(이 기기)의 이름 바꾸기 — 결산에서 저장을 놓쳤을 때")
def leaderboard_nickname(request: Request, body: DayNick, s: S = Depends(db)):
    device = (request.headers.get("x-device") or "")[:40]
    if not device:
        raise HTTPException(400, "기기 정보가 없어요")
    r = s.scalars(select(Run).where(Run.day == body.day, Run.ranked.is_(True), Run.device == device)).first()
    if not r:
        raise HTTPException(404, "이 기기로 그날 순위에 오른 판이 없어요")
    n = clean_nick(body.nickname)
    if not n:
        raise HTTPException(422, "이름은 한글·영문·숫자 12자까지예요")
    r.nickname = n
    s.commit()
    return {"nickname": n}


@app.get("/v1/leaderboard", tags=["랭킹"], summary="오늘의 시드 랭킹(기기당 첫 완주만)")
def leaderboard(request: Request, day: str | None = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"), s: S = Depends(db)):
    day = day or today_kst()
    device = (request.headers.get("x-device") or "")[:40]
    rows = s.scalars(select(Run).where(Run.day == day, Run.ranked.is_(True)).order_by(Run.ret.desc()).limit(50)).all()
    total = s.scalar(select(func.count()).select_from(Run).where(Run.day == day, Run.ranked.is_(True)))
    rets = s.scalars(select(Run.ret).where(Run.day == day, Run.ranked.is_(True))).all()
    yt_beat = None
    if rows:
        fin0 = game.final(rows[0].state)
        yt = [b["ret"] for b in fin0["board"] if b["who"] == "yt"]
        ix = next(b["ret"] for b in fin0["board"] if b["who"] == "index")
        yt_beat = {"youtubers": yt, "index": ix,
                   "beatAll": round(sum(1 for x in rets if x > max(yt + [ix])) / len(rets), 3)}
    return {
        "day": day, "total": total,
        "rows": [{"rank": 1 + sum(x.ret > r.ret for x in rows), "nickname": r.nickname or "익명 개미", "ret": r.ret, "grade": r.grade, "title": r.title, "char": r.char,
                  "me": bool(device) and r.device == device}  # 내 기기의 판이면 '나'로 표시(판 id 는 공개하지 않는다)
                 for r in rows],
        "median": round(statistics.median(rets), 5) if rets else None,
        "bench": yt_beat,
    }


# ---------------------------------------------------------------- 데이터·분석(데이터 페이지)
_analysis: dict | None = None


def analysis() -> dict:
    """시즌 팩으로 미리 계산하는 분석(서버 시작 뒤 한 번). 화제성은 다음 주 수익을 예측하나?"""
    global _analysis
    if _analysis:
        return _analysis
    p = game.pack.load()
    f0, n = p["feedFrom"], p["nweeks"]
    buckets = {"0건": [], "1~2건": [], "3~9건": [], "10건 이상": []}
    after_jump, after_drop, all_next = [], [], []
    for a in p["assets"]:
        c = a["close"]
        for w in range(f0, n - 1):
            nxt = c[w + 1] / c[w] - 1
            m = a["m"][w][0]
            key = "0건" if m == 0 else "1~2건" if m <= 2 else "3~9건" if m <= 9 else "10건 이상"
            buckets[key].append(nxt)
            all_next.append(nxt)
            prev = c[w] / c[w - 1] - 1
            if prev >= 0.15:
                after_jump.append(nxt)
            elif prev <= -0.15:
                after_drop.append(nxt)

    def summ(xs):
        return {"n": len(xs), "mean": round(statistics.fmean(xs), 5) if xs else None,
                "median": round(statistics.median(xs), 5) if xs else None,
                "win": round(sum(1 for x in xs if x > 0) / len(xs), 4) if xs else None}

    ix0, ix1 = p["index"][f0], p["index"][-1]
    ghosts = []
    for ch in p["channels"]:
        v = 1.0
        for w in range(f0 + 1, n):
            v *= 1 + ch["r"][w]
        ghosts.append({"name": ch["name"], "ret": round(v - 1, 4), "weeks": sum(1 for x in ch["n"][f0 + 1:] if x), "cat": ch.get("cat")})
    ghosts.sort(key=lambda g: -g["ret"])
    # 공개 분석에서는 채널을 익명(채널 A·B…)으로: 기계적으로 따라 산 가상 성적이 특정 채널 평가로 읽히지 않게
    order = sorted(ghosts, key=lambda g: g["name"])
    alias = {g["name"]: f"{'코인' if g['cat'] == 'crypto' else '주식'} 채널 {i + 1:02d}" for i, g in enumerate(order)}
    for g in ghosts:
        g["name"] = alias[g["name"]]
    kospi = round(ix1 / ix0 - 1, 4)
    hist = Counter()
    for g in ghosts:
        b = max(-100, min(300, math.floor(g["ret"] * 100 / 25) * 25))
        hist[b] += 1
    by_market = Counter(a["market"] for a in p["assets"])
    # 시장별로 따로: 주식 채널은 코스피와, 코인 채널은 비트코인 그냥 들고 있기와 비교한다(코인 채널을 코스피와 비교하면 불공정)
    g_stock = [g for g in ghosts if g["cat"] != "crypto"]
    g_coin = [g for g in ghosts if g["cat"] == "crypto"]
    btc_c = next((a["close"] for a in p["assets"] if a["id"] == "CRYPTO:KRW-BTC"), None)
    btc = round(btc_c[-1] / btc_c[f0] - 1, 4) if btc_c else None
    spx_i = (p.get("usEtf") or {}).get("SPX")
    spx_c = p["assets"][spx_i]["close"] if spx_i is not None else None
    spx = round(spx_c[-1] / spx_c[f0] - 1, 4) if spx_c else None
    hist_stock = Counter(max(-100, min(300, math.floor(g["ret"] * 100 / 25) * 25)) for g in g_stock)
    for b in hist:
        hist_stock.setdefault(b, 0)
    _analysis = {
        "hype": {k: summ(v) for k, v in buckets.items()}, "all": summ(all_next),
        "momentum": {"afterJump": summ(after_jump), "afterDrop": summ(after_drop)},
        "ghosts": {"kospi": kospi, "n": len(ghosts), "beat": sum(1 for g in ghosts if g["ret"] > kospi),
                   "top": ghosts[:5], "bottom": ghosts[-5:], "hist": sorted(hist.items()),
                   "stock": {"n": len(g_stock), "beat": sum(1 for g in g_stock if g["ret"] > kospi),
                             "plus": sum(1 for g in g_stock if g["ret"] > 0),
                             "spx": spx, "beatSpx": sum(1 for g in g_stock if spx is not None and g["ret"] > spx), "hist": sorted(hist_stock.items())},
                   "crypto": {"n": len(g_coin), "plus": sum(1 for g in g_coin if g["ret"] > 0), "btc": btc,
                              "beatBtc": sum(1 for g in g_coin if btc is not None and g["ret"] > btc)}},
        # 데이터 갱신 기록·원천 대조(종목 id 는 빼고 숫자만 — 코드네임 보호)
        "updates": {"history": p.get("history", [])[-12:], "verify": {k: (p.get("verify") or {}).get(k) for k in ("n", "ok", "rule")}},
        "pack": {"weeks": n, "playable": n - game.SEASON - f0 - 1, "from": p["weeks"][f0], "to": p["weeks"][-1],
                 "assets": dict(Counter(a["market"] for a in p["assets"][:p["etf"]])), "channels": len(p["channels"]), "builtAt": p["builtAt"]},
        "quality": {
            "channelsAll": p["source"]["channels"], "ghosts": len(p["channels"]),
            "ghostRule": "시즌 동안 '오른다' 언급이 있는 주가 8주 이상인 채널만 고스트로(언급이 드문 채널은 성적이 0%로 왜곡되므로)",
            "poolRule": "피드 시작 8주 전부터 마지막 주까지 주봉이 빠짐없이 있는 종목만(상장폐지·거래정지로 끊긴 종목 제외). 빈 주는 직전 종가로 채움",
            "weeksWithTitles": sum(1 for a in p["assets"][:p["etf"]] for t in a["titles"][f0:] if t),
            "assetWeeks": p["etf"] * (n - f0),
            "ragIndexed": len(rag.index.docs), "ragTotal": rag.index.total,
            "masking": "영상 제목: 종목명·별칭(대소문자 무시) → 코드네임, 다른 종목·그룹·사람·직함·가격·날짜·분기·영문 제품 코드·공장/단지 이름 → ○○. 테스트가 매 턴 진짜 이름·날짜 노출을 검사",
        },
        "source": p["source"],
    }
    return _analysis


# 점검·부하 시험으로 만든 판(기기 이름이 test- · deploy-check · dev-check 로 시작)은 플레이 통계에서 뺀다
REAL = or_(Run.device.is_(None), ~(Run.device.like("test-%") | Run.device.like("deploy-check%") | Run.device.like("dev-check%")))
_TEST_RUNS = select(Run.id).where(~REAL)


@app.get("/v1/meta", tags=["데이터"], summary="데이터 출처 규모·화제성 분석·유튜버 고스트 성적·플레이 통계·응답 속도")
def meta(s: S = Depends(db)):
    runs = s.scalar(select(func.count()).select_from(Run).where(REAL))
    done = s.scalar(select(func.count()).select_from(Run).where(Run.done.is_(True), REAL))
    rets = s.scalars(select(Run.ret).where(Run.done.is_(True), REAL)).all()
    grades = Counter(s.scalars(select(Run.grade).where(Run.done.is_(True), REAL)).all())
    titles = Counter(s.scalars(select(Run.title).where(Run.done.is_(True), REAL)).all())
    turns = Counter(s.scalars(select(Run.turn).where(REAL)).all())
    reach = [sum(c for t, c in turns.items() if t >= k) for k in (1, 3, 6, 9, 12)]
    coach_rows = s.execute(select(AiLog.ok, AiLog.latency_ms).where(AiLog.kind == "coach", AiLog.run_id.not_in(_TEST_RUNS))).all()
    ask_all = s.execute(select(AiLog.ok, AiLog.latency_ms, AiLog.attempts).where(AiLog.kind == "ask", AiLog.run_id.not_in(_TEST_RUNS)).order_by(AiLog.id.desc())).all()
    ask_rows = ask_all[:50]  # 최근 50번(최적화 전 기록과 섞이지 않게)
    fin_rows = s.execute(select(Run.ret, Run.fomo, Run.beat_yt, Run.beat_ix, Run.char, Run.trades)
                         .where(Run.done.is_(True), Run.fomo.is_not(None), Run.mode != "practice", REAL)).all()
    fomo_b: dict[str, list[float]] = {"0번": [], "1~2번": [], "3번 이상": []}
    by_char: dict[str, list[float]] = {}
    for ret, fomo, _, _, ch, _ in fin_rows:
        fomo_b["0번" if fomo == 0 else "1~2번" if fomo <= 2 else "3번 이상"].append(ret)
        by_char.setdefault(ch or "office", []).append(ret)
    players = {
        "n": len(fin_rows),
        "beatIndex": round(sum(1 for x in fin_rows if x[3]) / len(fin_rows), 3) if fin_rows else None,
        "beatYt": dict(Counter(x[2] for x in fin_rows)),
        "fomo": {k: {"n": len(v), "median": round(statistics.median(v), 4) if v else None} for k, v in fomo_b.items()},
        "chars": {k: {"n": len(v), "median": round(statistics.median(v), 4)} for k, v in by_char.items()},
    }
    return {
        **analysis(),
        "plays": {"runs": runs, "done": done, "median": round(statistics.median(rets), 5) if rets else None,
                  "grades": dict(grades), "titles": dict(titles.most_common(8)),
                  "funnel": [{"turn": k, "n": v} for k, v in zip((1, 3, 6, 9, 12), reach)]},
        "coach": {"n": len(coach_rows), "ok": sum(1 for o, _ in coach_rows if o),
                  "p50": statistics.median([m for _, m in coach_rows]) if coach_rows else None, "provider": ai_mod.provider() or "off"},
        "ask": {"n": len(ask_all), "recent": len(ask_rows), "ok": sum(1 for o, _, _ in ask_all if o), "retried": sum(1 for _, _, a in ask_rows if a > 1),
                "p50": statistics.median([m for _, m, _ in ask_rows]) if ask_rows else None},
        "rag": {"docs": len(rag.index.docs), "backend": rag.index.backend, "model": rag.index.model, "dim": rag.index.dim, "window": rag.WINDOW},
        "players": players,
        "perf": perf_summary(),
        "ux": _ux(s),
    }


def _ux(s: S) -> dict:
    """사용성·신뢰성 지표: 모드별 완주율·한 판 걸린 시간(중앙값)·지난 7일 화면 오류.
    진행 중일 수 있는 최근 1시간 판은 완주율 분모에서 뺀다."""
    cutoff = now() - timedelta(hours=1)
    rows = s.execute(select(Run.mode, Run.done, Run.created_at, Run.finished_at, Run.turn).where(Run.created_at < cutoff, REAL)).all()
    by: dict[str, dict] = {}
    for mode, done_, c, f, turn_ in rows:
        b = by.setdefault(mode or "free", {"n": 0, "done": 0, "started": 0, "mins": []})
        b["n"] += 1
        b["started"] += bool(turn_ or done_)  # 열기만 하고 한 주도 안 넘긴 판과, 하다가 그만둔 판은 고칠 곳이 다르다 → 나눠 센다
        if done_:
            b["done"] += 1
            if c and f:
                c2 = c if c.tzinfo else c.replace(tzinfo=timezone.utc)
                f2 = f if f.tzinfo else f.replace(tzinfo=timezone.utc)
                m = (f2 - c2).total_seconds() / 60
                if 0 < m < 180:  # 며칠 뒤 이어 한 판은 '걸린 시간'에서 뺀다
                    b["mins"].append(m)
    modes = {k: {"n": b["n"], "done": b["done"], "rate": round(b["done"] / b["n"], 3) if b["n"] else None,
                 "started": b["started"], "rateStarted": round(b["done"] / b["started"], 3) if b["started"] else None,
                 "minutes": round(statistics.median(b["mins"]), 1) if b["mins"] else None} for k, b in by.items()}
    week = now() - timedelta(days=7)
    errs = s.scalar(select(func.count()).select_from(ClientErr).where(ClientErr.at >= week)) or 0
    turns = s.scalar(select(func.coalesce(func.sum(Run.turn), 0)).where(Run.updated_at >= week, REAL)) or 0
    return {"modes": modes, "errors7d": errs, "turns7d": int(turns)}
