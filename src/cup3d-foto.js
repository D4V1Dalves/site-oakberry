/* =========================================================
   Copo OAKBERRY em 3D (Three.js)
   Base: foto public/img/copo-base.webp (açaí em camadas com
   chia e granola, mirtilo, nibs de cacau e morango).
   Estilo: copo opaco, faixas onduladas e logo em relevo.
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const COR = {
  acai: '#4A1240',
  acaiEscuro: '#2E0A26',
  chia: '#DCD6E2',
  granola: '#D9A55A',
  logo: '#FBF6F2',
  mirtilo: '#1B2038',
  cacau: '#3B2418',
  morango: '#C8141E',
  morangoMiolo: '#F28C82',
};

// medidas do copo (unidades da cena)
const H = 3;          // altura do corpo
const R_TOP = 1.05;   // raio na boca
const R_BOT = 0.8;    // raio no fundo

/* ---------- utilidades ---------- */
function rng(seed) { // aleatório com semente, para o copo sair sempre igual
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/* Tira a logo branca (arara + OAK BERRY) da foto do copo.
   Pega só pixels claros e pouco saturados; na faixa da chia
   mantém só o rabo da arara (linha diagonal). */
async function extrairLogo(src) {
  const img = await loadImage(src);
  const k = img.width / 2500; // coordenadas pensadas para 2500px
  const box = { x: 1000 * k, y: 1080 * k, w: 560 * k, h: 780 * k };
  const c = document.createElement('canvas');
  c.width = Math.round(box.w); c.height = Math.round(box.h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  // rabo da arara (em coordenadas do recorte, 2500px): de (175,520) até (100,745)
  const ax = 175 * k, ay = 520 * k, bx = 100 * k, by = 745 * k;
  const chiaY = 545 * k;
  const distRabo = (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    return Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay)));
  };
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const lum = (r + g + b) / 3, sat = max - min;
    let a = Math.min(1, Math.max(0, (lum - 150) / 45)) * Math.min(1, Math.max(0, (60 - sat) / 30));
    const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width);
    if (py > chiaY && distRabo(px, py) > 26 * k) a = 0;
    a = Math.min(1, Math.max(0, (a - 0.18) / 0.4)); // deixa a logo sólida
    p[i] = p[i + 1] = p[i + 2] = 255;
    p[i + 3] = Math.round(a * 255);
  }
  // limpa pontinhos soltos: some onde a vizinhança quase não tem logo
  const w = c.width, h = c.height, R = Math.max(3, Math.round(9 * k));
  const alpha = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = p[i * 4 + 3] / 255;
  const integ = new Float32Array((w + 1) * (h + 1)); // imagem integral
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += alpha[y * w + x];
      integ[(y + 1) * (w + 1) + x + 1] = integ[y * (w + 1) + x + 1] + row;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      const sum = integ[y1 * (w + 1) + x1] - integ[y0 * (w + 1) + x1] - integ[y1 * (w + 1) + x0] + integ[y0 * (w + 1) + x0];
      if (sum / ((x1 - x0) * (y1 - y0)) < 0.22) p[(y * w + x) * 4 + 3] = 0;
    }
  }
  ctx.putImageData(d, 0, 0);
  return c;
}

/* Borda ondulada sem emenda (repete em u), com "pingos" como nos prints. */
function onda(u, seed, amp) {
  const r = rng(seed);
  const f = [2, 3, 5, 7].map((n) => ({ n, a: r() * 0.6 + 0.4, ph: r() * Math.PI * 2 }));
  let v = 0;
  for (const { n, a, ph } of f) v += Math.sin(u * Math.PI * 2 * n + ph) * a / n;
  // pingos
  const pingos = 9;
  const pu = (u * pingos) % 1;
  v -= Math.pow(Math.max(0, Math.sin(pu * Math.PI)), 10) * 1.6 * (0.5 + 0.5 * Math.sin(Math.floor(u * pingos) * 12.9898 + seed));
  return v * amp;
}

