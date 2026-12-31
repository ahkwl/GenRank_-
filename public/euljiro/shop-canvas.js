/**
 * 우리 동네 AI 1등 가게 — 픽셀 아트 상점 거리 & 결과 공유 카드 렌더러
 * - 정수 배율 픽셀 스타일 (imageSmoothingEnabled = false)
 * - 1~4단계 가게 성장 (빈 가게 -> 테이블/손님 -> 직원/활기 -> 금색 간판/대기 줄)
 * - 홍보 도장/방어/경쟁 가게 추격 반응 연출
 * - 결산 결과 공유 카드 PNG 생성
 */

const PALETTE = {
  skyDay: ['#77c7f3', '#a0dcff', '#d6f0ff'],
  skyWarm: ['#e8d4b7', '#f3dfc0', '#f9ecd4'],
  skyGold: ['#f1c97b', '#f8de9d', '#fbf0cf'],
  skyNight: ['#3a4861', '#54647c', '#7c8694'],
  sidewalk: '#e2d7c7',
  curb: '#b6a58a',
  road: '#475a70',
  roadLine: '#e8d8a8',
  walnut: '#4c2d19',
  walnutMid: '#724628',
  paper: '#f7efd9',
  cream: '#fff9ea',
  brick: '#a85a43',
  brickDark: '#7e3f2d',
  awningRed: '#b83728',
  awningCream: '#f6ebd2',
  awningGold: '#d49d2a',
  forest: '#2d6847',
  forestLight: '#4f9668',
  glass: '#9ec4d4',
  glassGlow: '#ffe79e',
  gold: '#e8b93c',
  goldBright: '#fff0a6',
  shadow: 'rgba(46, 31, 18, 0.25)',
};

function detectLeafIcon(leafName = '') {
  const s = String(leafName);
  if (/미용|헤어|네일|뷰티/.test(s)) return 'scissors';
  if (/병원|치과|약국|한의|의원/.test(s)) return 'cross';
  if (/헬스|필라테스|요가|피트니스/.test(s)) return 'dumbbell';
  if (/식당|맛집|고기|라멘|국밥|초밥|분식|베이커리|빵/.test(s)) return 'bowl';
  return 'coffee';
}

function drawPixelRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawLeafIcon(ctx, type, cx, cy, color = '#4c2d19') {
  ctx.fillStyle = color;
  if (type === 'coffee') {
    drawPixelRect(ctx, cx - 4, cy - 2, 7, 5, color);
    drawPixelRect(ctx, cx + 3, cy - 1, 2, 3, color);
    drawPixelRect(ctx, cx - 5, cy + 3, 9, 1, color);
    drawPixelRect(ctx, cx - 2, cy - 5, 1, 2, '#fff9ea');
    drawPixelRect(ctx, cx + 1, cy - 5, 1, 2, '#fff9ea');
  } else if (type === 'scissors') {
    drawPixelRect(ctx, cx - 4, cy + 1, 3, 3, color);
    drawPixelRect(ctx, cx + 1, cy + 1, 3, 3, color);
    drawPixelRect(ctx, cx - 2, cy - 4, 2, 5, color);
    drawPixelRect(ctx, cx + 1, cy - 4, 2, 5, color);
  } else if (type === 'cross') {
    drawPixelRect(ctx, cx - 1, cy - 4, 3, 9, '#b83728');
    drawPixelRect(ctx, cx - 4, cy - 1, 9, 3, '#b83728');
  } else if (type === 'dumbbell') {
    drawPixelRect(ctx, cx - 5, cy - 2, 2, 5, color);
    drawPixelRect(ctx, cx + 3, cy - 2, 2, 5, color);
    drawPixelRect(ctx, cx - 3, cy, 6, 1, color);
  } else {
    drawPixelRect(ctx, cx - 5, cy - 1, 10, 4, color);
    drawPixelRect(ctx, cx - 3, cy + 3, 6, 1, color);
    drawPixelRect(ctx, cx - 2, cy - 4, 1, 2, '#fff9ea');
    drawPixelRect(ctx, cx + 1, cy - 4, 1, 2, '#fff9ea');
  }
}

