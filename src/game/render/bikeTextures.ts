import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D canvas context');
  return [c, ctx];
}

function makeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface SharedBikeTextures {
  tireColor: THREE.CanvasTexture;
  tireBump: THREE.CanvasTexture;
  carbonColor: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  carbonRough: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  suitBump: THREE.CanvasTexture;
  dashColor: THREE.CanvasTexture;
  lightPool: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates shared procedural PBR material maps for all bikes (tread, 2x2 twill carbon fiber,
 * brushed aluminum/titanium grain, perforated leather suit seams, TFT dashboard, headlight pool).
 */
export function createSharedBikeTextures(): SharedBikeTextures {
  // 1. Sport tire tread (smooth slick shoulders + angled diagonal drainage sipes in center)
  const [tc, tCtx] = makeCanvas(256, 512);
  tCtx.fillStyle = '#171a1e';
  tCtx.fillRect(0, 0, 256, 512);
  const [tb, tbCtx] = makeCanvas(256, 512);
  tbCtx.fillStyle = '#d4d4d4';
  tbCtx.fillRect(0, 0, 256, 512);

  // Subtle rubber micro-grain
  let seed = 9187;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3600; i++) {
    const x = rnd() * 256;
    const y = rnd() * 512;
    const v = 20 + Math.floor(rnd() * 14);
    tCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    tCtx.fillRect(x, y, 2, 2);
  }
  // Angled sporty V-sipes across the center band (U = 0.25..0.75)
  const sipeCount = 12;
  tCtx.strokeStyle = '#090b0d';
  tbCtx.strokeStyle = '#1f1f1f';
  tCtx.lineWidth = 5;
  tbCtx.lineWidth = 6;
  tCtx.lineCap = 'round';
  tbCtx.lineCap = 'round';
  for (let i = 0; i < sipeCount; i++) {
    const y = (i / sipeCount) * 512;
    for (const side of [-1, 1]) {
      const x0 = 128 + side * 12;
      const x1 = 128 + side * 56;
      const yOffset = side > 0 ? 0 : 21;
      for (const ctx of [tCtx, tbCtx]) {
        ctx.beginPath();
        ctx.moveTo(x0, y + yOffset);
        ctx.lineTo(x1, y + yOffset + 26);
        ctx.stroke();
      }
    }
  }
  // Slight center wear sheen
  const bandGrad = tCtx.createLinearGradient(88, 0, 168, 0);
  bandGrad.addColorStop(0, 'rgba(50,55,62,0)');
  bandGrad.addColorStop(0.5, 'rgba(52,56,64,0.3)');
  bandGrad.addColorStop(1, 'rgba(50,55,62,0)');
  tCtx.fillStyle = bandGrad;
  tCtx.fillRect(88, 0, 80, 512);

  const tireColor = makeTex(tc, true, 1, 2);
  const tireBump = makeTex(tb, false, 1, 2);

  // 2. 2x2 Twill Carbon Fiber weave
  const [cc, cCtx] = makeCanvas(64, 64);
  const [cb, cbCtx] = makeCanvas(64, 64);
  const [cr, crCtx] = makeCanvas(64, 64);
  cCtx.fillStyle = '#14171c';
  cCtx.fillRect(0, 0, 64, 64);
  cbCtx.fillStyle = '#606060';
  cbCtx.fillRect(0, 0, 64, 64);
  crCtx.fillStyle = '#707070';
  crCtx.fillRect(0, 0, 64, 64);
  const step = 16;
  for (let y = 0; y < 64; y += step) {
    for (let x = 0; x < 64; x += step) {
      const diag = ((x / step) + (y / step)) % 2 === 0;
      const g = diag
        ? cCtx.createLinearGradient(x, y, x + step, y)
        : cCtx.createLinearGradient(x, y, x, y + step);
      g.addColorStop(0, '#121519');
      g.addColorStop(0.5, diag ? '#2b323b' : '#232932');
      g.addColorStop(1, '#121519');
      cCtx.fillStyle = g;
      cCtx.fillRect(x, y, step, step);
      cbCtx.fillStyle = diag ? '#b8b8b8' : '#4a4a4a';
      cbCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      crCtx.fillStyle = diag ? '#4e4e4e' : '#8e8e8e';
      crCtx.fillRect(x, y, step, step);
    }
  }
  const carbonColor = makeTex(cc, true, 5, 5);
  const carbonBump = makeTex(cb, false, 5, 5);
  const carbonRough = makeTex(cr, false, 5, 5);

  // 3. Brushed aluminum / titanium micro-grain
  const [mb, mbCtx] = makeCanvas(128, 128);
  mbCtx.fillStyle = '#808080';
  mbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const v = 108 + Math.floor(rnd() * 42);
    mbCtx.fillStyle = `rgb(${v},${v},${v})`;
    mbCtx.fillRect(0, y, 128, 1);
  }
  const metalBump = makeTex(mb, false, 2, 2);

  // 4. Perforated leather racing suit grain + subtle stitch line texture
  const [sb, sbCtx] = makeCanvas(128, 128);
  sbCtx.fillStyle = '#8c8c8c';
  sbCtx.fillRect(0, 0, 128, 128);
  for (let y = 4; y < 128; y += 8) {
    for (let x = (y % 16 === 0 ? 4 : 8); x < 128; x += 8) {
      sbCtx.fillStyle = '#525252';
      sbCtx.fillRect(x, y, 2, 2);
    }
  }
  sbCtx.strokeStyle = '#c8c8c8';
  sbCtx.setLineDash([4, 4]);
  sbCtx.lineWidth = 1.5;
  sbCtx.beginPath();
  sbCtx.moveTo(0, 64);
  sbCtx.lineTo(128, 64);
  sbCtx.stroke();
  const suitBump = makeTex(sb, false, 2, 2);

  // 5. Crisp TFT racing dashboard behind windscreen
  const [dc, dCtx] = makeCanvas(128, 64);
  dCtx.fillStyle = '#090e14';
  dCtx.fillRect(0, 0, 128, 64);
  dCtx.strokeStyle = '#253545';
  dCtx.lineWidth = 3;
  dCtx.strokeRect(2, 2, 124, 60);
  // RPM bar segments
  for (let i = 0; i < 12; i++) {
    dCtx.fillStyle = i > 9 ? '#ff4a36' : i > 7 ? '#f2b84b' : '#77c7e8';
    dCtx.fillRect(10 + i * 9, 12, 7, 10);
  }
  dCtx.fillStyle = '#f2f4f5';
  dCtx.font = 'bold 24px "Barlow Condensed", sans-serif';
  dCtx.fillText('R600', 12, 48);
  dCtx.fillStyle = '#83c99a';
  dCtx.fillText('N', 96, 48);
  const dashColor = makeTex(dc, true, 1, 1);
  dashColor.wrapS = THREE.ClampToEdgeWrapping;
  dashColor.wrapT = THREE.ClampToEdgeWrapping;

  // 6. Soft forward headlight ground beam decal (player night racing)
  const [lc, lCtx] = makeCanvas(128, 256);
  const lGrad = lCtx.createLinearGradient(0, 256, 0, 0);
  lGrad.addColorStop(0.0, 'rgba(255, 248, 232, 0.34)');
  lGrad.addColorStop(0.35, 'rgba(240, 244, 255, 0.18)');
  lGrad.addColorStop(1.0, 'rgba(220, 232, 255, 0.0)');
  lCtx.fillStyle = lGrad;
  lCtx.beginPath();
  lCtx.moveTo(52, 256);
  lCtx.lineTo(76, 256);
  lCtx.lineTo(122, 10);
  lCtx.lineTo(6, 10);
  lCtx.closePath();
  lCtx.fill();
  const lightPool = makeTex(lc, true, 1, 1);
  lightPool.wrapS = THREE.ClampToEdgeWrapping;
  lightPool.wrapT = THREE.ClampToEdgeWrapping;

  const all = [
    tireColor,
    tireBump,
    carbonColor,
    carbonBump,
    carbonRough,
    metalBump,
    suitBump,
    dashColor,
    lightPool,
  ];
  return {
    tireColor,
    tireBump,
    carbonColor,
    carbonBump,
    carbonRough,
    metalBump,
    suitBump,
    dashColor,
    lightPool,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}

