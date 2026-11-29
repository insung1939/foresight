// 기말 발표 대본 문서(docs/final-script.md)를 발표 자료의 NOTES·QA(apps/web/public/final/final.js)로 다시 만든다.
//   node scripts/gen_final_script.mjs
// 대본은 한 곳(final.js)만 고치고 이걸 돌리면 문서가 같아진다(머리말은 문서의 첫 '---' 앞을 그대로 둔다).
import { readFileSync, writeFileSync } from "node:fs";

const js = readFileSync(new URL("../apps/web/public/final/final.js", import.meta.url), "utf8");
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
const docPath = new URL("../docs/final-script.md", import.meta.url);
const old = readFileSync(docPath, "utf8");
const head = old.slice(0, old.indexOf("\n---\n") + 5);
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
let t = 0;
const body = NOTES.map((n, i) => {
  const from = t;
  t += n.sec;
  const segs = n.segs.map((s, k) => (k ? `**[→]** ${s}` : s)).join("\n\n");
  return `## ${i + 1}. ${n.title} (${n.sec}초 · ${mmss(from)}~${mmss(t)})\n\n${segs}\n`;
}).join("\n");
const qa = QA.map(([q, a], i) => `**Q${i + 1}. ${q}**\n${a}\n`).join("\n");
writeFileSync(docPath, `${head}\n${body}\n---\n\n## 예상 질문과 답\n\n${qa}`);
console.log(`대본 ${NOTES.length}장 · 합계 ${mmss(t)} · 질문 ${QA.length}개`);
