/**
 * 순수 Node.js (외부 패키지 0개) 기반 동적 PNG OG 이미지 생성기 (600x315)
 * - 을지로 갱지·월넛 목재·코르크보드·주홍 도장 스타일의 공유용 og:image PNG를 실시간 생성합니다.
 */
import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function renderEuljiroOgPng({ bars = [72, 81, 63, 56], accent = 'red' } = {}) {
  const width = 600;
  const height = 315;
  const raw = Buffer.alloc(height * (1 + width * 3));

  const setPixel = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = y * (1 + width * 3) + 1 + x * 3;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
  };

  const fillRect = (x0, y0, w, h, rgb) => {
    const [r, g, b] = rgb;
    for (let y = Math.max(0, y0); y < Math.min(height, y0 + h); y += 1) {
      for (let x = Math.max(0, x0); x < Math.min(width, x0 + w); x += 1) {
        setPixel(x, y, r, g, b);
      }
    }
  };

  const strokeRect = (x0, y0, w, h, t, rgb) => {
    fillRect(x0, y0, w, t, rgb);
    fillRect(x0, y0 + h - t, w, t, rgb);
    fillRect(x0, y0, t, h, rgb);
    fillRect(x0 + w - t, y0, t, h, rgb);
  };

  // 팔레트 (을지로 갱지·월넛·코르크·주홍·딥그린)
  const PAPER = [233, 222, 198];
  const SHEET = [247, 240, 223];
  const WOOD = [76, 45, 25];
  const CORK = [200, 150, 100];
  const INK = [31, 26, 20];
  const RED = [196, 54, 40];
  const GREEN = [44, 107, 74];
  const BRASS = [184, 128, 34];
  const BAR_COLS = [GREEN, [59, 122, 68], BRASS, [168, 67, 46]];

  // 배경 & 상단 월넛 바
  fillRect(0, 0, width, height, PAPER);
  fillRect(0, 0, width, 46, WOOD);
  fillRect(0, 46, width, 3, INK);

  // 중앙 마닐라/갱지 서류철 카드
  fillRect(28, 66, 544, 222, SHEET);
  strokeRect(28, 66, 544, 222, 4, INK);

  // 좌측 코르크보드 + 4개 AI 포스트잇 막대
  fillRect(46, 86, 336, 182, WOOD);
  fillRect(54, 94, 320, 166, CORK);
  for (let i = 0; i < 4; i += 1) {
    const nx = 66 + i * 76;
    const ny = 108;
    const nw = 64;
    const nh = 136;
    fillRect(nx + 3, ny + 3, nw, nh, [120, 82, 48]);
    fillRect(nx, ny, nw, nh, SHEET);
    strokeRect(nx, ny, nw, nh, 2, INK);
    fillRect(nx + 28, ny + 6, 8, 8, i % 2 === 0 ? RED : GREEN);
    const pct = Math.max(10, Math.min(100, Number(bars[i] ?? 55)));
    const bh = Math.round((pct / 100) * 86);
    fillRect(nx + 14, ny + 122 - bh, 36, bh, BAR_COLS[i]);
    strokeRect(nx + 14, ny + 36, 36, 86, 2, INK);
  }

  // 우측 주홍 결재 인장 박스
  const stampCol = accent === 'green' ? GREEN : RED;
  fillRect(402, 86, 152, 182, [228, 207, 168]);
  strokeRect(402, 86, 152, 182, 2, INK);
  fillRect(422, 114, 112, 74, stampCol);
  strokeRect(422, 114, 112, 74, 4, INK);
  strokeRect(430, 122, 96, 58, 2, SHEET);
  // 하단 3줄 텍스트 모티프
  fillRect(422, 206, 112, 10, INK);
  fillRect(422, 224, 84, 8, [92, 78, 61]);
  fillRect(422, 240, 98, 8, GREEN);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}