/* ---------- textura do corpo (cor + relevo) ---------- */
async function texturaCorpo() {
  const W = 2048, Hh = 1024;
  const cor = document.createElement('canvas'); cor.width = W; cor.height = Hh;
  const rel = document.createElement('canvas'); rel.width = W; rel.height = Hh;
  const c = cor.getContext('2d');
  const b = rel.getContext('2d');
  const r = rng(7);

  // açaí de fundo com granulado
  c.fillStyle = COR.acai; c.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)';
    c.fillRect(r() * W, r() * Hh, 2, 2);
  }
  b.fillStyle = '#7f7f7f'; b.fillRect(0, 0, W, Hh);

  // faixas (v = 0 no topo do canvas = topo do copo)
  // ordem da foto, de baixo pra cima: açaí, chia, açaí, granola, açaí
  const faixas = [
    { top: 0.36, bot: 0.56, cor: COR.granola, tipo: 'granola', seed: 11 },
    { top: 0.70, bot: 0.84, cor: COR.chia, tipo: 'chia', seed: 23 },
  ];
  for (const f of faixas) {
    const path = new Path2D();
    const steps = 512;
    path.moveTo(0, (f.top + onda(0, f.seed, 0.06)) * Hh);
    for (let s = 1; s <= steps; s++) { const u = s / steps; path.lineTo(u * W, (f.top + onda(u, f.seed, 0.06)) * Hh); }
    for (let s = steps; s >= 0; s--) { const u = s / steps; path.lineTo(u * W, (f.bot - onda(u, f.seed + 5, 0.05)) * Hh); }
    path.closePath();

    c.save(); c.clip(path);
    c.fillStyle = f.cor; c.fillRect(0, 0, W, Hh);
    if (f.tipo === 'granola') { // flocos e aglomerados
      for (let i = 0; i < 2600; i++) {
        const x = r() * W, y = (f.top - 0.05 + r() * (f.bot - f.top + 0.1)) * Hh, s = 3 + r() * 9;
        c.fillStyle = ['#B98034', '#E9BE73', '#C9913F', '#F2D08F'][Math.floor(r() * 4)];
        c.beginPath(); c.ellipse(x, y, s, s * (0.5 + r() * 0.5), r() * 3, 0, Math.PI * 2); c.fill();
      }
    } else { // chia: sementes escuras
      for (let i = 0; i < 3500; i++) {
        const x = r() * W, y = (f.top - 0.05 + r() * (f.bot - f.top + 0.1)) * Hh;
        c.fillStyle = r() > 0.25 ? '#2B2433' : '#8C8496';
        c.beginPath(); c.ellipse(x, y, 2.2, 1.5, r() * 3, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
    // relevo: faixa um pouco mais alta + contorno marcado
    b.fillStyle = '#9a9a9a'; b.fill(path);
    b.strokeStyle = '#5a5a5a'; b.lineWidth = 3; b.stroke(path);
  }

  // anéis horizontais (frisos da foto)
  [0.07, 0.12, 0.17, 0.92].forEach((v) => {
    b.fillStyle = '#b0b0b0'; b.fillRect(0, v * Hh - 3, W, 6);
    c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(0, v * Hh - 2, W, 3);
  });

  // logo em u = 0.5 (o corpo é girado 180° para ela ficar de frente)
  try {
    const logo = await extrairLogo(`${import.meta.env.BASE_URL}img/copo-base.webp`);
    const lh = Hh * 0.64;
    const lw = lh * (logo.width / logo.height) * 0.62; // o copo "estica" em u, compensa
    const lx = W * 0.5 - lw / 2, ly = Hh * 0.24;
    c.save(); c.shadowColor = 'rgba(40,6,34,.85)'; c.shadowBlur = 6;
    c.drawImage(logo, lx, ly, lw, lh); c.drawImage(logo, lx, ly, lw, lh); c.restore();
    // relevo da logo
    const tmp = document.createElement('canvas'); tmp.width = logo.width; tmp.height = logo.height;
    const t = tmp.getContext('2d');
    t.drawImage(logo, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = '#ffffff'; t.fillRect(0, 0, tmp.width, tmp.height);
    b.filter = 'blur(1.5px)'; b.drawImage(tmp, lx, ly, lw, lh); b.filter = 'none';
  } catch (e) {
    console.warn('logo não extraída', e);
  }

  const map = new THREE.CanvasTexture(cor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(rel);
  bump.wrapS = THREE.RepeatWrapping;
  return { map, bump };
}

/* ---------- peças ---------- */
function corpo(tex) {
  const seg = 160, hs = 120;
  const g = new THREE.CylinderGeometry(R_TOP, R_BOT, H, seg, hs, true);
  // frisos de verdade na geometria (perto da boca e do fundo)
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) + H / 2; // 0..H
    const v = 1 - y / H;           // 0 topo .. 1 fundo
    let bump = 0;
    [0.07, 0.12, 0.17, 0.92].forEach((c) => { bump += Math.exp(-(((v - c) / 0.008) ** 2)) * 0.018; });
    const x = pos.getX(i), z = pos.getZ(i);
    const len = Math.hypot(x, z) || 1;
    pos.setX(i, x + (x / len) * bump);
    pos.setZ(i, z + (z / len) * bump);
  }
  g.computeVertexNormals();
  g.rotateY(Math.PI);
  g.translate(0, H / 2, 0);
  const m = new THREE.MeshPhysicalMaterial({
    map: tex.map,
    bumpMap: tex.bump,
    bumpScale: 3,
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  return mesh;
}

function borda() { // lábio do copo
  const g = new THREE.TorusGeometry(R_TOP + 0.02, 0.045, 24, 160);
  g.rotateX(Math.PI / 2);
  const m = new THREE.MeshPhysicalMaterial({ color: COR.acaiEscuro, roughness: 0.35, clearcoat: 0.6 });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.y = H + 0.01;
  mesh.castShadow = true;
  return mesh;
}

function fundo() { // pé do copo + tampa de baixo
  const grp = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color: COR.acaiEscuro, roughness: 0.5, clearcoat: 0.3 });
  const pe = new THREE.Mesh(new THREE.CylinderGeometry(R_BOT - 0.02, R_BOT - 0.06, 0.16, 120, 1, true), m);
  pe.position.y = -0.08;
  const disco = new THREE.Mesh(new THREE.CircleGeometry(R_BOT - 0.06, 120), m);
  disco.rotation.x = Math.PI / 2; disco.position.y = -0.16;
  const anel = new THREE.Mesh(new THREE.TorusGeometry(R_BOT - 0.01, 0.025, 16, 120), m);
  anel.rotation.x = Math.PI / 2; anel.position.y = 0.0;
  pe.castShadow = disco.castShadow = true;
  grp.add(pe, disco, anel);
  return grp;
}

function domoAcai() {
  const g = new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = g.attributes.position;
  const r = rng(3);
  for (let i = 0; i < pos.count; i++) { // superfície irregular, como açaí batido
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1 + Math.sin(x * 9 + z * 4) * 0.02 + Math.sin(z * 11 - x * 3) * 0.02 + (r() - 0.5) * 0.01;
    pos.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ color: COR.acai, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.5 });
  const mesh = new THREE.Mesh(g, m);
  mesh.scale.set(R_TOP - 0.01, 0.32, R_TOP - 0.01);
  mesh.position.y = H;
  mesh.castShadow = true;
  return mesh;
}

/* altura da superfície do domo num ponto (x,z) */
function alturaDomo(x, z) {
  const rr = Math.min(1, Math.hypot(x, z) / (R_TOP - 0.01));
  return H + Math.sqrt(1 - rr * rr) * 0.32;
}

function mirtilos() {
  const grp = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color: COR.mirtilo, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color('#5E6A8C'), sheenRoughness: 0.7 });
  const coroa = new THREE.MeshStandardMaterial({ color: '#141826', roughness: 0.9 });
  const r = rng(42);
  const pts = [[-0.62, 0.1], [-0.42, -0.25], [-0.38, 0.32], [-0.7, -0.22], [-0.2, 0.05], [-0.55, 0.48], [-0.15, -0.38], [-0.82, 0.25], [-0.3, -0.62], [-0.05, 0.4]];
  pts.forEach(([x, z]) => {
    const s = 0.13 + r() * 0.03;
    const b = new THREE.Mesh(new THREE.SphereGeometry(s, 32, 24), m);
    b.scale.y = 0.85;
    b.position.set(x, alturaDomo(x, z) + s * 0.6, z);
    b.rotation.set(r() * 3, r() * 3, r() * 3);
    const c = new THREE.Mesh(new THREE.TorusGeometry(s * 0.28, s * 0.07, 8, 20), coroa);
    c.position.y = s * 0.84; c.rotation.x = Math.PI / 2;
    b.add(c);
    b.castShadow = true;
    grp.add(b);
  });
  return grp;
}