function drawCustomer(ctx, x, y, shirtColor, hairColor, bob = 0, facing = 1) {
  const by = Math.round(y + bob);
  const bx = Math.round(x);
  // 그림자
  drawPixelRect(ctx, bx - 3, Math.round(y) + 11, 7, 2, PALETTE.shadow);
  // 다리
  drawPixelRect(ctx, bx - 2, by + 8, 2, 4, '#36322f');
  drawPixelRect(ctx, bx + 1, by + 8, 2, 4, '#36322f');
  // 몸통
  drawPixelRect(ctx, bx - 3, by + 3, 7, 5, shirtColor);
  // 머리
  drawPixelRect(ctx, bx - 2, by - 2, 5, 5, '#f4d3b0');
  drawPixelRect(ctx, bx - 2, by - 3, 5, 2, hairColor);
  // 눈
  drawPixelRect(ctx, facing > 0 ? bx + 1 : bx - 1, by, 1, 1, '#2a1d14');
}

function drawPlant(ctx, x, y) {
  drawPixelRect(ctx, x, y + 4, 6, 5, '#9d5336');
  drawPixelRect(ctx, x - 1, y + 3, 8, 2, '#b96949');
  drawPixelRect(ctx, x + 1, y - 1, 4, 4, PALETTE.forest);
  drawPixelRect(ctx, x, y + 1, 6, 2, PALETTE.forestLight);
}

// 뒤쪽 건물은 대비를 낮춰 가게 간판과 손님이 앞에 보이도록 한다.
function drawSkyline(ctx, ground, warm) {
  const paint = (x,y,w,h,c) => drawPixelRect(ctx,x,y,w,h,c);
  for (let i=0; i<16; i++) {
    const x = i*21-5, y = 14 + (i*11+7)%21;
    const face = warm ? '#d6a28c' : '#92bcd7';
    const side = warm ? '#bd897b' : '#7baacb';
    paint(x,y,20,ground-y,face);
    paint(x+15,y,5,ground-y,side);
    paint(x+3,y-3,7,3,face);
    if (i%3 === 0) paint(x+5,y-8,1,6,side);
    for (let j=y+3; j<58; j+=6) {
      for (let n=0;n<3;n++) paint(x+2+n*4,j,2,3,warm?'#f3d3aa':'#c4e4f4');
    }
  }
  for (let i=0;i<14;i++) {
    const x = i*25-10, y=27+(i*7)%12;
    paint(x,y,24,ground-y,warm?'#bd7967':'#6599b9');
    paint(x+1,y+1,21,ground-y,warm?'#eca682':'#accee2');
    for (let j=0;j<4;j++) paint(x+3+j*5,y+4,3,5,warm?'#ffdf93':'#5682a0');
  }
}

function drawTree(ctx,x,y) {
  const r = (dx,dy,w,h,c) => drawPixelRect(ctx,x+dx,y+dy,w,h,c);
  r(-7,0,18,2,PALETTE.shadow);
  r(-2,-22,4,22,'#684735');
  r(-1,-19,1,18,'#b78357');
  for (const [dx,dy] of [[-9,-24],[0,-27],[7,-23],[-3,-33],[4,-31]]) {
    r(dx-4,dy-6,10,13,'#20624f');
    r(dx-7,dy-3,16,8,'#20624f');
    r(dx-6,dy-4,13,7,'#399761');
    r(dx-3,dy-7,8,6,'#60b96a');
    r(dx-4,dy-5,4,3,'#a6d96b');
  }
}

