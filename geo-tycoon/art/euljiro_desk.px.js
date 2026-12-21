// 을지로 광고대행사 데스크 — 고밀도 픽셀 아트 (pxl DSL)
// 파랑/보라/네온 0% — 따뜻한 갱지·코르크·월넛 우드·주홍 결재도장·딥그린 팔레트

pal({
  k: "#1e1812", // 타자기 진먹 외곽선
  K: "#3b3026", // 따뜻한 다크 브라운 잉크
  w: "#f6eed9", // 밝은 갱지/종이
  W: "#e8dac0", // 종이 중간톤
  p: "#d4c2a1", // 종이 그림자/마닐라 폴더
  P: "#b89f78", // 마닐라 어두운 톤
  c: "#c89664", // 코르크보드 기본
  C: "#ab7849", // 코르크보드 음영
  l: "#dfb382", // 밝은 우드/코르크 하이라이트
  d: "#825231", // 월넛 책상 기본
  D: "#5c361e", // 월넛 책상 그림자
  x: "#3f2313", // 깊은 목재 음영
  r: "#d13f2e", // 주홍 결재 도장/빨간 전화기 밝음
  R: "#9e261b", // 주홍 어두움
  o: "#f2785c", // 주홍 하이라이트
  g: "#2f7351", // 딥 포레스트 그린
  G: "#1d4d35", // 딥 그린 어두움
  m: "#66a882", // 민트 포스트잇/하이라이트
  y: "#e3aa36", // 황동/브라스 골드
  Y: "#b0791c", // 황동 어두움
  h: "#f8d878", // 램프 전구/골드 하이라이트
  s: "#ecc09b", // 피부 기본
  S: "#c9926c", // 피부 음영
  f: "#fae0c3", // 피부 하이라이트
  u: "#e8d6b7", // 석고 벽 기본
  U: "#d6c19e", // 석고 벽 음영
  e: "#6d746e", // 금속/안경테 회색
  E: "#a3aba3", // 금속 하이라이트
});

ramps("kKDdl", "kPpw", "kRro", "kGgm", "kYyh", "kSsf", "kCUu");

// 1) 나무 손잡이 빨간 결재 도장 (32x34, 좌우 대칭)
sprite("stamp_wood", { mx: true, outline: "k" }, `
  ......llllll
  ....lllddddd
  ...llddddddD
  ...ldddddddD
  ....dddddddD
  .....ddddddD
  ......dddddD
  ......dddddD
  .....ldddddD
  .....ddddddd
  ....yyyyyyyy
  ...yyhhyyyyy
  ..llllllllll
  .llddddddddd
  .ddddddddddd
  .DDDDDDDDDDD
  .rrrrrrrrrrr
  .rrooorrrrrr
  .RRRRRRRRRRR
`);

// 2) 찍힌 결재 도장 자국 (46x22, 주홍 잉크)
sprite("ink_approved", { w: 46, h: 22 },
  box(1, 1, 44, 20, "r"),
  box(2, 2, 42, 18, "r"),
  box(5, 5, 36, 12, "R"),
  // 도장 중앙 그래픽 패턴 (별 + 줄무늬 인장)
  hline(8, 8, 30, "r"),
  hline(8, 13, 30, "r"),
  rect(20, 7, 6, 8, "r"),
  px(22, 9, "w"), px(23, 9, "w"), px(22, 12, "w"), px(23, 12, "w"),
  // 잉크 미세 마모 느낌 (의도적 빈 픽셀)
  px(4, 1, "_"), px(15, 2, "_"), px(39, 19, "_"), px(29, 20, "_")
);

// 3) 탁상 찢어 넘기는 달력 (36x38)
sprite("calendar_desk", { w: 36, h: 38, outline: "k" },
  // 뒤쪽 삼각 받침대
  poly([4, 6, 32, 6, 35, 36, 1, 36], "D"),
  // 앞면 종이 시트
  rect(3, 5, 30, 30, "w"),
  rect(3, 5, 30, 9, "r"),
  hline(3, 13, 30, "R"),
  // 상단 스프링 링 4개
  rect(7, 1, 3, 7, "E"), rect(8, 2, 1, 5, "e"),
  rect(14, 1, 3, 7, "E"), rect(15, 2, 1, 5, "e"),
  rect(21, 1, 3, 7, "E"), rect(22, 2, 1, 5, "e"),
  rect(28, 1, 3, 7, "E"), rect(29, 2, 1, 5, "e"),
  // 캘린더 격자/표시
  hline(7, 18, 22, "p"),
  hline(7, 24, 22, "p"),
  hline(7, 30, 16, "p"),
  // 오른쪽 하단 말린 종이 귀퉁이
  poly([25, 35, 33, 27, 33, 35], "D"),
  poly([25, 35, 33, 27, 25, 27], "p"),
  line(25, 27, 33, 27, "K"),
  line(25, 27, 25, 35, "K")
);

