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
  asphaltRoughness: THREE.CanvasTexture;
  wetAsphaltRoughness: THREE.CanvasTexture;
  kerbColor: THREE.CanvasTexture;
  gravelColor: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  finishLineColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyTexture: THREE.CanvasTexture;
  buildingFacade: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Asphalt color (14m wide track across U=0..1, longitudinal along V)
  const [aCanvas, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#333941';
  aCtx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate noise (deterministic pseudo-random, low contrast)
  let seed = 4219;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 8200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 40 + Math.floor(rand() * 22);
    aCtx.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
    aCtx.fillRect(x, y, 2, 2);
  }

  // Subtle lighter/darker longitudinal wear bands
  for (let i = 0; i < 14; i++) {
    const x = 44 + rand() * 424;
    const w = 14 + rand() * 34;
    const alpha = 0.04 + rand() * 0.05;
    aCtx.fillStyle = rand() > 0.5 ? `rgba(180,190,200,${alpha})` : `rgba(14,17,22,${alpha})`;
    aCtx.fillRect(x, 0, w, 512);
  }

  // Darkened racing tire rubber grooves
  const grooveLeft = aCtx.createLinearGradient(110, 0, 220, 0);
  grooveLeft.addColorStop(0, 'rgba(12,15,19,0)');
  grooveLeft.addColorStop(0.5, 'rgba(12,15,19,0.28)');
  grooveLeft.addColorStop(1, 'rgba(12,15,19,0)');
  aCtx.fillStyle = grooveLeft;
  aCtx.fillRect(110, 0, 110, 512);

  const grooveRight = aCtx.createLinearGradient(292, 0, 402, 0);
  grooveRight.addColorStop(0, 'rgba(12,15,19,0)');
  grooveRight.addColorStop(0.5, 'rgba(12,15,19,0.28)');
  grooveRight.addColorStop(1, 'rgba(12,15,19,0)');
  aCtx.fillStyle = grooveRight;
  aCtx.fillRect(292, 0, 110, 512);

  // Subtle seam & light braking skid marks
  aCtx.fillStyle = 'rgba(16,18,22,0.26)';
  aCtx.fillRect(0, 254, 512, 2);
  for (let i = 0; i < 8; i++) {
    const sx = 95 + rand() * 320;
    const sy = rand() * 360;
    const sh = 60 + rand() * 140;
    aCtx.fillStyle = `rgba(10,12,16,${0.12 + rand() * 0.14})`;
    aCtx.fillRect(sx, sy, 3 + rand() * 3, sh);
  }

  // Crisp track edge white lines + subtle shoulder trim
  aCtx.fillStyle = 'rgba(20,24,28,0.45)';
  aCtx.fillRect(0, 0, 14, 512);
  aCtx.fillRect(498, 0, 14, 512);
  aCtx.fillStyle = '#edf1f5';
  aCtx.fillRect(14, 0, 14, 512);
  aCtx.fillRect(484, 0, 14, 512);

  // Subtle dashed center reference line
  aCtx.fillStyle = 'rgba(232,236,240,0.34)';
  aCtx.fillRect(253, 36, 6, 152);
  aCtx.fillRect(253, 292, 6, 152);

  const asphaltColor = configureTexture(aCanvas, maxAnisotropy, true, 1, 1);

  // 2. Dry asphalt roughness map (linear)
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 185 + Math.floor(rand() * 55);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const asphaltRoughness = configureTexture(rCanvas, maxAnisotropy, false, 1, 1);

  // 2b. Wet glossy asphalt roughness map (damp racing groove & puddle patches)
  const [wrCanvas, wrCtx] = makeCanvas(256, 256);
  wrCtx.fillStyle = '#626262';
  wrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    const px = 28 + rand() * 200;
    const py = rand() * 256;
    const rx = 18 + rand() * 34;
    const ry = 28 + rand() * 56;
    const g = wrCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(30,30,30,0.85)');
    g.addColorStop(1, 'rgba(98,98,98,0)');
    wrCtx.fillStyle = g;
    wrCtx.beginPath();
    wrCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    wrCtx.fill();
  }
  const wetAsphaltRoughness = configureTexture(wrCanvas, maxAnisotropy, false, 1, 1);

  // 3. Kerb red/white stripes (pianos)
  const [kCanvas, kCtx] = makeCanvas(128, 256);
  kCtx.fillStyle = '#e6ebef';
  kCtx.fillRect(0, 0, 128, 256);
  kCtx.fillStyle = '#d9452d';
  kCtx.fillRect(0, 0, 128, 128);
  const kerbColor = configureTexture(kCanvas, maxAnisotropy, true, 1, 1);

  // 4. Runoff gravel/sand trap
  const [gCanvas, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#9c927d';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const d = Math.floor(rand() * 44) - 22;
    gCtx.fillStyle = `rgb(${156 + d},${146 + d},${125 + d})`;
    gCtx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }
  const gravelColor = configureTexture(gCanvas, maxAnisotropy, true, 1, 1);

  // 5. Dry sunlit grass/meadow ground
  const [grCanvas, grCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#5f744c';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const d = Math.floor(rand() * 28) - 14;
    grCtx.fillStyle = `rgb(${95 + d},${116 + d},${76 + d})`;
    grCtx.fillRect(rand() * 256, rand() * 256, 4, 4);
  }
  const grassColor = configureTexture(grCanvas, maxAnisotropy, true, 36, 36);

  // 6. Checkered start/finish line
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

  // 7. Contact shadow radial gradient disc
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

  // 8. Daylight clear sky gradient (sober sporty afternoon)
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

  // 9. Urban building facade texture (sober glass bands + concrete mullions)
  const [bCanvas, bCtx] = makeCanvas(128, 256);
  bCtx.fillStyle = '#4c5560';
  bCtx.fillRect(0, 0, 128, 256);
  for (let row = 0; row < 12; row++) {
    const y = 10 + row * 20;
    for (let col = 0; col < 5; col++) {
      const x = 10 + col * 23;
      const lit = rand() > 0.72;
      bCtx.fillStyle = lit ? '#8aa3b5' : '#2b343e';
      bCtx.fillRect(x, y, 16, 12);
    }
  }
  const buildingFacade = configureTexture(bCanvas, maxAnisotropy, true, 1, 1);

  const list = [
    asphaltColor,
    asphaltRoughness,
    wetAsphaltRoughness,
    kerbColor,
    gravelColor,
    grassColor,
    finishLineColor,
    contactShadow,
    skyTexture,
    buildingFacade,
  ];

  return {
    asphaltColor,
    asphaltRoughness,
    wetAsphaltRoughness,
    kerbColor,
    gravelColor,
    grassColor,
    finishLineColor,
    contactShadow,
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