function drawNeighborShop(ctx, x, y, w, h, wallColor, roofColor, label, alertFlash = 0) {
  // 외벽
  drawPixelRect(ctx, x, y, w, h, wallColor);
  drawPixelRect(ctx, x, y, w, 3, roofColor);
  // 간판
  const signColor = alertFlash > 0 ? '#c93424' : '#5f4634';
  drawPixelRect(ctx, x + 4, y + 6, w - 8, 10, signColor);
  drawPixelRect(ctx, x + 5, y + 7, w - 10, 8, alertFlash > 0 ? '#ff6a55' : '#eadbc0');
  // 창문 & 문
  drawPixelRect(ctx, x + 6, y + 21, w - 24, 15, '#7a95a3');
  drawPixelRect(ctx, x + 8, y + 23, w - 28, 5, '#a8c3d1');
  drawPixelRect(ctx, x + w - 15, y + 22, 10, h - 22, '#69442b');
  drawPixelRect(ctx, x + w - 8, y + 31, 2, 2, PALETTE.gold);

  // 쇼윈도의 진열대와 차양
  const accent = x < 100 ? '#278479' : '#5b65a5';
  for (let i=0;i<8;i++) drawPixelRect(ctx,x+5+i*8,y+17,8,5,i%2 ? '#fff6d4' : accent);
  for (let j=0;j<3;j++) {
    drawPixelRect(ctx,x+10+j*15,y+28,8,5,'#f4e7bd');
    drawPixelRect(ctx,x+13+j*15,y+27,3,1,'#db956d');
    drawPixelRect(ctx,x+20+j*15,y+22,2,13,roofColor);
  }
  drawPixelRect(ctx,x+5,y+35,w-23,2,roofColor);
  drawPixelRect(ctx,x+w-14,y+24,7,9,'#b5def2');
  if (label) {
    ctx.fillStyle = alertFlash > 0 ? '#fff9ea' : '#3a2214';
    ctx.font = '7px DungGeunMo, monospace';
    ctx.textAlign = 'center';
    const short = label.length > 7 ? label.slice(0, 6) + '…' : label;
    ctx.fillText(short, x + w / 2, y + 13, w-13);
  }
}

export function computeShopStage({ score = 44, rank = 6, trust = 3, finished = false }) {
  if (trust <= 0) return 0;
  if (rank === 1 || score >= 86) return 4;
  if (rank <= 3 || score >= 74) return 3;
  if (score >= 58 || (finished && rank <= 4)) return 2;
  return 1;
}