// 4) 을지로 사무실 빨간 탁상 전화기 (40x30)
sprite("phone_red", { mx: true, outline: "k" }, `
  ....oooooooooooo
  ..oorrrrrrrrrrrr
  .orrrrrrrrrrrrrr
  .rrrrRRRRRRRRrrr
  .rrrrR......Rrrr
  ..RRR..rrrrrrrrr
  ......rrrrrrrrrr
  .....orrrrrrrrrr
  ....orrrrrrrrrrr
  ...orrrrwwwwwwww
  ..orrrrwKwKwKwww
  ..rrrrrwwwwwwwww
  .orrrrrwKwKwKwww
  .rrrrrrrrrrrrrrr
  .RRRRRRRRRRRRRRR
  .kRRRRRRRRRRRRRR
`);

// 5) 에이전시 디렉터 초상화 (30x30, 따뜻한 셔츠 + 안경 + 포레스트 그린 타이)
sprite("portrait_director", { mx: true, outline: "k" }, `
  ....kkkkkkkkkkk
  ...kKKKKKKKKKKK
  ..kKKdKKKKKKKKK
  ..kKKKKKKKKKKKK
  ..kKffsssssssss
  ..kKffsssssssss
  ..kKfeeeeesssss
  ..kKfewwkefssss
  ..kKfeeeeesssss
  ..kKsssssssssss
  ...kssssSSsssss
  ...ksssssssssss
  ....kssSSssssss
  .....wwwwwwgggg
  ...wwwwwwwwgGgg
  ..wwwwwwwwwwggg
  .Wwwwwwwwwwwggg
  .WwwwwwwwwwwgGg
  .Wwwwwwwwwwwggg
  .WWWWwwwwwwwggg
`);

// 6) 클라이언트 대표 초상화 — 만족/신뢰 (30x30)
sprite("portrait_client_ok", { mx: true, outline: "k" }, `
  ....eeeeeeeeeee
  ...eEEEEEEEEEEE
  ..eEEeeeeeeeeee
  ..eEffsssssssss
  ..eEffsssssssss
  ..eEfskksssssss
  ..eEfssssssssss
  ..eEfssssssSsss
  ...esssssssSsss
  ...ssssssskssss
  ....ssssssskkkk
  ....wwwwwwwrrrr
  ..KKKKKKKKKrRrr
  .KKKKKKKKKKrrrr
  .KddddKKKKKrrrr
  .KddddKKKKKrRrr
  .KddddKKKKKrrrr
  .KKKKKKKKKKrrrr
`);

// 7) 클라이언트 대표 초상화 — 위기/분노 (30x30)
sprite("portrait_client_warn", { mx: true, outline: "k" }, `
  ....eeeeeeeeeee
  ...eEEEEEEEEEEE
  ..eEEeeeeeeeeee
  ..eEffoorrrrrrr
  ..eEffskkssssss
  ..eEfsskkssssss
  ..eEfsSSsssssss
  ..eEfssssssssss
  ...sssssssskkkk
  ...ssssssskssss
  ....sssssssssss
  ....wwwwwwwrrrr
  ..KKKKKKKKKrRrr
  .KKKKKKKKKKrrrr
  .KddddKKKKKrrrr
  .KddddKKKKKrRrr
  .KddddKKKKKrrrr
  .KKKKKKKKKKrrrr
`);

// 8) S등급 황금 왁스 인장 (32x34)
sprite("seal_gold", { mx: true, outline: "k" }, `
  .....yyyyyyyyy
  ...yyhhyyyyyyy
  ..yhhyyyyyyyyy
  .yhyyYYYYYYYYy
  .yyYyyyyyyyyyy
  .yyYyyhhyyyyyy
  .yyYyyhyyyyyyy
  .yyYyyyyyyyyyy
  .yhyyYYYYYYYYy
  ..yyyyyyyyyyyy
  ...yyyyYYYYyyy
  .....rrrrrrrrr
  .....rrrrRRRRr
  .....rrrr..RRR
  ....rrrr....RR
`);

