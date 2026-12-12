// 휴대폰으로 보는 발표 대본 PDF(docs/발표대본_모바일.pdf)를 발표 자료의 NOTES·QA(apps/web/public/final/final.js)로 만든다.
//   node scripts/gen_script_pdf.mjs
// 발표자 화면을 못 쓸 때 손에 들고 보는 용도: 휴대폰 화면 비율의 쪽, 장마다 새 쪽, [클릭]마다 구분선.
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
const QA = grab("QA");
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

const qa = QA.map(([q, a], i) => `<div class="qa"><h3><em>Q${i + 1}</em>${esc(q)}</h3><p>${esc(a)}</p></div>`).join("");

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
.qa { break-inside: avoid; padding: 8pt 0; border-bottom: .6pt solid #ddd; }
.qa h3 { margin: 0 0 3pt; font-size: 10.8pt; line-height: 1.45; }
.qa h3 em { font-style: normal; color: #1f5fd0; margin-right: 5pt; }
.qa p { font-size: 10pt; line-height: 1.65; color: #222; }
</style>
<h1>타임슬립 개미 발표대본 · 1–${NOTES.length}장</h1>
<p class="sub">2조 · 말 ${dur(total - demo)} + 시연 ${dur(demo)} · 질의응답 5분<br>파란 글씨 [ ]는 동작 지시라 말하지 않는다.</p>
<ol class="toc">${toc}</ol>
<p class="tip">발표용 주소(별 무한): foresight-rho-teal.vercel.app/?stars=max<br>시간이 모자라면 5 · 11 · 12장을 첫 문장만, 시연은 랭킹을 건너뛴다.</p>
${pages}
<section><header><em>Q</em><div><h2>예상 질문과 답</h2><small>${QA.length}개 · 질의응답 5분</small></div></header>${qa}</section>
</html>`;

const dir = mkdtempSync(join(tmpdir(), "script-pdf-"));
const src = join(dir, "script.html");
writeFileSync(src, html);
const out = join(root, "docs/발표대본_모바일.pdf");
const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
execFileSync(chrome, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${out}`, `file://${src}`], { stdio: "ignore" });
copyFileSync(out, join(root, "apps/web/public/final/script.pdf")); // 휴대폰에서 주소로 열기: /final/script.pdf
console.log(`대본 PDF ${NOTES.length}장 · 말 ${mmss(total - demo)} + 시연 ${mmss(demo)} → docs/발표대본_모바일.pdf`);