export function drawStorefrontScene(ctx, width, height, state) {
  ctx.imageSmoothingEnabled = false;
  const {
    shopName = '우리 가게',
    leafName = '카페',
    rivalLeft = '옆집 1위',
    rivalRight = '건너편 가게',
    week = 1,
    stage = 1,
    rank = 6,
    tick = 0,
    flashTimer = 0,
    rivalFlash = 0,
    shieldFlash = 0,
    popups = [],
  } = state;

  // 1) 하늘 (주차/성장에 따라 따뜻한 골든아워로 변화)
  const sky = stage >= 4 ? PALETTE.skyGold : week >= 3 ? PALETTE.skyWarm : PALETTE.skyDay;
  const bandH = Math.ceil((height * 0.56) / 3);
  drawPixelRect(ctx, 0, 0, width, bandH, sky[0]);
  drawPixelRect(ctx, 0, bandH, width, bandH, sky[1]);
  drawPixelRect(ctx, 0, bandH * 2, width, height - bandH * 2, sky[2]);

  // 구름 (느리게 이동)
  const cloudX = Math.floor((tick * 0.12) % (width + 40)) - 20;
  drawPixelRect(ctx, cloudX, 10, 22, 5, 'rgba(255,253,245,0.75)');
  drawPixelRect(ctx, cloudX + 4, 7, 13, 4, 'rgba(255,253,245,0.75)');
  drawPixelRect(ctx, (cloudX + 165) % (width + 30) - 15, 16, 18, 4, 'rgba(255,253,245,0.65)');

  // 2) 보도 & 도로
  const groundY = height - 26;
  drawSkyline(ctx, groundY, week >= 3 || stage >= 4);
  drawPixelRect(ctx, 0, groundY, width, 15, PALETTE.sidewalk);
  for (let i=0; i<width; i+=16) {
    drawPixelRect(ctx,i,groundY,1,7,'#c5b9ae');
    drawPixelRect(ctx,i+8,groundY+7,1,7,'#c5b9ae');
  }
  drawPixelRect(ctx,0,groundY+7,width,1,'#c5b9ae');
  drawPixelRect(ctx,0,groundY,width,3,PALETTE.shadow);
  drawPixelRect(ctx, 0, groundY + 14, width, 3, PALETTE.curb);
  drawPixelRect(ctx, 0, groundY + 17, width, height - (groundY + 17), PALETTE.road);
  for (let rx = 8; rx < width; rx += 26) {
    drawPixelRect(ctx, rx, groundY + 21, 13, 2, PALETTE.roadLine);
  }

  // 3) 좌우 실제 경쟁 가게
  drawNeighborShop(ctx, 6, groundY - 46, 74, 46, '#f4cc91', '#915e43', rivalLeft, rivalFlash);
  drawNeighborShop(ctx, width - 80, groundY - 42, 74, 42, '#f1b6a4', '#805060', rivalRight, 0);

  drawTree(ctx,85,groundY+3);
  drawTree(ctx,width-85,groundY+2);
  drawPlant(ctx, 8, groundY - 8);
  drawPlant(ctx, width - 26, groundY - 7);

  // 4) 중앙 내 가게 (성장 1~4단계)
  const sx = Math.floor((width - 128) / 2);
  const sw = 128;
  const sh = stage >= 3 ? 62 : 52;
  const sy = groundY - sh;

  // 2층 (3단계 이상)
  if (stage >= 3) {
    drawPixelRect(ctx, sx + 4, sy, sw - 8, 16, '#d9c4a3');
    drawPixelRect(ctx, sx + 2, sy - 2, sw - 4, 3, PALETTE.walnut);
    // 2층 조명 창문 3개
    for (let i = 0; i < 3; i++) {
      const wx = sx + 16 + i * 36;
      drawPixelRect(ctx, wx, sy + 4, 24, 9, PALETTE.walnut);
      drawPixelRect(ctx, wx + 2, sy + 5, 20, 7, stage >= 4 ? PALETTE.goldBright : PALETTE.glassGlow);
    }
  }

  // 1층 본체
  const f1Y = groundY - 48;
  drawPixelRect(ctx, sx, f1Y, sw, 48, stage === 0 ? '#8c8379' : '#f1e4cc');
  drawPixelRect(ctx, sx, f1Y, sw, 3, PALETTE.walnut);
  drawPixelRect(ctx, sx, f1Y, 3, 48, '#cbb694');
  drawPixelRect(ctx, sx + sw - 3, f1Y, 3, 48, '#cbb694');

  // 간판 (1위 또는 4단계면 금색 테두리 + 반짝임, 도장 찍으면 flashTimer로 발광)
  const isGold = stage >= 4;
  const isLit = stage >= 2 || flashTimer > 0;
  const signBorder = isGold ? PALETTE.gold : PALETTE.walnut;
  const signBg = flashTimer > 0 ? '#fff2aa' : isGold ? '#3a2214' : isLit ? '#fff9ea' : '#d8ccb7';
  const signText = isGold && flashTimer <= 0 ? PALETTE.goldBright : '#3a2214';

  drawPixelRect(ctx, sx + 6, f1Y + 4, sw - 12, 15, signBorder);
  drawPixelRect(ctx, sx + 8, f1Y + 6, sw - 16, 11, signBg);

  // 간판 전구 도트 (2단계+)
  if (isLit) {
    const blink = Math.floor(tick / 12) % 2;
    for (let bx = sx + 10; bx <= sx + sw - 12; bx += 14) {
      const bulbColor = (blink === ((bx / 14) | 0) % 2) ? PALETTE.goldBright : PALETTE.gold;
      drawPixelRect(ctx, bx, f1Y + 3, 2, 2, bulbColor);
    }
  }

  // 간판 아이콘 & 상호명
  drawLeafIcon(ctx, detectLeafIcon(leafName), sx + 16, f1Y + 11, isGold ? PALETTE.goldBright : PALETTE.walnut);
  ctx.fillStyle = signText;
  ctx.font = '10px DungGeunMo, monospace';
  ctx.textAlign = 'center';
  const cleanName = shopName.length > 10 ? shopName.slice(0, 9) + '…' : shopName;
  ctx.fillText(cleanName, sx + sw / 2 + 5, f1Y + 14);

  // 줄무늬 어닝 (천막)
  const awningY = f1Y + 20;
  const stripeA = isGold ? PALETTE.awningGold : PALETTE.awningRed;
  for (let ax = sx + 4; ax < sx + sw - 4; ax += 8) {
    const idx = Math.floor((ax - sx) / 8);
    drawPixelRect(ctx, ax, awningY, 8, 6, idx % 2 === 0 ? stripeA : PALETTE.awningCream);
    drawPixelRect(ctx, ax + 1, awningY + 6, 6, 2, idx % 2 === 0 ? stripeA : PALETTE.awningCream);
  }

  // 쇼윈도 & 출입문
  const winLit = stage >= 2 || flashTimer > 0;
  drawPixelRect(ctx, sx + 10, f1Y + 29, 64, 15, PALETTE.walnut);
  drawPixelRect(ctx, sx + 12, f1Y + 31, 60, 11, winLit ? '#ffe6a3' : PALETTE.glass);
  for (let j=0;j<3;j++) {
    drawPixelRect(ctx,sx+24+j*17,f1Y+31,2,11,'#745448');
    drawPixelRect(ctx,sx+15+j*17,f1Y+31,5,1,'#f9ffff');
    drawPixelRect(ctx,sx+13+j*17,f1Y+32,5,1,'#e7f5fc');
  }
  drawPixelRect(ctx,sx+8,f1Y+44,68,2,'#a76b4e');
  drawPixelRect(ctx,sx+6,f1Y+46,71,2,'#dba47d');
  // 창문 안 실루엣 (테이블/직원)
  if (stage >= 2) {
    drawPixelRect(ctx, sx + 18, f1Y + 37, 14, 5, '#8c5a37');
    drawPixelRect(ctx, sx + 22, f1Y + 35, 3, 2, '#fff9ea');
  }
  if (stage >= 3) {
    // 앞치마 입은 직원 실루엣
    drawPixelRect(ctx, sx + 48, f1Y + 33, 6, 5, '#f4d3b0');
    drawPixelRect(ctx, sx + 47, f1Y + 37, 8, 5, PALETTE.forest);
  }
  // 출입문
  drawPixelRect(ctx, sx + 82, f1Y + 29, 22, 19, PALETTE.walnut);
  drawPixelRect(ctx, sx + 85, f1Y + 31, 16, 10, winLit ? '#ffe6a3' : PALETTE.glass);
  drawPixelRect(ctx, sx + 99, f1Y + 39, 2, 2, PALETTE.gold);

  // 2단계 이상: 화분 & 입간판
  if (stage >= 2) {
    drawPlant(ctx, sx + 108, groundY - 9);
    drawPixelRect(ctx, sx - 10, groundY - 11, 8, 11, PALETTE.walnut);
    drawPixelRect(ctx, sx - 9, groundY - 10, 6, 7, PALETTE.cream);
  }

  // 4단계(1위): 골드 1등 배너 + 반짝이 별
  if (isGold) {
    const starY = sy - 9 + Math.round(Math.sin(tick * 0.15) * 1.5);
    drawPixelRect(ctx, sx + sw / 2 - 22, starY, 44, 10, PALETTE.walnut);
    drawPixelRect(ctx, sx + sw / 2 - 21, starY + 1, 42, 8, PALETTE.gold);
    ctx.fillStyle = '#3a2214';
    ctx.font = '7px DungGeunMo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(rank === 1 ? '★ 1위 가게 ★' : '★ 인기 가게 ★', sx + sw / 2, starY + 7);
  }

  // 방어 방패 반짝임
  if (shieldFlash > 0) {
    drawPixelRect(ctx, sx + sw - 16, f1Y - 8, 12, 12, PALETTE.forest);
    drawPixelRect(ctx, sx + sw - 14, f1Y - 6, 8, 8, '#eaf4ec');
    ctx.fillStyle = PALETTE.forest;
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('방', sx + sw - 10, f1Y + 1);
  }

  // 5) 손님 & 대기 줄 (성장 단계에 따라 증가!)
  const customerColors = [
    ['#c94f3d', '#2b1e16'],
    ['#36688d', '#3e2718'],
    ['#2d6847', '#1f1a17'],
    ['#c98a2c', '#4a2e1d'],
    ['#7a4d7b', '#2b1e16'],
    ['#4f7775', '#3c2516'],
  ];
  const customerCount = stage === 0 ? 0 : stage === 1 ? 1 : stage === 2 ? 3 : stage === 3 ? 5 : 7;
  for (let i = 0; i < customerCount; i++) {
    const [shirt, hair] = customerColors[i % customerColors.length];
    const bob = Math.sin(tick * 0.14 + i * 1.3) > 0.35 ? -1 : 0;
    const baseX = i < 4
      ? sx + 74 - i * 15
      : sx + 114 + (i - 4) * 13;
    const cx = Math.max(18, Math.min(width - 18, baseX));
    drawCustomer(ctx, cx, groundY - 3 + (i % 2) * 2, shirt, hair, bob, i < 4 ? 1 : -1);
  }

  if (stage > 0) {
    const pos = Math.floor(tick / 4) % (width + 20) - 10;
    drawCustomer(ctx,pos,groundY+1,'#4273a9','#493440',Math.floor(tick/10)%2);
    drawCustomer(ctx,width-pos,groundY,'#df9050','#312838',Math.floor(tick/9)%2,-1);
  }
  // 6) 점수/이벤트 팝업
  for (const p of popups) {
    ctx.fillStyle = p.color || '#b83728';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, sx + sw / 2 + (p.dx || 0), f1Y - 4 - p.age * 0.65);
  }
}