// 9) 날아가는 종이 결재 메모 (14x10)
sprite("memo_slip", { w: 14, h: 10, outline: "k" },
  rect(0, 0, 14, 10, "w"),
  hline(2, 2, 10, "r"),
  hline(2, 5, 8, "K"),
  hline(2, 7, 6, "p"),
  px(11, 1, "r")
);

// 10) 연필꽂이 파트
sprite("_pencil_cup", { w: 14, h: 18, outline: "k" },
  // 연필 3자루
  rect(2, 0, 2, 8, "y"), px(2, 0, "r"),
  rect(6, 1, 2, 7, "g"), px(6, 1, "w"),
  rect(10, 2, 2, 6, "r"), px(10, 2, "y"),
  // 도자기 컵
  rect(1, 7, 12, 11, "g"),
  rect(2, 8, 3, 9, "m"),
  hline(1, 16, 12, "G")
);

// 11) 황동 책상 스탠드 파트
sprite("_brass_lamp", { w: 30, h: 36, outline: "k" },
  // 갓 (딥그린 뱅커스 램프!)
  poly([4, 2, 24, 2, 28, 12, 0, 12], "g"),
  poly([6, 4, 15, 4, 12, 10, 3, 10], "m"),
  hline(2, 12, 24, "h"),
  // 황동 기둥 & 받침대
  rect(13, 12, 4, 18, "y"),
  vline(14, 12, 18, "h"),
  rect(6, 30, 18, 5, "y"),
  hline(7, 31, 16, "h"),
  hline(6, 34, 18, "Y")
);

// 12) 을지로 기획사 전체 배경 씬 (320x180)
scene("desk_scene", { w: 320, h: 180, bg: "u" },
  layer("plaster_wall",
    rect(0, 0, 320, 112, "u"),
    // 벽면 웨인스코팅 목재 몰딩
    rect(0, 96, 320, 16, "d"),
    hline(0, 96, 320, "l"),
    hline(0, 98, 320, "D"),
    hline(0, 111, 320, "k")
  ),
  layer("corkboard",
    // 대형 목재 액자 코르크보드 (중앙 벽면 x:16..304, y:8..92)
    rect(14, 7, 292, 86, "k"),
    rect(16, 9, 288, 82, "d"),
    rect(20, 13, 280, 74, "c"),
    // 프레임 안쪽 입체 그림자
    hline(20, 13, 280, "C"),
    hline(20, 14, 280, "C"),
    vline(20, 13, 74, "C"),
    // 프레임 코너 황동 브래킷
    rect(16, 9, 5, 5, "y"), rect(299, 9, 5, 5, "y"),
    rect(16, 86, 5, 5, "y"), rect(299, 86, 5, 5, "y"),
    // 코르크보드 상단 4개 AI 채널 구역 구분선 (실선 + 빨간 압정)
    vline(90, 16, 68, "C"),
    vline(160, 16, 68, "C"),
    vline(230, 16, 68, "C"),
    // 압정 핀 4개
    rect(53, 15, 3, 3, "r"),
    rect(123, 15, 3, 3, "g"),
    rect(193, 15, 3, 3, "y"),
    rect(263, 15, 3, 3, "r")
  ),
  layer("executive_desk",
    // 월넛 나무 책상 상판 (y: 112..180)
    rect(0, 112, 320, 68, "d"),
    hline(0, 112, 320, "l"),
    hline(0, 114, 320, "d"),
    // 목재 나뭇결 판자 이음선 (구조적 수평/수직선)
    hline(0, 134, 320, "D"),
    hline(0, 158, 320, "D"),
    vline(96, 112, 22, "D"),
    vline(224, 112, 22, "D"),
    vline(156, 134, 24, "D"),
    // 왼쪽 뱅커스 램프 + 연필꽂이
    stamp("_brass_lamp", 4, 86),
    stamp("_pencil_cup", 296, 100),
    // 책상 위 은은한 커피잔 자국 링
    ring(286, 136, 7, "D")
  ),
  layer("lamp_light", { light: true },
    poly([6, 98, 32, 98, 62, 146, 0, 146], "h")
  )
);