function nibs() {
  const grp = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: COR.cacau, roughness: 0.75, flatShading: true });
  const geo = new THREE.DodecahedronGeometry(0.05, 0);
  const r = rng(99);
  for (let i = 0; i < 140; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.42;
    const x = 0.05 + Math.cos(a) * d * 0.8, z = Math.sin(a) * d;
    const n = new THREE.Mesh(geo, m);
    n.scale.set(0.6 + r(), 0.4 + r() * 0.5, 0.6 + r());
    n.position.set(x, alturaDomo(x, z) + 0.02 + r() * 0.05, z);
    n.rotation.set(r() * 3, r() * 3, r() * 3);
    n.castShadow = true;
    grp.add(n);
  }
  return grp;
}

function texturaMorango() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 150, 10, 128, 140, 140);
  g.addColorStop(0, '#FBC9BF'); g.addColorStop(0.25, COR.morangoMiolo); g.addColorStop(0.6, '#E0383C'); g.addColorStop(1, COR.morango);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const r = rng(5);
  for (let i = 0; i < 40; i++) { // sementinhas na borda
    const a = r() * Math.PI * 2, d = 95 + r() * 20;
    x.fillStyle = '#F5D36A';
    x.beginPath(); x.ellipse(128 + Math.cos(a) * d, 140 + Math.sin(a) * d, 3, 2, a, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function morangos() {
  const grp = new THREE.Group();
  // fatia: contorno de morango (gota com ombros) extrudado
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(0.12, -0.3, 0.3, -0.05, 0.27, 0.16);
  s.bezierCurveTo(0.25, 0.3, 0.12, 0.34, 0, 0.3);
  s.bezierCurveTo(-0.12, 0.34, -0.25, 0.3, -0.27, 0.16);
  s.bezierCurveTo(-0.3, -0.05, -0.12, -0.3, 0, -0.42);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 32 });
  g.center();
  // UV planar para a textura do miolo
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 0.6 + 0.5, pos.getY(i) / 0.78 + 0.5);
  const tex = texturaMorango();
  const m = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const n = 5;
  for (let i = 0; i < n; i++) {
    const f = new THREE.Mesh(g, m);
    const x = 0.42 + i * 0.09, z = 0.05 - i * 0.04;
    f.position.set(x, alturaDomo(x, z) + 0.28, z);
    f.rotation.set(-0.15, -0.6 + i * 0.05, -0.18 - i * 0.07); // em leque, ponta pra cima
    f.rotateZ(Math.PI); // ponta pra cima
    f.castShadow = true;
    grp.add(f);
  }
  return grp;
}

