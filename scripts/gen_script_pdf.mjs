// 휴대폰으로 보는 발표 대본을 발표 자료의 NOTES(apps/web/public/final/final.js)로 두 가지로 만든다.
//   node scripts/gen_script_pdf.mjs
//   ① /final/script.html — 휴대폰 웹 페이지. 여는 순간 시계가 돌고, 지금 몇 장 차례인지 알려 준다(화면 꺼짐 방지)
//   ② docs/발표대본_모바일.pdf (= /final/script.pdf) — 인쇄·오프라인용
// 예상 질문은 넣지 않는다(발표자 화면의 Q 와 docs/final-script.md 에 있다). 맨 끝에 시연 순서 메모.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const js = readFileSync(join(root, "apps/web/public/final/final.js"), "utf8");
const grab = (name) => {
  const i = js.indexOf(`const ${name} = [`);
  let depth = 0;
  for (let j = js.indexOf("[", i); j < js.length; j++) {
    if (js[j] === "[") depth++;
    if (js[j] === "]" && --depth === 0) return Function(`return ${js.slice(js.indexOf("[", i), j + 1)}`)();
  }
  throw new Error(`${name} 를 못 찾음`);
};
const NOTES = grab("NOTES");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const dur = (s) => (s >= 60 ? `약 ${Math.floor(s / 60)}분${s % 60 ? ` ${String(s % 60).padStart(2, "0")}초` : ""}` : `약 ${s}초`);
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
// [대괄호] = 동작 지시(말하지 않는다) → 파란 기울임
const say = (s) => esc(s).replace(/\[([^\]]*)\]/g, '<i class="act">[$1]</i>');

const total = NOTES.reduce((a, n) => a + n.sec, 0);
const demo = NOTES.find((n) => n.id === "demo")?.sec ?? 0;
let t = 0;
const toc = NOTES.map((n, i) => {
  const from = t;
  t += n.sec;
  return `<li><em>${i + 1}</em><b>${esc(n.title)}</b><span>${dur(n.sec)}<small>${mmss(from)}</small></span></li>`;
}).join("");

const pages = NOTES.map((n, i) => {
  const segs = n.segs.map((s, k) => {
    const m = s.match(/^\[클릭(?::\s*([^\]]*))?\]\s*/);
    const body = m ? s.slice(m[0].length) : s;
    const chip = k ? `<div class="click"><span>클릭 ▸ ${k}${m?.[1] ? ` · ${esc(m[1])}` : ""}</span></div>` : "";
    return `${chip}<p>${say(body)}</p>`;
  }).join("");
  return `<section><header><em>${i + 1}</em><div><h2>${esc(n.title)}</h2><small>${dur(n.sec)}</small></div></header>${segs}</section>`;
}).join("");

// 시연 순서 메모(발표자가 직접 정한 것 — 17장 대본과 같은 흐름을 휴대폰 화면 단위로)
const DEMO = [
  ["첫 주 휴대폰: 게임 진행", 35, ["'100만 원 사기' → '첫 주 결과 보기' → '2주차로'"], ["로그인 없이 바로 시작합니다. 매주 질문에 버튼 하나로 답하면, 그 주의 실제 가격으로 결과가 나옵니다."]],
  ["같은 휴대폰: 박사 질문 3개", 65, ["질문 카드의 영상 줄 → 맨 아래로 내리기 → 질문 버튼을 위에서부터 하나씩. 답이 나온 걸 보고 다음 버튼을 누른다."],
    ["왜 요즘 화제야? → \"그때까지 나온 영상만 찾아 출처를 달아 답합니다.\"", "다음 주에 오를까? → \"앞날은 모른다고 합니다.\"", "진짜 이름이 뭐야? → \"이름은 알려 주지 않습니다.\""]],
  ["정체 공개 휴대폰", 40, ["'마지막 주 마감' → '결산 보기' → '정체 공개하기'"], ["박사가 끝까지 안 알려 준 이름을 공개하겠습니다. 이 회사들이었습니다."]],
  ["내 방 휴대폰", 25, ["피아노"], ["게임을 끝내면 별을 받고, 별로 방을 꾸밉니다. 지금은 발표용이라 전부 열려 있습니다."]],
  ["랭킹 휴대폰", 15, ["없음"], ["오늘의 시드는 모두 같은 시장이라 순위를 비교할 수 있습니다. 시연은 여기까지입니다."]],
];
const demoTotal = DEMO.reduce((a, d) => a + d[1], 0);
const demoHtml = DEMO.map(([t, sec, tap, talk], i) =>
  `<div class="dm"><h3><em>${i + 1}</em>${esc(t)}<small>${sec}초</small></h3><p class="tap"><b>누르기</b>${tap.map(esc).join("<br>")}</p><p class="talk"><b>말하기</b>${talk.map(esc).join("<br>")}</p></div>`).join("");

