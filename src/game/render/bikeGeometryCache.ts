import * as THREE from 'three';

export interface LoftStation {
  z: number;
  cx?: number;
  cy: number;
  rx: number;
  ryTop: number;
  ryBot: number;
  /** Pinches top/bottom slightly for sculpted crease lines (1 = ellipse, <1 = taut sportbike crease). */
  pinchTop?: number;
  pinchSide?: number;
}

/**
 * Generates a smooth, watertight lofted BufferGeometry from elliptical/creased Z-stations.
 * Gives sculpted compound curvature for fuel tanks, nose cowls, tail sections, and rider torsos.
 */
export function buildLoftedShell(stations: LoftStation[], radialSegs = 16): THREE.BufferGeometry {
  const rings = stations.length;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings; r++) {
    const st = stations[r];
    const v = r / Math.max(1, rings - 1);
    const cx = st.cx ?? 0;
    const pTop = st.pinchTop ?? 1.0;
    const pSide = st.pinchSide ?? 1.0;
    for (let c = 0; c < cols; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const sT = Math.sin(theta);
      const cT = Math.cos(theta);
      const absS = Math.abs(sT);
      const absC = Math.abs(cT);
      const ry = sT >= 0 ? st.ryTop : st.ryBot;
      const x = cx + Math.sign(cT) * Math.pow(absC, pSide) * st.rx;
      const y = st.cy + Math.sign(sT) * Math.pow(absS, pTop) * ry;
      positions.push(x, y, st.z);
      uvs.push(u, v);
    }
  }

  // Winding chosen so outward normals point away from Z-axis (stations ordered from -Z to +Z)
  for (let r = 0; r < rings - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  // Front & rear center caps
  const first = stations[0];
  const frontIdx = positions.length / 3;
  positions.push(first.cx ?? 0, first.cy, first.z - 0.008);
  uvs.push(0.5, 0);
  for (let c = 0; c < radialSegs; c++) {
    indices.push(frontIdx, c, c + 1);
  }
  const last = stations[rings - 1];
  const rearBase = (rings - 1) * cols;
  const rearIdx = positions.length / 3;
  positions.push(last.cx ?? 0, last.cy, last.z + 0.008);
  uvs.push(0.5, 1);
  for (let c = 0; c < radialSegs; c++) {
    indices.push(rearIdx, rearBase + c + 1, rearBase + c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a profiled sport-bike radial tire (curved crown + sidewalls) rotated to roll around X.
 * Outer crown radius equals exactly `outerRadius` so wheels sit flush on y = 0.
 */
function buildProfiledTire(outerRadius: number, width: number, radialSegs = 28): THREE.BufferGeometry {
  const halfW = width * 0.5;
  const beadR = outerRadius * 0.625;
  const midR = outerRadius * 0.84;
  // Cross-section from left bead -> left shoulder -> rounded crown -> right shoulder -> right bead -> inner bead
  const pts = [
    new THREE.Vector2(beadR, -halfW * 0.72),
    new THREE.Vector2(midR, -halfW * 0.96),
    new THREE.Vector2(outerRadius * 0.95, -halfW * 0.68),
    new THREE.Vector2(outerRadius * 0.99, -halfW * 0.34),
    new THREE.Vector2(outerRadius, 0),
    new THREE.Vector2(outerRadius * 0.99, halfW * 0.34),
    new THREE.Vector2(outerRadius * 0.95, halfW * 0.68),
    new THREE.Vector2(midR, halfW * 0.96),
    new THREE.Vector2(beadR, halfW * 0.72),
    new THREE.Vector2(beadR * 0.96, halfW * 0.56),
    new THREE.Vector2(beadR * 0.96, -halfW * 0.56),
    new THREE.Vector2(beadR, -halfW * 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildSideFairing(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Drawn in (+forward = +X, +up = +Y) then rotated Y +90° so +X maps to -Z (bike forward).
  // Front edge sweeps back clearly behind the front wheel (axle at z=-0.74, r=0.31 -> rear edge z=-0.43)
  shape.moveTo(-0.34, 0.24);
  shape.bezierCurveTo(-0.08, 0.21, 0.14, 0.19, 0.34, 0.22); // lower belly clear of front tire
  shape.bezierCurveTo(0.41, 0.25, 0.43, 0.39, 0.47, 0.54); // tight curved front wheel cutout!
  shape.bezierCurveTo(0.54, 0.62, 0.62, 0.68, 0.66, 0.72); // sharp nose cheek sweep
  shape.bezierCurveTo(0.52, 0.74, 0.30, 0.70, 0.08, 0.64); // upper fairing shoulder
  shape.bezierCurveTo(-0.12, 0.57, -0.26, 0.47, -0.34, 0.36); // taper back to frame
  shape.closePath();

  // Sharp compact side heat-extract gill behind front wheel cutout
  const vent = new THREE.Path();
  vent.moveTo(0.18, 0.34);
  vent.lineTo(0.32, 0.39);
  vent.lineTo(0.30, 0.45);
  vent.lineTo(0.15, 0.39);
  vent.closePath();
  shape.holes.push(vent);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.046,
    curveSegments: 12,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildFrameSpar(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.28, 0.42);
  shape.bezierCurveTo(-0.12, 0.6, 0.12, 0.76, 0.48, 0.85);
  shape.lineTo(0.49, 0.77);
  shape.bezierCurveTo(0.14, 0.68, -0.06, 0.52, -0.2, 0.34);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildSwingarmArm(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.74, 0.27);
  shape.lineTo(-0.12, 0.32);
  shape.bezierCurveTo(-0.08, 0.41, -0.18, 0.45, -0.34, 0.42);
  shape.lineTo(-0.74, 0.34);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.044,
    curveSegments: 6,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildFrontFender(radius: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const rIn = radius + 0.022;
  const rOut = radius + 0.048;
  shape.absarc(0, 0, rOut, Math.PI * 0.28, Math.PI * 0.78, false);
  shape.absarc(0, 0, rIn, Math.PI * 0.78, Math.PI * 0.28, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.165,
    curveSegments: 12,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.0825);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildWindscreen(): THREE.BufferGeometry {
  const segU = 14;
  const segV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let v = 0; v <= segV; v++) {
    const t = v / segV; // 0 = front lip, 1 = rear top bubble edge
    const z = -0.82 + t * 0.42;
    const baseY = 0.8 + t * 0.25 + Math.sin(t * Math.PI) * 0.055;
    const width = 0.17 * (1 - t * 0.22);
    for (let u = 0; u <= segU; u++) {
      const s = u / segU;
      const a = (s - 0.5) * 2; // -1..1
      const x = a * width;
      const arch = (1 - a * a) * (0.095 + Math.sin(t * Math.PI) * 0.045);
      positions.push(x, baseY + arch, z);
      uvs.push(s, t);
    }
  }
  const stride = segU + 1;
  for (let v = 0; v < segV; v++) {
    for (let u = 0; u < segU; u++) {
      const i0 = v * stride + u;
      indices.push(i0, i0 + stride, i0 + 1, i0 + 1, i0 + stride, i0 + stride + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildExhaustPipe(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.23, -0.22),
    new THREE.Vector3(0.14, 0.21, 0.08),
    new THREE.Vector3(0.18, 0.27, 0.29),
    new THREE.Vector3(0.21, 0.42, 0.46),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.026, 8, false);
}

function buildRearSpring(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 5;
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(ang) * 0.032, -0.1 + t * 0.2, Math.sin(ang) * 0.032));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.008, 6, false);
}

function buildMufflerShell(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.032, -0.2),
    new THREE.Vector2(0.056, -0.14),
    new THREE.Vector2(0.06, 0.14),
    new THREE.Vector2(0.046, 0.2),
  ];
  const geo = new THREE.LatheGeometry(pts, 6);
  geo.scale(0.84, 1.0, 1.12);
  geo.rotateX(Math.PI / 2);
  return geo;
}

export interface SharedBikeGeometrySet {
  frontTireHi: THREE.BufferGeometry;
  rearTireHi: THREE.BufferGeometry;
  frontTireLo: THREE.BufferGeometry;
  rearTireLo: THREE.BufferGeometry;
  rimBarrelFront: THREE.BufferGeometry;
  rimBarrelRear: THREE.BufferGeometry;
  spoke: THREE.BufferGeometry;
  hubFront: THREE.BufferGeometry;
  hubRear: THREE.BufferGeometry;
  discFront: THREE.BufferGeometry;
  discRear: THREE.BufferGeometry;
  carrierFront: THREE.BufferGeometry;
  carrierRear: THREE.BufferGeometry;
  sprocket: THREE.BufferGeometry;

  sideFairing: THREE.BufferGeometry;
  noseCowl: THREE.BufferGeometry;
  tank: THREE.BufferGeometry;
  saddle: THREE.BufferGeometry;
  tailCowl: THREE.BufferGeometry;
  bellyPan: THREE.BufferGeometry;
  frontFender: THREE.BufferGeometry;
  windscreen: THREE.BufferGeometry;
  winglet: THREE.BufferGeometry;
  frameSpar: THREE.BufferGeometry;
  swingarmArm: THREE.BufferGeometry;
  upperFork: THREE.BufferGeometry;
  lowerFork: THREE.BufferGeometry;
  tripleClamp: THREE.BufferGeometry;
  caliper: THREE.BufferGeometry;
  clipOnBar: THREE.BufferGeometry;
  grip: THREE.BufferGeometry;
  lever: THREE.BufferGeometry;
  exhaustPipe: THREE.BufferGeometry;
  muffler: THREE.BufferGeometry;
  mufflerCap: THREE.BufferGeometry;
  rearSpring: THREE.BufferGeometry;
  engineBlock: THREE.BufferGeometry;
  rearset: THREE.BufferGeometry;
  dashPlate: THREE.BufferGeometry;
  headlight: THREE.BufferGeometry;
  taillightBar: THREE.BufferGeometry;
  rearHugger: THREE.BufferGeometry;
  subframe: THREE.BufferGeometry;
  mirrorArm: THREE.BufferGeometry;
  mirrorHead: THREE.BufferGeometry;

  // Low-LOD body silhouette
  lodBody: THREE.BufferGeometry;
  dispose: () => void;
}

export function createSharedBikeGeometries(wheelR = 0.31): SharedBikeGeometrySet {
  const noseCowl = buildLoftedShell(
    [
      { z: -0.92, cy: 0.72, rx: 0.04, ryTop: 0.045, ryBot: 0.032, pinchTop: 0.85 },
      { z: -0.82, cy: 0.74, rx: 0.14, ryTop: 0.11, ryBot: 0.075, pinchTop: 0.88, pinchSide: 0.9 },
      { z: -0.66, cy: 0.75, rx: 0.22, ryTop: 0.145, ryBot: 0.135, pinchTop: 0.92, pinchSide: 0.94 },
      { z: -0.44, cy: 0.75, rx: 0.24, ryTop: 0.155, ryBot: 0.15, pinchTop: 0.95 },
    ],
    18,
  );

  const tank = buildLoftedShell(
    [
      { z: -0.34, cy: 0.86, rx: 0.14, ryTop: 0.09, ryBot: 0.06 },
      { z: -0.14, cy: 0.9, rx: 0.215, ryTop: 0.14, ryBot: 0.09, pinchTop: 0.9, pinchSide: 0.92 },
      { z: 0.06, cy: 0.87, rx: 0.19, ryTop: 0.115, ryBot: 0.085, pinchSide: 0.86 },
      { z: 0.2, cy: 0.8, rx: 0.135, ryTop: 0.065, ryBot: 0.055 },
    ],
    16,
  );

  const saddle = buildLoftedShell(
    [
      { z: 0.14, cy: 0.765, rx: 0.13, ryTop: 0.038, ryBot: 0.035 },
      { z: 0.28, cy: 0.755, rx: 0.15, ryTop: 0.04, ryBot: 0.04 },
      { z: 0.44, cy: 0.785, rx: 0.135, ryTop: 0.036, ryBot: 0.036 },
    ],
    12,
  );

  const tailCowl = buildLoftedShell(
    [
      { z: 0.28, cy: 0.72, rx: 0.16, ryTop: 0.08, ryBot: 0.085 },
      { z: 0.46, cy: 0.785, rx: 0.165, ryTop: 0.085, ryBot: 0.075, pinchTop: 0.88 },
      { z: 0.68, cy: 0.855, rx: 0.135, ryTop: 0.07, ryBot: 0.06, pinchTop: 0.84 },
      { z: 0.89, cy: 0.9, rx: 0.065, ryTop: 0.035, ryBot: 0.028 },
    ],
    14,
  );

  const subframe = buildLoftedShell(
    [
      { z: 0.14, cy: 0.64, rx: 0.145, ryTop: 0.095, ryBot: 0.085 },
      { z: 0.36, cy: 0.69, rx: 0.135, ryTop: 0.075, ryBot: 0.065 },
      { z: 0.62, cy: 0.78, rx: 0.105, ryTop: 0.055, ryBot: 0.045 },
      { z: 0.84, cy: 0.85, rx: 0.065, ryTop: 0.03, ryBot: 0.025 },
    ],
    10,
  );

  const bellyPan = buildLoftedShell(
    [
      { z: -0.35, cy: 0.3, rx: 0.13, ryTop: 0.068, ryBot: 0.065 },
      { z: -0.06, cy: 0.27, rx: 0.185, ryTop: 0.095, ryBot: 0.092, pinchSide: 0.88 },
      { z: 0.24, cy: 0.29, rx: 0.16, ryTop: 0.08, ryBot: 0.08 },
      { z: 0.38, cy: 0.32, rx: 0.11, ryTop: 0.055, ryBot: 0.055 },
    ],
    12,
  );

  const lodBody = buildLoftedShell(
    [
      { z: -0.88, cy: 0.72, rx: 0.12, ryTop: 0.1, ryBot: 0.09 },
      { z: -0.35, cy: 0.7, rx: 0.23, ryTop: 0.24, ryBot: 0.32 },
      { z: 0.15, cy: 0.66, rx: 0.21, ryTop: 0.22, ryBot: 0.3 },
      { z: 0.56, cy: 0.78, rx: 0.18, ryTop: 0.14, ryBot: 0.12 },
      { z: 0.94, cy: 0.92, rx: 0.06, ryTop: 0.05, ryBot: 0.04 },
    ],
    10,
  );

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(0.14, -0.02);
  wingShape.lineTo(0.16, 0.03);
  wingShape.lineTo(0.02, 0.07);
  wingShape.closePath();
  const winglet = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  winglet.rotateX(Math.PI / 2);

  const discFront = new THREE.RingGeometry(wheelR * 0.33, wheelR * 0.54, 24);
  discFront.rotateY(Math.PI / 2);
  const discRear = new THREE.RingGeometry(wheelR * 0.22, wheelR * 0.38, 18);
  discRear.rotateY(Math.PI / 2);

  const carrierFront = new THREE.CylinderGeometry(wheelR * 0.33, wheelR * 0.33, 0.012, 14);
  carrierFront.rotateZ(Math.PI / 2);
  const carrierRear = new THREE.CylinderGeometry(wheelR * 0.22, wheelR * 0.22, 0.012, 12);
  carrierRear.rotateZ(Math.PI / 2);

  const sprocket = new THREE.CylinderGeometry(wheelR * 0.31, wheelR * 0.31, 0.014, 16);
  sprocket.rotateZ(Math.PI / 2);

  const rimBarrelFront = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, 0.1, 20, 1, true);
  rimBarrelFront.rotateZ(Math.PI / 2);
  const rimBarrelRear = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, 0.155, 20, 1, true);
  rimBarrelRear.rotateZ(Math.PI / 2);

  const hubFront = new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12);
  hubFront.rotateZ(Math.PI / 2);
  const hubRear = new THREE.CylinderGeometry(0.068, 0.068, 0.19, 12);
  hubRear.rotateZ(Math.PI / 2);

  const set: SharedBikeGeometrySet = {
    frontTireHi: buildProfiledTire(wheelR, 0.135, 28),
    rearTireHi: buildProfiledTire(wheelR, 0.205, 28),
    frontTireLo: buildProfiledTire(wheelR, 0.135, 16),
    rearTireLo: buildProfiledTire(wheelR, 0.205, 16),
    rimBarrelFront,
    rimBarrelRear,
    spoke: new THREE.BoxGeometry(0.022, wheelR * 0.61, 0.028),
    hubFront,
    hubRear,
    discFront,
    discRear,
    carrierFront,
    carrierRear,
    sprocket,

    sideFairing: buildSideFairing(),
    noseCowl,
    tank,
    saddle,
    tailCowl,
    bellyPan,
    frontFender: buildFrontFender(wheelR),
    windscreen: buildWindscreen(),
    winglet,
    frameSpar: buildFrameSpar(),
    swingarmArm: buildSwingarmArm(),
    upperFork: new THREE.CylinderGeometry(0.03, 0.027, 0.37, 12),
    lowerFork: new THREE.CylinderGeometry(0.022, 0.021, 0.32, 12),
    tripleClamp: new THREE.BoxGeometry(0.28, 0.028, 0.1),
    caliper: new THREE.BoxGeometry(0.044, 0.095, 0.062),
    clipOnBar: new THREE.CylinderGeometry(0.013, 0.013, 0.15, 8),
    grip: new THREE.CylinderGeometry(0.018, 0.018, 0.115, 10),
    lever: new THREE.BoxGeometry(0.11, 0.012, 0.018),
    exhaustPipe: buildExhaustPipe(),
    muffler: buildMufflerShell(),
    mufflerCap: new THREE.CylinderGeometry(0.042, 0.052, 0.075, 6).rotateX(Math.PI / 2),
    rearSpring: buildRearSpring(),
    engineBlock: buildLoftedShell(
      [
        { z: -0.26, cy: 0.45, rx: 0.17, ryTop: 0.15, ryBot: 0.14 },
        { z: 0.02, cy: 0.46, rx: 0.18, ryTop: 0.16, ryBot: 0.15 },
        { z: 0.24, cy: 0.45, rx: 0.15, ryTop: 0.14, ryBot: 0.13 },
      ],
      10,
    ),
    rearset: new THREE.CylinderGeometry(0.013, 0.013, 0.085, 8).rotateZ(Math.PI / 2),
    dashPlate: new THREE.PlaneGeometry(0.145, 0.075),
    headlight: new THREE.BoxGeometry(0.092, 0.032, 0.024),
    taillightBar: new THREE.BoxGeometry(0.16, 0.032, 0.028),
    rearHugger: buildFrontFender(wheelR + 0.01),
    subframe,
    mirrorArm: new THREE.BoxGeometry(0.018, 0.09, 0.018),
    mirrorHead: new THREE.BoxGeometry(0.085, 0.046, 0.022),

    lodBody,
    dispose: () => {
      Object.values(set).forEach((v) => {
        if (v instanceof THREE.BufferGeometry) v.dispose();
      });
    },
  };

  return set;
}