/* ---------- cena ---------- */
export async function criarCopo(container, { fundoCor = null, sombra = true, controles = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: fundoCor === null, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = sombra;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  if (fundoCor) scene.background = new THREE.Color(fundoCor);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 1.4, 10);
  camera.lookAt(0, 0.2, 0);

  // luzes
  scene.add(new THREE.HemisphereLight('#ffffff', '#3a2a40', 0.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(4, 7, 5);
  key.castShadow = sombra;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -3; key.shadow.camera.right = 3; key.shadow.camera.top = 5; key.shadow.camera.bottom = -2;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#FFC9A0', 1.2);
  rim.position.set(-5, 3, -4);
  scene.add(rim);

  // copo
  const copo = new THREE.Group();
  const tex = await texturaCorpo();
  copo.add(corpo(tex), borda(), fundo(), domoAcai(), mirtilos(), nibs(), morangos());
  copo.position.y = -1.7;
  scene.add(copo);

  // chão que só recebe sombra
  if (sombra) {
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.28 }));
    chao.rotation.x = -Math.PI / 2; chao.position.y = -1.86; chao.receiveShadow = true;
    scene.add(chao);
  }

  let controls = null;
  if (controles) {
    const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.2, 0);
    controls.enableDamping = true;
    controls.minDistance = 5; controls.maxDistance = 16;
    controls.update();
  }

  // estado controlado de fora (rolagem / arrasto)
  const state = { rot: 0, arrasto: 0, tilt: 0 };

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(container);

  let visivel = true;
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(container);

  renderer.setAnimationLoop(() => {
    if (!visivel) return;
    copo.rotation.y = state.rot + state.arrasto;
    copo.rotation.x = state.tilt;
    controls?.update();
    renderer.render(scene, camera);
  });

  return { renderer, scene, camera, copo, state, controls };
}