/**
 * Generates an original APEX R600 racing livery panel texture for each rider's side fairing.
 */
export function createSideLiveryTexture(
  primaryHex: string,
  accentHex: string,
  number: number,
  isPlayer: boolean,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle metallic shading depth
  const sheen = ctx.createLinearGradient(0, 0, 0, 256);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 256);

  // Dynamic diagonal motorsport racing stripe (unique original APEX geometry)
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(10, 256);
  ctx.lineTo(135, 0);
  ctx.lineTo(185, 0);
  ctx.lineTo(60, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#12161c';
  ctx.beginPath();
  ctx.moveTo(64, 256);
  ctx.lineTo(189, 0);
  ctx.lineTo(232, 0);
  ctx.lineTo(107, 256);
  ctx.closePath();
  ctx.fill();

  // Sharp contrast pin-stripe along belly edge
  ctx.fillStyle = isPlayer ? '#F2F4F5' : accentHex;
  ctx.fillRect(0, 210, 512, 10);

  // Original APEX R600 brand wordmark centered clearly on mid-fairing
  ctx.save();
  ctx.fillStyle = isPlayer ? '#F2F4F5' : '#101418';
  ctx.font = 'italic bold 48px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('APEX', 196, 120);
  ctx.fillStyle = '#101418';
  ctx.fillRect(198, 134, 96, 30);
  ctx.fillStyle = isPlayer ? accentHex : '#F2F4F5';
  ctx.font = 'bold 24px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('R600', 246, 157);
  ctx.restore();

  // Integrated tilted race number backing on upper-forward flank
  ctx.save();
  ctx.fillStyle = isPlayer ? '#F2F4F5' : '#141920';
  ctx.beginPath();
  ctx.moveTo(334, 48);
  ctx.lineTo(486, 48);
  ctx.lineTo(468, 178);
  ctx.lineTo(316, 178);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = isPlayer ? '#101418' : '#F2F4F5';
  ctx.font = 'bold 96px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), 401, 116);
  ctx.restore();

  const tex = makeTex(c, true, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Generates subtle original sport-bike helmet shell striping (zero real brands).
 */
export function createHelmetStripeTexture(
  helmetHex: string,
  accentHex: string,
  primaryHex: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = helmetHex;
  ctx.fillRect(0, 0, 256, 128);

  // Racing twin chevron stripes sweeping front-to-back
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 22, 256, 16);
  ctx.fillRect(0, 90, 256, 16);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 40, 256, 6);
  ctx.fillRect(0, 82, 256, 6);

  // Subtle side aero hash
  ctx.fillStyle = 'rgba(20, 24, 30, 0.35)';
  ctx.beginPath();
  ctx.moveTo(80, 0);
  ctx.lineTo(130, 64);
  ctx.lineTo(80, 128);
  ctx.lineTo(106, 128);
  ctx.lineTo(156, 64);
  ctx.lineTo(106, 0);
  ctx.closePath();
  ctx.fill();

  const tex = makeTex(c, true, 1, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
