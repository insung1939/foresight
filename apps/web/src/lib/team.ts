// 팀 페이지(#/team)에 들어갈 정보 중 코드로 알 수 없는 것. 발표 전에 채운다.
// 비어 있으면 화면에 '배포 후 추가' 처럼 표시된다.

export const TEAM = {
  name: "2조",
  course: "KAIST 디지털금융MBA · 금융빅데이터분석실습 (선수: 클라우드컴퓨팅실습 hindsight)",
  // hindsight 와 같은 5조. 역할은 확정되면 role·did 에
  members: [
    { name: "김지환", role: "아이디어 · 시나리오", did: "주제 아이디어, 시나리오와 사건 피드백" },
    { name: "김현준", role: "사용성 테스트", did: "직접 플레이하고 어려운 점 피드백(쉬운 모드의 계기)" },
    { name: "오선호", role: "시장 · 경쟁 조사", did: "비슷한 서비스 비교, 차별점 피드백" },
    { name: "조인성", role: "기획 · 개발 · 발표", did: "기획, 화면·서버·데이터·AI 개발, 배포, 발표" },
    { name: "채재희", role: "발표 자료 검토", did: "발표 흐름과 문구 검토, 플레이 피드백" },
  ] as { name: string; role: string; did: string }[],
  links: {
    service: "https://foresight-rho-teal.vercel.app",
    github: "https://github.com/insung1939/foresight",
    swagger: "https://foresight-api-yda3.onrender.com/docs",
  },
};