export class ShopStageRenderer {
  constructor(canvas, initialState) {
    this.canvas = canvas;
    this.ctx = canvas?.getContext('2d') || null;
    this.state = {
      shopName: '우리 가게',
      leafName: '카페',
      rivalLeft: '옆집 1위',
      rivalRight: '건너편 가게',
      week: 1,
      stage: 1,
      rank: 6,
      tick: 0,
      flashTimer: 0,
      rivalFlash: 0,
      shieldFlash: 0,
      popups: [],
      ...initialState,
    };
    this.reducedMotion = typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    this.rafId = null;
    if (this.ctx) {
      this.drawOnce();
      if (!this.reducedMotion) this.startLoop();
    }
  }

  update(patch) {
    Object.assign(this.state, patch);
    if (this.reducedMotion) this.drawOnce();
  }

  triggerBoost(text = '+10', isShield = false) {
    if (this.reducedMotion) return;
    this.state.flashTimer = 28;
    if (isShield) this.state.shieldFlash = 40;
    this.state.popups.push({ text, color: isShield ? '#2d6847' : '#b83728', age: 0, dx: (Math.random() - 0.5) * 26 });
  }

  triggerRivalEvent() {
    if (this.reducedMotion) return;
    this.state.rivalFlash = 36;
  }

