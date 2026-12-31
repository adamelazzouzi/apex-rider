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
  kerbColor: THREE.CanvasTexture;
  gravelColor: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  finishLineColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Asphalt color (14m wide track across U=0..1, longitudinal along V)
  const [aCanvas, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#32383f';
  aCtx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate noise (deterministic pseudo-random, low contrast)
  let seed = 4219;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 42 + Math.floor(rand() * 18);
    aCtx.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
    aCtx.fillRect(x, y, 2, 2);
  }

  // Subtle darkened racing tire rubber grooves
  const grooveLeft = aCtx.createLinearGradient(115, 0, 215, 0);
  grooveLeft.addColorStop(0, 'rgba(15,18,22,0)');
  grooveLeft.addColorStop(0.5, 'rgba(15,18,22,0.22)');
  grooveLeft.addColorStop(1, 'rgba(15,18,22,0)');
  aCtx.fillStyle = grooveLeft;
  aCtx.fillRect(115, 0, 100, 512);

  const grooveRight = aCtx.createLinearGradient(297, 0, 397, 0);
  grooveRight.addColorStop(0, 'rgba(15,18,22,0)');
  grooveRight.addColorStop(0.5, 'rgba(15,18,22,0.22)');
  grooveRight.addColorStop(1, 'rgba(15,18,22,0)');
  aCtx.fillStyle = grooveRight;
  aCtx.fillRect(297, 0, 100, 512);

  // Crisp track edge white lines
  aCtx.fillStyle = '#e8ecf0';
  aCtx.fillRect(14, 0, 12, 512);
  aCtx.fillRect(486, 0, 12, 512);

  // Subtle dashed center reference line
  aCtx.fillStyle = 'rgba(232,236,240,0.32)';
  aCtx.fillRect(253, 40, 6, 150);
  aCtx.fillRect(253, 296, 6, 150);

  const asphaltColor = configureTexture(aCanvas, maxAnisotropy, true, 1, 1);

  // 2. Asphalt roughness map (linear)
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 185 + Math.floor(rand() * 55);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const asphaltRoughness = configureTexture(rCanvas, maxAnisotropy, false, 1, 1);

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

  const list = [
    asphaltColor,
    asphaltRoughness,
    kerbColor,
    gravelColor,
    grassColor,
    finishLineColor,
    contactShadow,
    skyTexture,
  ];

  return {
    asphaltColor,
    asphaltRoughness,
    kerbColor,
    gravelColor,
    grassColor,
    finishLineColor,
    contactShadow,
    skyTexture,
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
