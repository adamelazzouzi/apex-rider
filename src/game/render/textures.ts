import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context');
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  asphaltColor: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  wetAsphaltRoughness: THREE.CanvasTexture;
  kerbColor: THREE.CanvasTexture;
  gravelColor: THREE.CanvasTexture;
  gravelBump: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  barrierColor: THREE.CanvasTexture;
  fenceAlpha: THREE.CanvasTexture;
  pitFacade: THREE.CanvasTexture;
  nightBuildingFacade: THREE.CanvasTexture;
  finishLineColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  lightPool: THREE.CanvasTexture;
  skidMark: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  garageFloorColor: THREE.CanvasTexture;
  garageFloorRoughness: THREE.CanvasTexture;
  garageBanner: THREE.CanvasTexture;
  skyTexture: THREE.CanvasTexture;
  buildingFacade: THREE.CanvasTexture;
  dispose: () => void;
}

function makeRng(seedStart: number): () => number {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rand = makeRng(4219);

  // 1. Asphalt color (aggregate, darkened racing line, tar patches, edge lines, subtle seam breakup)
  const [aCanvas, aCtx] = makeCanvas(512, 512);
  const [abCanvas, abCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#31373f';
  aCtx.fillRect(0, 0, 512, 512);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 512, 512);

  // Fine stone aggregate + relief grain
  for (let i = 0; i < 16000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 36 + Math.floor(rand() * 28);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aCtx.fillRect(x, y, 2, 2);
    const bv = 92 + Math.floor(rand() * 72);
    abCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    abCtx.fillRect(x, y, 2, 2);
  }

  // Subtle macro variation patches so tiling is unnoticeable at race speed
  for (let i = 0; i < 16; i++) {
    const px = 38 + rand() * 436;
    const py = rand() * 512;
    const rx = 28 + rand() * 52;
    const ry = 40 + rand() * 88;
    const g = aCtx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    const dark = rand() > 0.45;
    g.addColorStop(0, dark ? 'rgba(18,22,28,0.22)' : 'rgba(92,102,114,0.14)');
    g.addColorStop(1, 'rgba(49,55,63,0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Tar patch repair rectangles (subtle real-circuit authenticity)
  for (let i = 0; i < 3; i++) {
    const tx = 70 + rand() * 320;
    const ty = rand() * 420;
    aCtx.fillStyle = 'rgba(20,24,30,0.38)';
    aCtx.fillRect(tx, ty, 34 + rand() * 40, 20 + rand() * 36);
    abCtx.fillStyle = 'rgba(65,65,65,0.45)';
    abCtx.fillRect(tx, ty, 34 + rand() * 40, 20 + rand() * 36);
  }

  // Darkened rubbered racing groove sweeping organically across track width
  for (const gx of [162, 348]) {
    const groove = aCtx.createLinearGradient(gx - 68, 0, gx + 68, 0);
    groove.addColorStop(0, 'rgba(12,15,19,0)');
    groove.addColorStop(0.5, 'rgba(12,15,19,0.34)');
    groove.addColorStop(1, 'rgba(12,15,19,0)');
    aCtx.fillStyle = groove;
    aCtx.fillRect(gx - 68, 0, 136, 512);
  }

  // Irregular subtle longitudinal tire streaks
  for (let i = 0; i < 12; i++) {
    const sx = 86 + rand() * 340;
    const sy = rand() * 440;
    const sh = 50 + rand() * 140;
    aCtx.fillStyle = `rgba(10,12,16,${0.12 + rand() * 0.14})`;
    aCtx.fillRect(sx, sy, 2 + rand() * 3.5, sh);
  }

  // Crisp track edge shoulders & white lines (always readable!)
  aCtx.fillStyle = 'rgba(18,22,26,0.52)';
  aCtx.fillRect(0, 0, 16, 512);
  aCtx.fillRect(496, 0, 16, 512);
  aCtx.fillStyle = '#f0f4f7';
  aCtx.fillRect(16, 0, 15, 512);
  aCtx.fillRect(481, 0, 15, 512);

  // Subtle dashed center reference line
  aCtx.fillStyle = 'rgba(232,236,240,0.28)';
  aCtx.fillRect(253, 32, 6, 138);
  aCtx.fillRect(253, 288, 6, 138);

  const asphaltColor = configureTexture(aCanvas, maxAnisotropy, true, 1, 1);
  const asphaltBump = configureTexture(abCanvas, maxAnisotropy, false, 1, 1);

  // 2. Dry asphalt roughness (smoother inside rubbered groove, rougher on aggregate shoulders)
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 185 + Math.floor(rand() * 58);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  for (const gx of [81, 174]) {
    const rg = rCtx.createLinearGradient(gx - 30, 0, gx + 30, 0);
    rg.addColorStop(0, 'rgba(145,145,145,0)');
    rg.addColorStop(0.5, 'rgba(145,145,145,0.55)');
    rg.addColorStop(1, 'rgba(145,145,145,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(gx - 30, 0, 60, 256);
  }
  const asphaltRoughness = configureTexture(rCanvas, maxAnisotropy, false, 1, 1);

  // 2b. Wet asphalt roughness map (glossy rain film + mirror-like dark puddle patches)
  const [wrCanvas, wrCtx] = makeCanvas(256, 256);
  wrCtx.fillStyle = '#5c5c5c';
  wrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const px = 22 + rand() * 212;
    const py = rand() * 256;
    const rx = 18 + rand() * 38;
    const ry = 28 + rand() * 64;
    const g = wrCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(14,14,14,0.92)');
    g.addColorStop(0.55, 'rgba(34,34,34,0.62)');
    g.addColorStop(1, 'rgba(92,92,92,0)');
    wrCtx.fillStyle = g;
    wrCtx.beginPath();
    wrCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    wrCtx.fill();
  }
  const wetAsphaltRoughness = configureTexture(wrCanvas, maxAnisotropy, false, 1, 1);

  // 3. Textured red/white kerbs (pianos) with tire scuff marks & concrete grain
  const [kCanvas, kCtx] = makeCanvas(128, 256);
  kCtx.fillStyle = '#e7edf2';
  kCtx.fillRect(0, 0, 128, 256);
  kCtx.fillStyle = '#d33e28';
  kCtx.fillRect(0, 0, 128, 128);
  // Subtle rumble ribs & rubber scuff along inner edge
  for (let y = 0; y < 256; y += 16) {
    kCtx.fillStyle = 'rgba(0,0,0,0.08)';
    kCtx.fillRect(0, y, 128, 2);
  }
  const scuff = kCtx.createLinearGradient(0, 0, 48, 0);
  scuff.addColorStop(0, 'rgba(18,20,24,0.34)');
  scuff.addColorStop(1, 'rgba(18,20,24,0)');
  kCtx.fillStyle = scuff;
  kCtx.fillRect(0, 0, 48, 256);
  for (let i = 0; i < 600; i++) {
    kCtx.fillStyle = `rgba(0,0,0,${rand() * 0.09})`;
    kCtx.fillRect(rand() * 128, rand() * 256, 2, 2);
  }
  const kerbColor = configureTexture(kCanvas, maxAnisotropy, true, 1, 1);

  // 4. Runoff gravel / sand trap with stone relief bump
  const [gCanvas, gCtx] = makeCanvas(256, 256);
  const [gbCanvas, gbCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#a09580';
  gCtx.fillRect(0, 0, 256, 256);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const d = Math.floor(rand() * 54) - 27;
    gCtx.fillStyle = `rgb(${160 + d},${149 + d},${128 + d})`;
    gCtx.fillRect(x, y, 3, 2);
    const bv = 80 + Math.floor(rand() * 96);
    gbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    gbCtx.fillRect(x, y, 3, 2);
  }
  const gravelColor = configureTexture(gCanvas, maxAnisotropy, true, 1, 1);
  const gravelBump = configureTexture(gbCanvas, maxAnisotropy, false, 1, 1);

  // 5. Grass/meadow ground with organic tonal blotches (avoids checkerboard tiling)
  const [grCanvas, grCtx] = makeCanvas(512, 512);
  grCtx.fillStyle = '#62774f';
  grCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rad = 40 + rand() * 95;
    const gg = grCtx.createRadialGradient(px, py, 6, px, py, rad);
    const tint = rand() > 0.5 ? 'rgba(130,148,92,0.22)' : 'rgba(54,70,42,0.24)';
    gg.addColorStop(0, tint);
    gg.addColorStop(1, 'rgba(98,119,79,0)');
    grCtx.fillStyle = gg;
    grCtx.beginPath();
    grCtx.arc(px, py, rad, 0, Math.PI * 2);
    grCtx.fill();
  }
  for (let i = 0; i < 9500; i++) {
    const d = Math.floor(rand() * 34) - 17;
    grCtx.fillStyle = `rgb(${98 + d},${119 + d},${79 + d})`;
    grCtx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }
  const grassColor = configureTexture(grCanvas, maxAnisotropy, true, 22, 22);

  // 6. Concrete/steel safety barrier texture (joint lines, weathering, guardrail band)
  const [baCanvas, baCtx] = makeCanvas(256, 128);
  baCtx.fillStyle = '#b9c0c8';
  baCtx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1800; i++) {
    const v = 160 + Math.floor(rand() * 44);
    baCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    baCtx.fillRect(rand() * 256, rand() * 128, 3, 2);
  }
  // Vertical concrete slab joints
  baCtx.fillStyle = 'rgba(40,48,58,0.38)';
  baCtx.fillRect(126, 0, 3, 128);
  baCtx.fillRect(253, 0, 3, 128);
  // Subtle lower grime band & steel rail highlight
  const grime = baCtx.createLinearGradient(0, 82, 0, 128);
  grime.addColorStop(0, 'rgba(30,34,40,0)');
  grime.addColorStop(1, 'rgba(30,34,40,0.45)');
  baCtx.fillStyle = grime;
  baCtx.fillRect(0, 82, 256, 46);
  baCtx.fillStyle = 'rgba(240,244,248,0.22)';
  baCtx.fillRect(0, 20, 256, 10);
  const barrierColor = configureTexture(baCanvas, maxAnisotropy, true, 1, 1);

  // 7. Catch fence wire mesh alpha texture
  const [fnCanvas, fnCtx] = makeCanvas(64, 64);
  fnCtx.clearRect(0, 0, 64, 64);
  fnCtx.strokeStyle = 'rgba(180,192,204,0.85)';
  fnCtx.lineWidth = 2;
  for (let i = 0; i <= 64; i += 16) {
    fnCtx.beginPath();
    fnCtx.moveTo(i, 0);
    fnCtx.lineTo(i, 64);
    fnCtx.stroke();
    fnCtx.beginPath();
    fnCtx.moveTo(0, i);
    fnCtx.lineTo(64, i);
    fnCtx.stroke();
  }
  fnCtx.strokeStyle = 'rgba(140,152,164,0.55)';
  fnCtx.lineWidth = 1;
  fnCtx.beginPath();
  fnCtx.moveTo(0, 0);
  fnCtx.lineTo(64, 64);
  fnCtx.moveTo(64, 0);
  fnCtx.lineTo(0, 64);
  fnCtx.stroke();
  const fenceAlpha = configureTexture(fnCanvas, maxAnisotropy, true, 6, 2);

  // 8. Pit garage facade (bay doors, warm hospitality glass above, APEX numbering)
  const [pfCanvas, pfCtx] = makeCanvas(512, 256);
  pfCtx.fillStyle = '#c2c8ce';
  pfCtx.fillRect(0, 0, 512, 256);
  // Dark upper fascia glass strip (hospitality suites)
  pfCtx.fillStyle = '#1b2632';
  pfCtx.fillRect(0, 24, 512, 58);
  for (let i = 0; i < 8; i++) {
    const x = 14 + i * 62;
    pfCtx.fillStyle = rand() > 0.35 ? '#d9bc86' : '#35495c';
    pfCtx.fillRect(x, 34, 46, 38);
  }
  // 4 pit garage bays
  for (let i = 0; i < 4; i++) {
    const bx = 18 + i * 124;
    pfCtx.fillStyle = '#1e252d';
    pfCtx.fillRect(bx, 118, 96, 138);
    // Slatted roller shutter / interior warm bounce
    pfCtx.fillStyle = '#2d3744';
    pfCtx.fillRect(bx + 8, 126, 80, 32);
    for (let s = 0; s < 5; s++) {
      pfCtx.fillStyle = 'rgba(255,255,255,0.08)';
      pfCtx.fillRect(bx + 8, 126 + s * 6, 80, 2);
    }
    pfCtx.fillStyle = '#e6ebef';
    pfCtx.font = 'bold 20px "Barlow Condensed", sans-serif';
    pfCtx.textAlign = 'center';
    pfCtx.fillText(`BOX 0${i + 1}`, bx + 48, 108);
  }
  const pitFacade = configureTexture(pfCanvas, maxAnisotropy, true, 2, 1);

  // 9. Urban daylight & night building facades
  const [bCanvas, bCtx] = makeCanvas(128, 256);
  bCtx.fillStyle = '#4c5560';
  bCtx.fillRect(0, 0, 128, 256);
  const [nbCanvas, nbCtx] = makeCanvas(128, 256);
  nbCtx.fillStyle = '#101620';
  nbCtx.fillRect(0, 0, 128, 256);
  for (let row = 0; row < 14; row++) {
    const y = 8 + row * 17;
    for (let col = 0; col < 5; col++) {
      const x = 10 + col * 23;
      const lit = rand() > 0.65;
      bCtx.fillStyle = lit ? '#8aa6bd' : '#2a343e';
      bCtx.fillRect(x, y, 16, 11);
      if (rand() > 0.62) {
        nbCtx.fillStyle = rand() > 0.35 ? '#ffd69a' : '#8ec4ea';
        nbCtx.fillRect(x, y, 16, 10);
      } else {
        nbCtx.fillStyle = '#182230';
        nbCtx.fillRect(x, y, 16, 10);
      }
    }
  }
  const buildingFacade = configureTexture(bCanvas, maxAnisotropy, true, 1, 1);
  const nightBuildingFacade = configureTexture(nbCanvas, maxAnisotropy, true, 1, 1);

  // 10. Checkered start/finish line
  const [fCanvas, fCtx] = makeCanvas(256, 64);
  const sq = 16;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      fCtx.fillStyle = (x + y) % 2 === 0 ? '#f2f4f5' : '#161b20';
      fCtx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const finishLineColor = configureTexture(fCanvas, maxAnisotropy, true, 1, 1);
  finishLineColor.wrapS = THREE.ClampToEdgeWrapping;
  finishLineColor.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Contact shadow & soft night glow halo & ground light pool
  const [sCanvas, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  const [glCanvas, glCtx] = makeCanvas(128, 128);
  const glGrad = glCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  glGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  glGrad.addColorStop(0.28, 'rgba(218,236,255,0.45)');
  glGrad.addColorStop(0.65, 'rgba(180,214,255,0.12)');
  glGrad.addColorStop(1, 'rgba(180,214,255,0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const glowSprite = new THREE.CanvasTexture(glCanvas);
  glowSprite.colorSpace = THREE.SRGBColorSpace;
  glowSprite.needsUpdate = true;

  const [lpCanvas, lpCtx] = makeCanvas(128, 128);
  const lpGrad = lpCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  lpGrad.addColorStop(0, 'rgba(232,244,255,0.38)');
  lpGrad.addColorStop(0.45, 'rgba(198,224,255,0.16)');
  lpGrad.addColorStop(1, 'rgba(170,206,255,0)');
  lpCtx.fillStyle = lpGrad;
  lpCtx.fillRect(0, 0, 128, 128);
  const lightPool = new THREE.CanvasTexture(lpCanvas);
  lightPool.colorSpace = THREE.SRGBColorSpace;
  lightPool.needsUpdate = true;

  // 12. Braking-zone dark rubber skid mark decal
  const [skCanvas, skCtx] = makeCanvas(128, 256);
  skCtx.clearRect(0, 0, 128, 256);
  for (let i = 0; i < 6; i++) {
    const sx = 20 + rand() * 88;
    const g = skCtx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(10,12,16,0)');
    g.addColorStop(0.35, `rgba(10,12,16,${0.25 + rand() * 0.2})`);
    g.addColorStop(0.75, `rgba(10,12,16,${0.2 + rand() * 0.16})`);
    g.addColorStop(1, 'rgba(10,12,16,0)');
    skCtx.fillStyle = g;
    skCtx.fillRect(sx, 0, 5 + rand() * 6, 256);
  }
  const skidMark = new THREE.CanvasTexture(skCanvas);
  skidMark.colorSpace = THREE.SRGBColorSpace;
  skidMark.needsUpdate = true;

  // 13. Subtle rippled ocean normal-like bump texture for coastal Event 7
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    const wave = Math.sin((y / 256) * Math.PI * 16) * 28;
    for (let x = 0; x < 256; x += 8) {
      const n = Math.floor(128 + wave + Math.sin((x + y * 2) * 0.1) * 18);
      wCtx.fillStyle = `rgb(${n},${n},${n})`;
      wCtx.fillRect(x, y, 8, 5);
    }
  }
  const waterNormal = configureTexture(wCanvas, maxAnisotropy, false, 18, 18);

  // 14. Garage studio epoxy floor + subtle safety grid + APEX wall banner
  const [gfCanvas, gfCtx] = makeCanvas(512, 512);
  const [gfrCanvas, gfrCtx] = makeCanvas(256, 256);
  gfCtx.fillStyle = '#242b33';
  gfCtx.fillRect(0, 0, 512, 512);
  gfrCtx.fillStyle = '#707070';
  gfrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 32 + Math.floor(rand() * 16);
    gfCtx.fillStyle = `rgb(${v},${v + 5},${v + 10})`;
    gfCtx.fillRect(rand() * 512, rand() * 512, 3, 3);
    const rv = 84 + Math.floor(rand() * 48);
    gfrCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    gfrCtx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  // Crisp expansion slab seams
  gfCtx.strokeStyle = 'rgba(12,16,20,0.55)';
  gfCtx.lineWidth = 4;
  gfCtx.strokeRect(2, 2, 508, 508);
  gfCtx.beginPath();
  gfCtx.moveTo(256, 0);
  gfCtx.lineTo(256, 512);
  gfCtx.moveTo(0, 256);
  gfCtx.lineTo(512, 256);
  gfCtx.stroke();
  const garageFloorColor = configureTexture(gfCanvas, maxAnisotropy, true, 10, 10);
  const garageFloorRoughness = configureTexture(gfrCanvas, maxAnisotropy, false, 10, 10);

  const [bnCanvas, bnCtx] = makeCanvas(512, 160);
  bnCtx.fillStyle = '#141a21';
  bnCtx.fillRect(0, 0, 512, 160);
  bnCtx.fillStyle = '#FF5A36';
  bnCtx.fillRect(0, 0, 16, 160);
  bnCtx.fillRect(0, 146, 512, 14);
  bnCtx.fillStyle = '#F2F4F5';
  bnCtx.font = 'italic bold 72px "Barlow Condensed", sans-serif';
  bnCtx.textAlign = 'left';
  bnCtx.fillText('APEX', 44, 88);
  bnCtx.fillStyle = '#FF5A36';
  bnCtx.fillText('R600', 228, 88);
  bnCtx.fillStyle = '#A7B1BA';
  bnCtx.font = 'bold 26px "Barlow Condensed", sans-serif';
  bnCtx.fillText('DIVISIÓN OFICIAL · BOX #27', 46, 128);
  const garageBanner = new THREE.CanvasTexture(bnCanvas);
  garageBanner.colorSpace = THREE.SRGBColorSpace;
  garageBanner.needsUpdate = true;

  // 15. Fallback daylight sky gradient (retained for API compatibility)
  const [skyCanvas, skyCtx] = makeCanvas(256, 256);
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#44729e');
  skyGrad.addColorStop(0.45, '#86adc9');
  skyGrad.addColorStop(0.72, '#cfdbe2');
  skyGrad.addColorStop(1.0, '#93a29c');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 256, 256);
  const skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  skyTexture.needsUpdate = true;

  const list = [
    asphaltColor,
    asphaltBump,
    asphaltRoughness,
    wetAsphaltRoughness,
    kerbColor,
    gravelColor,
    gravelBump,
    grassColor,
    barrierColor,
    fenceAlpha,
    pitFacade,
    nightBuildingFacade,
    finishLineColor,
    contactShadow,
    glowSprite,
    lightPool,
    skidMark,
    waterNormal,
    garageFloorColor,
    garageFloorRoughness,
    garageBanner,
    skyTexture,
    buildingFacade,
  ];

  return {
    asphaltColor,
    asphaltBump,
    asphaltRoughness,
    wetAsphaltRoughness,
    kerbColor,
    gravelColor,
    gravelBump,
    grassColor,
    barrierColor,
    fenceAlpha,
    pitFacade,
    nightBuildingFacade,
    finishLineColor,
    contactShadow,
    glowSprite,
    lightPool,
    skidMark,
    waterNormal,
    garageFloorColor,
    garageFloorRoughness,
    garageBanner,
    skyTexture,
    buildingFacade,
    dispose: () => list.forEach((t) => t.dispose()),
  };
}

export function createNumberPlateTexture(
  num: number,
  bgColor: string,
  fgColor: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 96);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 128, 96);
  ctx.fillStyle = fgColor;
  ctx.font = 'bold 64px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 52);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
