// 내 방 가구: 모은 별(★) 개수만큼 열린다. 3D 방과 '내 방' 목록이 같은 표를 쓴다.
// 후기: '동전 산·펜트하우스는 뭐가 바뀐 건지 모르겠다' → 모든 가구에 '무엇이 생기는지' 한 줄(desc),
// 방 자체가 넓어지는 단계(확장 공사 → 펜트하우스 → 복층)는 눈에 띄게 다르게.
// 후기: '20개 다 모으면 별이 의미 없다' → 50개, 뒤로 갈수록 간격을 넓혀 ★170까지(한 판에 별 5~10개 → 오래 모으는 재미).
export interface Furniture {
  id: string;
  name: string;
  icon: string;
  stars: number; // 열리는 별 개수(누적)
  desc: string;
}

export const FURNITURE: Furniture[] = [
  { id: "rug", name: "포근한 러그", icon: "🟫", stars: 0, desc: "원목 바닥 위 손으로 짠 러그" },
  { id: "desk", name: "원목 책상과 의자", icon: "🪑", stars: 0, desc: "창가 쪽 작업 책상" },
  { id: "monitor", name: "주식 모니터", icon: "🖥️", stars: 1, desc: "빨간 차트가 켜진 모니터" },
  { id: "bed", name: "침대", icon: "🛏️", stars: 2, desc: "폭신한 이불과 베개" },
  { id: "plant", name: "몬스테라", icon: "🪴", stars: 3, desc: "구석에 큰 잎 화분" },
  { id: "clock", name: "벽시계", icon: "🕰️", stars: 4, desc: "지금 시각을 가리키는 진짜 시계" },
  { id: "lamp", name: "아치형 스탠드", icon: "💡", stars: 5, desc: "따뜻한 불빛이 방을 밝혀요" },
  { id: "piggy", name: "돼지 저금통", icon: "🐷", stars: 6, desc: "책상 위 분홍 저금통, 금화 한 닢" },
  { id: "sofa", name: "3인용 소파", icon: "🛋️", stars: 7, desc: "쿠션 세 개짜리 패브릭 소파" },
  { id: "turntable", name: "LP 턴테이블", icon: "🎶", stars: 8, desc: "판이 빙글빙글 도는 턴테이블과 스피커" },
  { id: "shelf", name: "투자 책장", icon: "📚", stars: 9, desc: "책이 빼곡한 벽 책장" },
  { id: "beanbag", name: "빈백", icon: "🟠", stars: 10, desc: "푹 꺼지는 주황 빈백" },
  { id: "window", name: "큰 창문", icon: "🪟", stars: 11, desc: "커튼 달린 창, 바깥 풍경이 보여요" },
  { id: "neon", name: "네온사인", icon: "🌈", stars: 12, desc: "책상 위 벽에 BUY LOW · SELL HIGH" },
  { id: "tv", name: "TV와 거실장", icon: "📺", stars: 13, desc: "벽 쪽 낮은 장 위 큰 TV" },
  { id: "guitar", name: "통기타", icon: "🎸", stars: 14, desc: "소파 옆 스탠드에 세운 기타" },
  { id: "table", name: "커피 테이블", icon: "☕", stars: 15, desc: "소파 앞 원목 테이블과 머그컵" },
  { id: "dual", name: "듀얼 모니터", icon: "🖥️", stars: 17, desc: "모니터가 두 대로" },
  { id: "aquarium", name: "대형 수족관", icon: "🐠", stars: 19, desc: "2.4m 수족관: 물고기 떼·엔젤피시·꼬마 범고래·해초·산호·기포" },
  { id: "wide", name: "확장 공사", icon: "📐", stars: 20, desc: "방이 1.5배 넓어져요" },
  { id: "gallery", name: "벽 갤러리", icon: "🖼️", stars: 22, desc: "벽에 거는 그림 세 점과 선반" },
  { id: "cabinet", name: "트로피 장식장", icon: "🏆", stars: 25, desc: "유리 장 속 트로피들" },
  { id: "safe", name: "금고", icon: "🔐", stars: 28, desc: "문이 열린 금고 속 금괴" },
  { id: "cat", name: "반려묘", icon: "🐈", stars: 31, desc: "방을 돌아다니는 고양이" },
  { id: "statue", name: "황금 개미상", icon: "🗽", stars: 35, desc: "조명을 받는 황금 개미 동상" },
  { id: "penthouse", name: "펜트하우스", icon: "🏙️", stars: 40, desc: "더 넓은 방, 대리석 바닥, 통유리 너머 밤의 도시 · 칠 수 있는 피아노 · 식탁" },
  { id: "bar", name: "홈바", icon: "🥂", stars: 43, desc: "불 켜진 술장과 대리석 카운터" },
  { id: "arcade", name: "레트로 오락기", icon: "🕹️", stars: 46, desc: "통유리 앞 보라색 오락기" },
  { id: "telescope", name: "망원경", icon: "🔭", stars: 49, desc: "도시 야경을 보는 황동 망원경" },
  { id: "massage", name: "안마의자", icon: "💆", stars: 52, desc: "멘탈 회복용 가죽 안마의자" },
  { id: "treadmill", name: "러닝머신", icon: "🏃", stars: 55, desc: "창밖을 보며 달리는 러닝머신" },
  { id: "firetable", name: "불멍 테이블", icon: "🔥", stars: 58, desc: "일렁이는 불꽃 테이블" },
  { id: "dog", name: "시바견", icon: "🐕", stars: 62, desc: "꼬리 흔들며 돌아다니는 강아지" },
  { id: "robot", name: "로봇청소기", icon: "🤖", stars: 66, desc: "바닥을 돌아다니며 청소" },
  { id: "ticker", name: "시세 전광판", icon: "📟", stars: 70, desc: "통유리 위로 흐르는 빨강·파랑 시세" },
  { id: "bull", name: "황금 황소상", icon: "🐂", stars: 75, desc: "상승장을 부르는 황금 황소" },
  { id: "duplex", name: "복층 공사", icon: "🏢", stars: 80, desc: "천장 6m, 나선 계단으로 오르는 2층 다락이 생겨요" },
  { id: "library", name: "2층 서재", icon: "📖", stars: 85, desc: "다락 벽 가득 책장과 사다리" },
  { id: "hammock", name: "해먹", icon: "🏝️", stars: 90, desc: "다락 구석에 걸린 해먹" },
  { id: "trading", name: "트레이딩 룸", icon: "💹", stars: 95, desc: "다락 모니터 여섯 대 + 게이밍 의자" },
  { id: "chandelier", name: "크리스털 샹들리에", icon: "✨", stars: 100, desc: "6m 천장에 매달린 샹들리에" },
  { id: "tree", name: "실내 나무", icon: "🌳", stars: 106, desc: "2층 높이까지 자란 큰 나무" },
  { id: "jacuzzi", name: "자쿠지", icon: "🛁", stars: 112, desc: "보글보글 거품 욕조와 고무 오리 · 누르면 개미가 들어가요" },
  { id: "drone", name: "드론", icon: "🚁", stars: 118, desc: "거실 위를 빙빙 나는 드론" },
  { id: "globe", name: "황금 지구본", icon: "🌍", stars: 124, desc: "다락에서 빙글 도는 지구본" },
  { id: "car", name: "슈퍼카", icon: "🏎️", stars: 130, desc: "거실 전시대 위 빨간 슈퍼카" },
  { id: "slide", name: "2층 미끄럼틀", icon: "🛝", stars: 138, desc: "다락에서 거실로 슈웅" },
  { id: "rocket", name: "로켓 모형", icon: "🚀", stars: 146, desc: "TO THE MOON 로켓" },
  { id: "tank", name: "원통 수족관", icon: "🐟", stars: 155, desc: "바닥부터 천장까지 물고기 기둥" },
  { id: "throne", name: "황금 왕좌", icon: "👑", stars: 170, desc: "다락 위 개미 왕국의 왕좌 — 마지막 가구" },
];

export const OUTFITS: { id: string; name: string; icon: string; stars: number }[] = [
  { id: "shades", name: "선글라스", icon: "🕶️", stars: 8 },
  { id: "crown", name: "왕관", icon: "👑", stars: 20 },
];

export const unlockedFurniture = (stars: number) => FURNITURE.filter((f) => f.stars <= stars).map((f) => f.id);
export const nextFurniture = (stars: number) => FURNITURE.find((f) => f.stars > stars) ?? null;
