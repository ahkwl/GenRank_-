// GEO 에이전시 타이쿤 픽셀 아트 소스 (pxl DSL)
// 빌드: node claude-pxl/bin/pxl.js build geo-tycoon/art/agency_art.px.js --out geo-tycoon/art/out

pal({
  k: "#0e1220", // 깊은 외곽선
  d: "#182036", // 어두운 벽/그림자
  b: "#232e4d", // 스튜디오 벽 기본
  B: "#2e3d63", // 벽 하이라이트/몰딩
  f: "#593e2e", // 바닥 목재 어두움
  F: "#75523b", // 바닥 목재 기본
  w: "#a87448", // 책상 목재 어두움
  W: "#d49b63", // 책상 목재 밝음
  p: "#f7ead2", // 크림 하이라이트/피부 밝음
  s: "#e6b893", // 피부 기본
  S: "#bf8966", // 피부 그림자
  h: "#3b2820", // 갈색 머리
  c: "#38bdf8", // AI 사이버 시안
  C: "#0284c7", // 시안 어두움
  g: "#34d399", // 네이버/시그널 민트
  G: "#059669", // 민트 어두움
  r: "#f43f5e", // 유튜브/위험 크림슨
  R: "#be123c", // 크림슨 어두움
  y: "#fbbf24", // 트로피 골드
  Y: "#d97706", // 골드 어두움
  u: "#a78bfa", // 보라/클로드 포인트
  n: "#0b1120", // 창문 야경 하늘
  N: "#1e3a5f", // 창문 빌딩 실루엣
  e: "#e2e8f0", // 흰색/셔츠
  E: "#94a3b8", // 회색 메탈
});

ramps("kdbB", "kfFwW", "kSsp", "kCce", "kGge", "kRrp", "kYyp");

// --- 캐릭터 스프라이트 (좌우 대칭 mx + 자동 외곽선) ---
sprite("staff_director", { mx: true, outline: "k" }, `
  ...hhhhh
  ..hhhhhh
  ..hsssss
  ..ssksps
  ..ssssss
  ..eeeeey
  .ddddddy
  .ddddddy
  .dddddey
  ..dddddd
  ..dd..dd
  ..kk..kk
`);

sprite("staff_blog", { mx: true, outline: "k" }, `
  ...ggggg
  ..ggGGgg
  ..hsssss
  ..ssksps
  ..ssssss
  ..eeeeee
  .gGggggg
  .gGgeegg
  .ggggggg
  ..dd..dd
  ..dd..dd
  ..kk..kk
`);

sprite("staff_video", { mx: true, outline: "k" }, `
  ...rrrrr
  ..rrRRrr
  ..hsssss
  ..ssksps
  ..ssssss
  ..dddddd
  .rRrrrrr
  .rRreerr
  .rrrrrrr
  ..dd..dd
  ..dd..dd
  ..kk..kk
`);

sprite("staff_seo", { mx: true, outline: "k" }, `
  ...ddddd
  ..dddddd
  ..hsssss
  ..scccss
  ..ssssss
  ..ccCCcc
  .cCccccc
  .cCceecc
  .ccccccc
  ..dd..dd
  ..dd..dd
  ..kk..kk
`);

// --- UI / 게임 오브젝트 아이콘 ---
sprite("icon_trophy", { mx: true, outline: "k" }, `
  ..yyyyyy
  .yYyyyyy
  .yYyypyy
  ..yYyyyy
  ...yyyyy
  ....yyyy
  ....yYyy
  ...yYyyy
  ..yyyyyy
  ..YYYYYY
`);

sprite("icon_alert", { mx: true, outline: "k" }, `
  ......rr
  .....rpr
  ....rrpr
  ....rrpr
  ...rrrpr
  ...rrrrr
  ..rrrrpr
  ..rrrrrr
  .RRRRRRR
`);

sprite("icon_packet", { mx: true, outline: "k" },
  `
  ..cc
  .cpp
  ccpp
  ccpc
  .ccc
  ..cc
  `,
  glow("cp", { r: 2, strength: 0.45 })
);

// --- 재사용 파트 (화분, 모니터, 책상) ---
sprite("_plant", { mx: true, outline: "k" }, `
  ...gg
  ..gGg
  .ggGg
  ..gGg
  ..wWw
  ..wWw
  ...ww
`);