const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>타임슬립 개미 발표 대본(모바일)</title><style>
@page { size: 100mm 211mm; margin: 9mm 9mm 10mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif; color: #111; font-size: 11.5pt; line-height: 1.78; word-break: keep-all; -webkit-print-color-adjust: exact; }
h1 { font-size: 17pt; margin: 0 0 3pt; letter-spacing: -.02em; }
.sub { margin: 0 0 14pt; font-size: 9.5pt; color: #555; line-height: 1.5; }
ol.toc { list-style: none; margin: 0; padding: 0; }
ol.toc li { display: flex; align-items: baseline; gap: 8pt; padding: 6.2pt 0; border-bottom: .6pt solid #ddd; font-size: 10.5pt; line-height: 1.35; }
ol.toc em { font-style: normal; font-weight: 800; width: 15pt; flex: none; }
ol.toc b { font-weight: 600; flex: 1; }
ol.toc span { color: #555; font-size: 8.8pt; white-space: nowrap; text-align: right; }
ol.toc small { display: inline-block; width: 26pt; color: #999; font-size: 8pt; }
.tip { margin-top: 12pt; font-size: 9pt; color: #555; line-height: 1.6; }
section { break-before: page; }
section header { display: flex; align-items: flex-start; gap: 8pt; padding-bottom: 8pt; margin-bottom: 12pt; border-bottom: 1.6pt solid #111; }
section header em { font-style: normal; font-size: 27pt; font-weight: 800; line-height: 1; }
section h2 { margin: 6pt 0 1pt; font-size: 12.5pt; line-height: 1.3; }
section header small { color: #666; font-size: 9pt; }
p { margin: 0 0 4pt; }
.act { color: #1f5fd0; font-size: 10pt; }
.click { display: flex; align-items: center; gap: 6pt; margin: 9pt 0 8pt; break-after: avoid; }
.click::before, .click::after { content: ""; flex: 1; height: .6pt; background: #b9cdf0; }
.click span { font-size: 8.6pt; font-weight: 700; color: #1f5fd0; background: #e9f0fd; border-radius: 99pt; padding: 1pt 8pt; line-height: 1.6; }
.dm { break-inside: avoid; padding: 8pt 0 10pt; border-bottom: .6pt solid #ddd; }
.dm h3 { margin: 0 0 4pt; font-size: 11pt; line-height: 1.45; }
.dm h3 em { font-style: normal; color: #1f5fd0; margin-right: 5pt; }
.dm h3 small { font-weight: 600; color: #666; margin-left: 6pt; font-size: 9pt; }
.dm p { font-size: 10.2pt; line-height: 1.6; margin: 0 0 3pt; }
.dm p b { display: inline-block; font-size: 8.6pt; color: #fff; background: #1f5fd0; border-radius: 4pt; padding: 0 5pt; margin-right: 6pt; }
.dm p.talk b { background: #111; }
</style>
<h1>타임슬립 개미 발표대본 · 1–${NOTES.length}장</h1>
<p class="sub">2조 · 말 ${dur(total - demo)} + 시연 ${dur(demo)} · 질의응답 5분<br>파란 글씨 [ ]는 동작 지시라 말하지 않는다.</p>
<ol class="toc">${toc}</ol>
<p class="tip">발표용 주소(별 무한): foresight-rho-teal.vercel.app/?stars=max<br>시간이 모자라면 5 · 11 · 12장을 첫 문장만, 시연은 랭킹을 건너뛴다.<br>맨 끝에 시연 순서 메모.</p>
${pages}
<section><header><em>▶</em><div><h2>시연 순서 메모</h2><small>휴대폰 화면별 · ${dur(demoTotal)}</small></div></header>${demoHtml}</section>
</html>`;

const dir = mkdtempSync(join(tmpdir(), "script-pdf-"));
const src = join(dir, "script.html");
writeFileSync(src, html);
const out = join(root, "docs/발표대본_모바일.pdf");
const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
execFileSync(chrome, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${out}`, `file://${src}`], { stdio: "ignore" });
copyFileSync(out, join(root, "apps/web/public/final/script.pdf")); // 휴대폰에서 주소로 열기: /final/script.pdf
console.log(`대본 PDF ${NOTES.length}장 · 말 ${mmss(total - demo)} + 시연 ${mmss(demo)} → docs/발표대본_모바일.pdf`);

// ── ② 휴대폰 웹 페이지: 여는 순간 시계가 돈다 ──
let acc = 0;
const plan = NOTES.map((n, i) => { const o = { i, from: acc, to: acc + n.sec, title: n.title }; acc += n.sec; return o; });
const wpages = NOTES.map((n, i) => {
  const segs = n.segs.map((s, k) => {
    const m = s.match(/^\[클릭(?::\s*([^\]]*))?\]\s*/);
    const body = m ? s.slice(m[0].length) : s;
    const chip = k ? `<div class="click"><span>클릭 ▸ ${k}${m?.[1] ? ` · ${esc(m[1])}` : ""}</span></div>` : "";
    return `${chip}<p>${say(body)}</p>`;
  }).join("");
  const p = plan[i];
  return `<section id="s${i + 1}" data-from="${p.from}" data-to="${p.to}"><header><em>${i + 1}</em><div><h2>${esc(n.title)}</h2><small>${dur(n.sec)} · <span class="when">${mmss(p.from)} ~ ${mmss(p.to)}</span></small></div></header>${segs}</section>`;
}).join("");
const wtoc = plan.map((p) => `<li data-i="${p.i + 1}"><a href="#s${p.i + 1}"><em>${p.i + 1}</em><b>${esc(p.title)}</b><span>${mmss(p.from)}</span></a></li>`).join("");
const LIMIT = 20 * 60; // 시계 기준: 발표 + 질의응답 20분
const web = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#111"><meta name="robots" content="noindex">
<title>발표 대본 · 타임슬립 개미</title>
<link rel="stylesheet" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; scroll-padding-top: 84px; }
body { margin: 0; font-family: "Pretendard Variable", "Pretendard", -apple-system, "Apple SD Gothic Neo", sans-serif; color: #111; background: #fff; font-size: 19px; line-height: 1.75; word-break: keep-all; overflow-wrap: anywhere; }
main { max-width: 640px; margin: 0 auto; padding: 0 18px calc(40vh + env(safe-area-inset-bottom)); }
.bar { position: sticky; top: 0; z-index: 9; background: #111; color: #fff; padding: calc(8px + env(safe-area-inset-top)) 14px 8px; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 12px; }
.clock { font: 800 34px/1 "Pretendard Variable", sans-serif; font-variant-numeric: tabular-nums; background: none; border: 0; color: inherit; padding: 0; letter-spacing: -.02em; }
.bar.paused .clock { color: #ffd43b; }
.bar.over .clock { color: #ff8787; }
.now { min-width: 0; font-size: 14px; line-height: 1.35; }
.now b { display: block; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.now span { color: #aaa; font-variant-numeric: tabular-nums; }
.now .ahead { color: #8ce99a; } .now .behind { color: #ffa8a8; }
.btns { display: flex; gap: 6px; }
.btns button { min-width: 44px; height: 40px; border-radius: 10px; border: 1px solid #444; background: #222; color: #fff; font-size: 20px; font-weight: 700; }
.btns button.arm { background: #c92a2a; border-color: #c92a2a; }
.prog { position: sticky; top: calc(58px + env(safe-area-inset-top)); z-index: 8; height: 4px; background: #eee; }
.prog i { display: block; height: 100%; width: 0; background: #1f5fd0; transition: width .5s; }
h1 { font-size: 24px; margin: 22px 0 2px; letter-spacing: -.02em; }
.sub { margin: 0 0 14px; font-size: 15px; color: #555; line-height: 1.55; }
ol.toc { list-style: none; margin: 0 0 10px; padding: 0; }
ol.toc a { display: flex; align-items: baseline; gap: 10px; padding: 9px 2px; border-bottom: 1px solid #e5e5e5; font-size: 16px; line-height: 1.35; color: inherit; text-decoration: none; }
ol.toc em { font-style: normal; font-weight: 800; width: 22px; flex: none; }
ol.toc b { font-weight: 600; flex: 1; }
ol.toc span { color: #888; font-size: 14px; font-variant-numeric: tabular-nums; }
ol.toc li.on a { background: #e9f0fd; }
.tip { font-size: 14px; color: #666; line-height: 1.6; margin: 0 0 8px; }
section { padding: 26px 0 8px; border-top: 8px solid #f1f3f5; margin: 0 -18px; padding-left: 18px; padding-right: 18px; }
section.on { background: #f5f9ff; }
section header { display: flex; align-items: flex-start; gap: 12px; padding-bottom: 10px; margin-bottom: 14px; border-bottom: 2px solid #111; }
section header em { font-style: normal; font-size: 40px; font-weight: 800; line-height: 1; }
section h2 { margin: 4px 0 2px; font-size: 20px; line-height: 1.3; }
section header small { color: #666; font-size: 14px; font-variant-numeric: tabular-nums; }
section.on .when { color: #1f5fd0; font-weight: 700; }
p { margin: 0 0 6px; }
.act { color: #1f5fd0; font-size: 16px; }
.click { display: flex; align-items: center; gap: 8px; margin: 14px 0 10px; }
.click::before, .click::after { content: ""; flex: 1; height: 1px; background: #b9cdf0; }
.click span { font-size: 14px; font-weight: 700; color: #1f5fd0; background: #e9f0fd; border-radius: 99px; padding: 2px 12px; }
.dm { padding: 12px 0 14px; border-bottom: 1px solid #e5e5e5; }
.dm h3 { margin: 0 0 6px; font-size: 18px; line-height: 1.4; }
.dm h3 em { font-style: normal; color: #1f5fd0; margin-right: 6px; }
.dm h3 small { font-weight: 600; color: #666; margin-left: 6px; font-size: 14px; }
.dm p { font-size: 17px; line-height: 1.6; margin: 0 0 6px; }
.dm p b { display: inline-block; font-size: 13px; color: #fff; background: #1f5fd0; border-radius: 6px; padding: 0 7px; margin-right: 8px; vertical-align: 2px; }
.dm p.talk b { background: #111; }
.jump { position: fixed; right: 14px; bottom: calc(16px + env(safe-area-inset-bottom)); z-index: 9; border: 0; border-radius: 99px; background: #1f5fd0; color: #fff; font: 700 15px/1 inherit; padding: 13px 16px; box-shadow: 0 6px 18px rgba(0,0,0,.25); }
</style></head><body>
<div class="bar" id="bar">
  <button class="clock" id="clock" aria-label="경과 시간 (누르면 멈춤·계속)">0:00</button>
  <div class="now" id="now"><b>1. ${esc(plan[0].title)}</b><span>계획 0:00 ~ ${mmss(plan[0].to)}</span></div>
  <div class="btns"><button id="reset" aria-label="처음부터">↺</button></div>
</div>
<div class="prog"><i id="prog"></i></div>
<main>
<h1>타임슬립 개미 발표 대본</h1>
<p class="sub">2조 · 말 ${dur(total - demo)} + 시연 ${dur(demo)} = ${mmss(total)} · 질의응답까지 ${mmss(LIMIT)}<br>이 페이지를 연 순간부터 시계가 돈다. 시계를 누르면 멈춤·계속, ↺ 를 두 번 누르면 0초부터. 파란 글씨 [ ]는 말하지 않는다.</p>
<ol class="toc" id="toc">${wtoc}<li><a href="#demoplan"><em>▶</em><b>시연 순서 메모</b><span>${mmss(total - demo - NOTES.at(-1).sec)}</span></a></li></ol>
<p class="tip">발표용 주소(별 무한): foresight-rho-teal.vercel.app/?stars=max · 시간이 모자라면 5 · 11 · 12장은 첫 문장만, 시연은 랭킹을 건너뛴다.</p>
${wpages}
<section id="demoplan"><header><em>▶</em><div><h2>시연 순서 메모</h2><small>17장 · 휴대폰 화면별 · ${dur(demoTotal)}</small></div></header>${demoHtml}</section>
</main>
<button class="jump" id="jump">지금 장으로 ↓</button>
<script>
(() => {
  const PLAN = ${JSON.stringify([...plan.map((p) => [p.from, p.to, p.title]), [total, LIMIT, "질의응답"]])}, TOTAL = ${LIMIT};
  const K = "script-clock-v1";
  // 같은 탭에서 새로 고쳐도 시계는 이어진다(탭을 새로 열면 0초부터)
  let st = JSON.parse(sessionStorage.getItem(K) || "null") || { start: Date.now(), paused: null };
  const save = () => sessionStorage.setItem(K, JSON.stringify(st));
  save();
  const $ = (id) => document.getElementById(id);
  const mmss = (s) => (s < 0 ? "-" : "") + Math.floor(Math.abs(s) / 60) + ":" + String(Math.floor(Math.abs(s) % 60)).padStart(2, "0");
  const secs = document.querySelectorAll("section[data-from]"), toc = document.querySelectorAll("#toc li[data-i]");
  let cur = -1;
  const el = () => ((st.paused ?? Date.now()) - st.start) / 1000;
  function tick() {
    const t = el();
    $("clock").textContent = mmss(t);
    $("bar").classList.toggle("paused", st.paused != null);
    $("bar").classList.toggle("over", t > TOTAL);
    $("prog").style.width = Math.min(100, (t / TOTAL) * 100) + "%";
    let i = PLAN.findIndex(([a, b]) => t < b); if (i < 0) i = PLAN.length - 1;
    const [a, b, title] = PLAN[i];
    $("now").innerHTML = "<b>" + (i < PLAN.length - 1 ? i + 1 + ". " : "") + title + "</b><span>계획 " + mmss(a) + " ~ " + mmss(b) + (t > TOTAL ? " · <span class=behind>" + mmss(t - TOTAL) + " 초과</span>" : " · 남은 " + mmss(TOTAL - t)) + "</span>";
    if (i !== cur) {
      cur = i;
      secs.forEach((s, k) => s.classList.toggle("on", k === i));
      toc.forEach((s, k) => s.classList.toggle("on", k === i));
    }
  }
  $("clock").onclick = () => {
    if (st.paused != null) { st.start += Date.now() - st.paused; st.paused = null; } else st.paused = Date.now();
    save(); tick();
  };
  let armed = 0;
  $("reset").onclick = (e) => {
    const b = e.currentTarget;
    if (Date.now() - armed < 2500) { st = { start: Date.now(), paused: null }; save(); armed = 0; b.classList.remove("arm"); b.textContent = "↺"; tick(); return; }
    armed = Date.now(); b.classList.add("arm"); b.textContent = "0초?";
    setTimeout(() => { if (armed && Date.now() - armed >= 2500) { armed = 0; b.classList.remove("arm"); b.textContent = "↺"; } }, 2600);
  };
  $("jump").onclick = () => secs[Math.max(0, cur)].scrollIntoView({ behavior: "smooth", block: "start" });
  // 화면 꺼짐 방지(지원하는 브라우저만)
  let lock = null;
  const wake = async () => { try { if ("wakeLock" in navigator && document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen"); } catch {} };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { wake(); tick(); } });
  wake();
  tick(); setInterval(tick, 500);
})();
</script>
</body></html>`;
writeFileSync(join(root, "apps/web/public/final/script.html"), web);
console.log(`휴대폰 대본 페이지 → apps/web/public/final/script.html (/final/script.html)`);