  drawOnce() {
    if (!this.ctx || !this.canvas) return;
    drawStorefrontScene(this.ctx, this.canvas.width, this.canvas.height, this.state);
  }

  startLoop() {
    if (this.rafId) return;
    let lastFrame = 0;
    const step = (now) => {
      if (document.hidden || !this.canvas.isConnected || now - lastFrame < 1000 / 60 - 1) {
        this.rafId = window.requestAnimationFrame(step);
        return;
      }
      lastFrame = now;
      this.state.tick += 1;
      if (this.state.flashTimer > 0) this.state.flashTimer -= 1;
      if (this.state.rivalFlash > 0) this.state.rivalFlash -= 1;
      if (this.state.shieldFlash > 0) this.state.shieldFlash -= 1;
      if (this.state.popups.length) {
        for (const p of this.state.popups) p.age += 1;
        this.state.popups = this.state.popups.filter(p => p.age < 38);
      }
      this.drawOnce();
      this.rafId = window.requestAnimationFrame(step);
    };
    this.rafId = window.requestAnimationFrame(step);
  }
}

/**
 * 결산 결과 공유 카드 PNG 생성 (Canvas -> dataURL / Blob)
 */
export function renderShareCardCanvas(canvas, info) {
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const W = canvas.width;
  const H = canvas.height;
  ctx.imageSmoothingEnabled = false;

  // 결산 카드 테두리와 바탕
  drawPixelRect(ctx, 0, 0, W, H, '#173553');
  drawPixelRect(ctx, 10, 10, W - 20, H - 20, '#c5e9ff');
  drawPixelRect(ctx, 18, 18, W - 36, H - 36, '#419ce4');
  drawPixelRect(ctx, 21, 21, W - 42, H - 42, '#ffffff');

  // 상단 헤더 바
  drawPixelRect(ctx, 21, 21, W - 42, 66, '#173553');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "SquareNeo", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('우리 동네 AI 1등 가게', W / 2, 56);
  ctx.fillStyle = '#b9e3ff';
  ctx.font = '15px "SquareNeo", monospace';
  ctx.fillText(`${info.editionWeek || ''} 주차 기준 · 4주 가상 경영 결산 카드`, W / 2, 78);

  // 중앙 픽셀 상점 장면 (오프스크린 320x112 -> 512x180 정수 근사 확대)
  const off = document.createElement('canvas');
  off.width = 320;
  off.height = 112;
  drawStorefrontScene(off.getContext('2d'), 320, 112, {
    shopName: info.shopName,
    leafName: info.leafName,
    rivalLeft: info.rivalLeft || '경쟁 1위',
    rivalRight: info.rivalRight || '동네 가게',
    week: 4,
    stage: info.stage ?? 3,
    rank: info.finalRank ?? 1,
    tick: 12,
  });
  drawPixelRect(ctx, 40, 98, W - 80, 186, '#173553');
  ctx.drawImage(off, 44, 102, W - 88, 178);

  // 상호명 & 상권
  ctx.fillStyle = '#173553';
  ctx.font = 'bold 30px "SquareNeo", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(info.shopName || '내 가게', W / 2, 322, W-96);

  ctx.fillStyle = '#45617a';
  ctx.font = '18px "SquareNeo", monospace';
  ctx.fillText(`${info.categoryName || ''} · ${info.archetypeBadge || '동네 상권'}`, W / 2, 350, W-96);

  // 순위 & 등급 박스
  drawPixelRect(ctx, 44, 368, W - 88, 108, '#e4f2ff');
  drawPixelRect(ctx, 44, 368, W - 88, 3, '#419ce4');
  drawPixelRect(ctx, 44, 473, W - 88, 3, '#419ce4');

  ctx.fillStyle = '#173553';
  ctx.font = 'bold 28px "SquareNeo", monospace';
  ctx.fillText(`${info.startRank}위  →  ${info.finalRank}위 (${info.finalScore}점)`, W / 2, 412);

  // 등급 & 사장님 유형 칭호
  const gradeColor = info.grade === 'S' ? '#b83728' : info.grade === 'A' ? '#2d6847' : '#724628';
  ctx.fillStyle = gradeColor;
  ctx.font = 'bold 24px "SquareNeo", monospace';
  ctx.fillText(`${info.grade === '폐업 위기' ? info.grade : info.grade+'등급'} · ${info.ownerTitle || '동네 개업 사장님'}`, W / 2, 452);

  // 실제 데이터 발견 요약 (2줄 자동 줄바꿈)
  drawPixelRect(ctx, 44, 490, W - 88, 80, '#f0f6fc');
  drawPixelRect(ctx, 44, 490, 5, 80, '#176bc4');
  ctx.fillStyle = '#176bc4';
  ctx.font = 'bold 15px "SquareNeo", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(info.sample ? '연습용 예시 · 인용 단서' : '실제 AI 데이터 발견 (GenRank.com)', 60, 513);
  ctx.fillStyle = '#173553';
  ctx.font = '15px "SquareNeo", sans-serif';
  const finding = String(info.topFinding || '실제 동네 경쟁 가게와 AI 인용 출처로 시뮬레이션했습니다.');
  const maxW = W - 122;
  const words = finding.split(' ');
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    const test1 = line1 ? `${line1} ${w}` : w;
    if (!line2 && ctx.measureText(test1).width <= maxW) {
      line1 = test1;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  ctx.fillText(line1, 60, 538);
  if (line2) ctx.fillText(line2, 60, 559, maxW);

  // 하단 도전 문구 & 출처
  ctx.textAlign = 'center';
  ctx.fillStyle = '#173553';
  ctx.font = 'bold 19px "SquareNeo", monospace';
  ctx.fillText('같은 동네 데이터로 1위 도전해 보기', W / 2, 606);

  ctx.fillStyle = '#45617a';
  ctx.font = '14px "SquareNeo", monospace';
  ctx.fillText(info.sample ? '연습용 예시 · 가상 경영 게임 결과' : '가상 경영 게임 결과 · 출처 GenRank.com', W / 2, 634);

  return canvas;
}