sprite("_desk", { w: 42, h: 24, outline: "k" },
  // 노트북 화면 + 베이스
  rect(14, 1, 14, 6, "E"),
  rect(15, 2, 12, 4, "c"),
  rect(12, 7, 18, 1, "E"),
  // 커피 머그
  rect(33, 4, 4, 4, "e"),
  px(34, 3, "p"),
  // 책상 상판 + 다리
  rect(0, 8, 42, 5, "W"),
  rect(0, 13, 42, 3, "w"),
  rect(2, 16, 4, 8, "f"),
  rect(36, 16, 4, 8, "f")
);

// --- GEO 에이전시 오피스 디오라마 배경 (240x120) ---
scene("office_bg", { w: 240, h: 120, bg: "d" },
  layer("wall",
    rect(0, 0, 240, 62, "b"),
    hline(0, 58, 240, "B"),
    hline(0, 61, 240, "k"),
    // 왼쪽 야경 창문 (실루엣 빌딩 + 불빛)
    rect(10, 10, 54, 34, "k"),
    rect(12, 12, 50, 30, "n"),
    rect(14, 24, 10, 18, "N"),
    rect(26, 18, 12, 24, "N"),
    rect(40, 26, 9, 16, "N"),
    rect(51, 20, 9, 22, "N"),
    // 창문 불빛 점들
    px(17, 28, "y"), px(20, 32, "y"), px(29, 22, "c"), px(33, 28, "y"),
    px(43, 30, "y"), px(54, 25, "g"), px(56, 33, "y"),
    // 창틀
    vline(36, 12, 30, "B"),
    hline(12, 27, 50, "B"),
    // 상단 4개 AI 서버 모니터 프레임 (우측 벽면: GPT, 네이버, Gemini, Claude)
    // 모니터 1 (ChatGPT - 민트)
    rect(76, 10, 34, 24, "k"), rect(78, 12, 30, 20, "d"), hline(78, 12, 30, "g"),
    // 모니터 2 (네이버 AI - 라임/민트)
    rect(116, 10, 34, 24, "k"), rect(118, 12, 30, 20, "d"), hline(118, 12, 30, "g"),
    // 모니터 3 (Gemini - 시안)
    rect(156, 10, 34, 24, "k"), rect(158, 12, 30, 20, "d"), hline(158, 12, 30, "c"),
    // 모니터 4 (Claude - 골드)
    rect(196, 10, 34, 24, "k"), rect(198, 12, 30, 20, "d"), hline(198, 12, 30, "y"),
    // 모니터 아래 케이블 트레이
    hline(76, 38, 154, "d"),
    // 화이트보드/포스터
    rect(78, 42, 68, 13, "e"),
    box(78, 42, 68, 13, "k"),
    hline(82, 46, 26, "c"),
    hline(82, 50, 42, "g"),
    hline(118, 46, 22, "r")
  ),
  layer("floor",
    rect(0, 62, 240, 58, "F"),
    // 목재 바닥 판자 이음선 (구조적 라인)
    hline(0, 74, 240, "f"),
    hline(0, 88, 240, "f"),
    hline(0, 102, 240, "f"),
    hline(0, 116, 240, "f"),
    vline(48, 62, 12, "f"), vline(128, 62, 12, "f"), vline(204, 62, 12, "f"),
    vline(24, 74, 14, "f"), vline(96, 74, 14, "f"), vline(172, 74, 14, "f"),
    vline(64, 88, 14, "f"), vline(146, 88, 14, "f"), vline(218, 88, 14, "f"),
    vline(38, 102, 14, "f"), vline(114, 102, 14, "f"), vline(190, 102, 14, "f")
  ),
  layer("furniture",
    stamp("_plant", 6, 48),
    stamp("_plant", 224, 48),
    // 4개 에이전시 데스크 배치 (디렉터, 블로그, 유튜브, SEO)
    stamp("_desk", 14, 78),
    stamp("_desk", 72, 78),
    stamp("_desk", 130, 78),
    stamp("_desk", 188, 78)
  ),
  layer("desk_shadow", { shade: true },
    rect(16, 101, 40, 3, "k"),
    rect(74, 101, 40, 3, "k"),
    rect(132, 101, 40, 3, "k"),
    rect(190, 101, 40, 3, "k")
  ),
  layer("ambient_glow", { light: true },
    rect(78, 13, 30, 18, "g"),
    rect(118, 13, 30, 18, "g"),
    rect(158, 13, 30, 18, "c"),
    rect(198, 13, 30, 18, "y")
  )
);
