/* =========================================================
   Copo OAKBERRY em 3D (Three.js)
   Réplica do modelo "Oak Berry Acai Cup" (Meshy): copo roxo
   afunilado, faixa coral e faixa pêssego onduladas com pingos,
   logo branca em relevo (arara com olho coral) e açaí em domo
   com um anel de rodelas de banana.
   A logo é extraída da foto public/img/copo-base.webp.
   (A versão anterior, baseada na foto, está em cup3d-foto.js.)
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const COR = {
  acai: '#55287A',
  acaiEscuro: '#3E1A5C',
  coral: '#E35E63',
  pessego: '#F3B67E',
  banana: '#EDC955',
  logo: '#F7F2EE',
  olho: '#E86A6C',
};

// medidas do copo (unidades da cena)
const H = 3.05;       // altura do corpo
const R_TOP = 1.0;    // raio na boca
const R_BOT = 0.66;   // raio no fundo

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
  const w = c.width, h = c.height, R = Math.max(4, Math.round(14 * k));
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
      if (sum / ((x1 - x0) * (y1 - y0)) < 0.32) p[(y * w + x) * 4 + 3] = 0;
    }
  }
  // olho coral: preenche os "buracos" fechados na parte de cima (cabeça da arara)
  const fora = new Uint8Array(w * h);
  const fila = [];
  for (let x = 0; x < w; x++) { fila.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { fila.push(y * w, y * w + w - 1); }
  while (fila.length) {
    const i = fila.pop();
    if (fora[i] || p[i * 4 + 3] > 120) continue;
    fora[i] = 1;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) fila.push(i - 1); if (x < w - 1) fila.push(i + 1);
    if (y > 0) fila.push(i - w); if (y < h - 1) fila.push(i + w);
  }
  const olho = [0xE8, 0x6A, 0x6C];
  for (let y = 0; y < h * 0.35; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!fora[i] && p[i * 4 + 3] <= 120) { p[i * 4] = olho[0]; p[i * 4 + 1] = olho[1]; p[i * 4 + 2] = olho[2]; p[i * 4 + 3] = 255; }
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

  const granulado = (alpha) => { // leve textura de plástico fosco
    for (let i = 0; i < 7000; i++) {
      c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
      c.fillRect(r() * W, r() * Hh, 2, 2);
    }
  };

  c.fillStyle = COR.acai; c.fillRect(0, 0, W, Hh);
  b.fillStyle = '#7f7f7f'; b.fillRect(0, 0, W, Hh);

  // faixas (v = 0 no topo do canvas = boca do copo)
  const faixas = [
    { top: 0.13, bot: 0.40, cor: COR.coral, seed: 11 },
    { top: 0.64, bot: 0.84, cor: COR.pessego, seed: 23 },
  ];
  for (const f of faixas) {
    const path = new Path2D();
    const steps = 600;
    // passa um pouco das bordas (u < 0 e u > 1) para não marcar a emenda do cilindro
    const ext = 20;
    path.moveTo(-ext / steps * W, (f.top + onda(1 - ext / steps, f.seed, 0.05)) * Hh);
    for (let s = -ext + 1; s <= steps + ext; s++) { const u = s / steps; path.lineTo(u * W, (f.top + onda((u + 1) % 1, f.seed, 0.05)) * Hh); }
    for (let s = steps + ext; s >= -ext; s--) { const u = s / steps; path.lineTo(u * W, (f.bot - onda((u + 1) % 1, f.seed + 5, 0.055)) * Hh); }
    path.closePath();
    c.fillStyle = f.cor; c.fill(path);
    // sombra interna sutil na borda, como tinta grossa
    c.save(); c.clip(path); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 10; c.stroke(path); c.restore();
    // relevo: faixa elevada com borda arredondada
    b.save(); b.filter = 'blur(3px)'; b.fillStyle = '#b4b4b4'; b.fill(path); b.restore();
  }
  granulado(0.03);

  // logo na frente (u = 0.5; o corpo é girado 180° para ela ficar de frente)
  try {
    const logo = await extrairLogo(`${import.meta.env.BASE_URL}img/copo-base.webp`);
    const lh = Hh * 0.56;
    const lw = lh * (logo.width / logo.height) * 1.1; // compensa a proporção do cilindro
    const lx = W * 0.5 - lw / 2, ly = Hh * 0.2;
    // engrossa a logo (desenha em volta) para ficar mais encorpada, como no modelo
    const grossa = document.createElement('canvas'); grossa.width = logo.width; grossa.height = logo.height;
    const gx = grossa.getContext('2d');
    const e = Math.max(1, logo.width / 260);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) gx.drawImage(logo, Math.cos(a) * e, Math.sin(a) * e);
    gx.drawImage(logo, 0, 0);
    // "AÇAÍ BOWLS" pequeno, embaixo do BERRY
    gx.fillStyle = COR.logo;
    gx.font = `700 ${Math.round(logo.height * 0.035)}px "Roboto Slab", Georgia, serif`;
    gx.save(); gx.translate(logo.width * 0.55, logo.height * 0.735); gx.rotate(-0.17);
    gx.textAlign = 'center'; gx.fillText('AÇAÍ BOWLS', 0, 0); gx.restore();

    c.save(); c.shadowColor = 'rgba(30,8,45,.55)'; c.shadowBlur = 5; c.shadowOffsetY = 3;
    c.drawImage(grossa, lx, ly, lw, lh); c.restore();
    // relevo da logo (bem mais alta que as faixas)
    const tmp = document.createElement('canvas'); tmp.width = grossa.width; tmp.height = grossa.height;
    const t = tmp.getContext('2d');
    t.drawImage(grossa, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = '#ffffff'; t.fillRect(0, 0, tmp.width, tmp.height);
    b.filter = 'blur(2px)'; b.drawImage(tmp, lx, ly, lw, lh); b.filter = 'none';
  } catch (err) {
    console.warn('logo não extraída', err);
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
    bump += Math.exp(-(((v - 0.985) / 0.01) ** 2)) * 0.02; // degrauzinho perto do pé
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
    bumpScale: 4,
    roughness: 0.55,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  return mesh;
}

function borda() { // lábio do copo
  const g = new THREE.TorusGeometry(R_TOP + 0.03, 0.065, 24, 160);
  g.rotateX(Math.PI / 2);
  const m = new THREE.MeshPhysicalMaterial({ color: COR.acai, roughness: 0.5, clearcoat: 0.3 });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.y = H + 0.02;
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
  const m = new THREE.MeshPhysicalMaterial({ color: COR.acaiEscuro, roughness: 0.6, clearcoat: 0.35, clearcoatRoughness: 0.5 });
  const mesh = new THREE.Mesh(g, m);
  mesh.scale.set(R_TOP - 0.02, 0.5, R_TOP - 0.02);
  mesh.position.y = H;
  mesh.castShadow = true;
  return mesh;
}

/* altura da superfície do domo num ponto (x,z) */
function alturaDomo(x, z) {
  const rr = Math.min(1, Math.hypot(x, z) / (R_TOP - 0.01));
  return H + Math.sqrt(1 - rr * rr) * 0.5;
}

function bananas() {
  // anel de rodelas grossas, levemente tortas, inclinadas para fora (como no modelo)
  const grp = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 40, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { // achata as faces: rodela, não bola
    const y = pos.getY(i);
    pos.setY(i, Math.sign(y) * Math.pow(Math.abs(y), 0.55));
  }
  geo.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ color: COR.banana, roughness: 0.6, sheen: 0.3, sheenColor: new THREE.Color('#FFF1B0') });
  const r = rng(17);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    const d = 0.66;
    const s = new THREE.Mesh(geo, m);
    s.scale.set(0.3 + r() * 0.04, 0.17, 0.27 + r() * 0.04);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    s.position.set(x, H + 0.3 + r() * 0.05, z);
    s.rotation.y = -a;
    s.rotateZ(1.05 + (r() - 0.5) * 0.25); // em pé, inclinada para fora
    s.rotateX((r() - 0.5) * 0.3);
    s.castShadow = true;
    grp.add(s);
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
  copo.add(corpo(tex), borda(), fundo(), domoAcai(), bananas());
  copo.position.y = -1.7;
  scene.add(copo);

  // chão que só recebe sombra
  if (sombra) {
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.22 }));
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
