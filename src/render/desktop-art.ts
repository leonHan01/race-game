import type { Track } from '../simulation/track';

// Areas below the book labels on the shared print sheet, in canvas pixels.
export const illustrations = {
  // The last six cells after the keyboard glyphs.
  jump: [640, 1216, 192, 64],
  bridge: [832, 1216, 192, 64],
  window: [0, 1280, 1024, 512],
  map: [0, 1792, 512, 256],
  poster: [512, 1792, 512, 256],
} as const;

export function drawIllustrations(c: CanvasRenderingContext2D, track: Track) {
  const dot = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI); c.fill();
  };
  const area = (key: keyof typeof illustrations, draw: () => void) => {
    const [x, y, w, h] = illustrations[key];
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    draw(); c.restore();
  };
  for (const key of ['jump', 'bridge'] as const) area(key, () => {
    c.fillStyle = '#243447'; c.fillRect(0, 0, 192, 64);
    c.fillStyle = '#fff4db'; c.font = 'italic 900 43px Arial';
    c.fillText(key.toUpperCase(), 95, 34, 170);
  });
  area('window', () => {
    // Soft hills, staggered roofs and two depths of sunlit foliage.
    let seed = 327;
    const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const sky = c.createLinearGradient(0, 0, 0, 370);
    sky.addColorStop(0, '#66b3e2'); sky.addColorStop(.68, '#d8eef3'); sky.addColorStop(1, '#ffe7b8');
    c.fillStyle = sky; c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 5; i++) {
      const y = 68 + rand() * 140;
      for (let j = 0; j < 18; j++) dot(220 * i + rand() * 140, y + 10 * rand(), 28 + rand() * 80, rand() * 23, '#fffef933');
    }
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#b1cfd3', '#94babe', '#729e99'][i];
      c.beginPath(); c.moveTo(0, 512);
      for (let x = 0; x <= 1024; x += 4) {
        c.lineTo(x, 239 + i * 40 + 32 * Math.sin(x * .011 + i * 2) + 8 * Math.sin(x * .048 + i) + rand() * 4);
      }
      c.lineTo(1024, 512); c.fill();
    }
    for (let row = 0; row < 2; row++) for (let x = -36; x < 1024; x += 74) {
      const y = 309 + 66 * row - rand() * 57;
      c.fillStyle = row ? '#ffe1b9' : '#efe7d5'; c.fillRect(x, y, 69, 180);
      c.fillStyle = row ? '#d08357' : '#779099'; c.fillRect(x - 3, y - 6, 75, 8);
      c.fillStyle = '#45667e88'; c.fillRect(x + 52, y + 2, 17, 180);
      for (let j = 0; j < 5; j++) for (let k = 0; k < 3; k++) {
        c.fillStyle = rand() > .72 ? '#fff7d3' : '#638597';
        c.fillRect(x + 6 + k * 16, y + 10 + j * 19, 9, 11);
      }
    }
    for (let i = 0; i < 52; i++) {
      const x = rand() * 1024, y = 472 - 230 * Math.pow(Math.abs(x / 512 - 1), 2) + rand() * 70;
      const tone = i < 26 ? ['#428578', '#81ac77', '#bcce7b'] : ['#29675e', '#639a56', '#a6c959'];
      dot(x, y, 86, 60, tone[0]);
      for (let j = 0; j < 100; j++) {
        const a = j * 2.4, r = Math.sqrt(rand());
        dot(x + 88 * r * Math.cos(a), y + 62 * r * Math.sin(a), 3 + rand() * 15, 3 + rand() * 8,
          tone[Math.max(0, Math.min(2, Math.floor(1 + rand() - r * Math.sin(a) * 1.6)))]);
      }
    }
  });
  area('map', () => {
    c.fillStyle = '#fff7dc'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#cfdbd6';
    for (let i = 0; i < 512; i += 16) { c.fillRect(i, 0, 1, 256); c.fillRect(0, i, 512, 1); }
    const { minX, maxX, minZ, maxZ } = track.venueBounds!;
    const point = (d: number) => {
      const p = track.sample(d);
      return [512 * (p.x - minX) / (maxX - minX), 256 * (p.z - minZ) / (maxZ - minZ)] as const;
    };
    c.strokeStyle = '#245577'; c.lineWidth = 6; c.beginPath();
    for (let d = 0; d < track.length; d += 4) c.lineTo(...point(d));
    c.closePath(); c.stroke();
    for (const jump of track.definition.jumps ?? []) dot(...point(jump.distance), 8, 8, '#dc5936');
    dot(...point(0), 9, 9, '#289879');
    c.fillStyle = '#245577'; c.font = 'italic bold 21px Arial'; c.fillText('DESKTOP GP', 192, 143);
  });
  area('poster', () => {
    c.fillStyle = '#173a51'; c.fillRect(0, 0, 512, 256);
    dot(355, 125, 103, 103, '#ffb552');
    for (let i = 0; i < 9; i++) {
      c.fillStyle = '#173a51'; c.fillRect(240, 97 + i * 14, 229, i + 1);
    }
    c.fillStyle = '#f9ebc9'; c.font = 'italic 900 58px Arial'; c.fillText('MINI', 108, 61);
    c.fillStyle = '#ef593b'; c.beginPath(); c.moveTo(49, 188);
    for (const [x, y] of [[58, 150], [146, 144], [208, 107], [294, 108], [344, 150], [441, 171], [467, 199], [50, 199]]) c.lineTo(x, y);
    c.fill(); c.fillStyle = '#173a51'; c.fillRect(194, 119, 96, 27);
    c.fillStyle = '#fff2d3'; c.fillRect(19, 181, 425, 6); c.fillRect(13, 226, 486, 4);
    for (const x of [128, 376]) { dot(x, 195, 36, 36, '#173a51'); dot(x, 195, 20, 20, '#fff2d3'); dot(x, 195, 9, 9, '#173a51'); }
  });
}
