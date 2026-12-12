/* =========================================================
   Bagas de açaí em 3D (partículas)
   Esfera roxa brilhante com uma covinha no topo e a coroinha
   (sépalas) escura. Usa InstancedMesh: dezenas de bagas em
   duas chamadas de desenho.
   criarBagas(container, opções) → { parar() }
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/* ---------- geometria: baga ---------- */
function geoBaga() {
  let g = new THREE.SphereGeometry(1, 64, 48);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g); // costura a emenda da esfera (sem linha no sombreado)
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = Math.acos(THREE.MathUtils.clamp(v.y, -1, 1)); // ângulo a partir do topo
    let r = 1;
    if (t < 0.5) r -= ((1 - t / 0.5) ** 2) * 0.24;              // covinha onde fica a coroa
    if (t >= 0.5 && t < 0.62) r += Math.sin(((t - 0.5) / 0.12) * Math.PI) * 0.015; // borda da covinha
    r *= 1 + 0.004 * Math.sin(v.x * 5.1 + v.z * 3.3);           // quase lisa
    v.multiplyScalar(r);
    v.y *= 0.96;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/* ---------- geometria: coroinha (6 sépalas pontudas) ---------- */
function geoCoroa() {
  const g = new THREE.CylinderGeometry(0.24, 0.1, 0.14, 120, 4, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const h = (y + 0.07) / 0.14;                 // 0 embaixo, 1 em cima
    const ponta = Math.abs(Math.cos(a * 3)) ** 2.5; // 6 sépalas largas
    const s = 1 + h * (0.3 * ponta - 0.08);
    p.setXYZ(i, x * s, y + h * ponta * 0.04 - h * (1 - ponta) * 0.04, z * s);
  }
  g.computeVertexNormals();
  g.translate(0, 0.88, 0);
  // miolo escuro no fundo da covinha
  const miolo = new THREE.CircleGeometry(0.12, 32);
  miolo.rotateX(-Math.PI / 2);
  miolo.translate(0, 0.8, 0);
  const junto = mergeSimples([g, miolo]);
  return junto;
}

// junta geometrias não indexadas (evita importar BufferGeometryUtils)
function mergeSimples(lista) {
  const partes = lista.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = partes.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let o = 0;
  for (const g of partes) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return r;
}

export function criarBagas(container, {
  quantidade = 48,
  queda = 0.35,        // velocidade com que as bagas descem (0 = só flutuam)
  tamanho = [0.32, 0.7],
  profundidade = [-5, 2.5],
  semente = 3,
  rolagem = true,      // desloca o grupo conforme a página rola
  galeria = null,      // lista de imagens: passar o mouse numa baga mostra uma delas
} = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(3, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#C9A3FF', 1.2);
  rim.position.set(-6, -2, -3);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  const matBaga = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.38, metalness: 0,
    clearcoat: 0.8, clearcoatRoughness: 0.22,
    sheen: 0.12, sheenColor: new THREE.Color('#8E5FA0'), sheenRoughness: 0.6,
  });
  const matCoroa = new THREE.MeshStandardMaterial({ color: '#57242A', roughness: 0.75, side: THREE.DoubleSide });

  const bagas = new THREE.InstancedMesh(geoBaga(), matBaga, quantidade);
  const coroas = new THREE.InstancedMesh(geoCoroa(), matCoroa, quantidade);
  scene.add(bagas, coroas);

  const tons = ['#1E0A20', '#2A0F2C', '#331435', '#24102A', '#3A1A3C'].map((c) => new THREE.Color(c));
  const r = rng(semente);
  const meia = { w: 8, h: 5 };
  const itens = Array.from({ length: quantidade }, (_, i) => {
    bagas.setColorAt(i, tons[i % tons.length]);
    return {
      p: new THREE.Vector3(),
      base: new THREE.Vector3(),
      empurra: new THREE.Vector3(),
      ultimo: new THREE.Vector3(),       // empurrão do quadro anterior
      w: new THREE.Vector3(),            // giro causado pelo cursor (rad/s)
      extra: new THREE.Quaternion(),     // giro acumulado pelo cursor
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3)),
      giro: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      vg: 0.15 + r() * 0.5,
      s: tamanho[0] + r() * (tamanho[1] - tamanho[0]),
      z: profundidade[0] + r() * (profundidade[1] - profundidade[0]),
      fase: r() * Math.PI * 2,
      ux: r(), uy: r(),
      vq: 0.6 + r() * 0.8,
    };
  });
  bagas.instanceColor.needsUpdate = true;

  // área visível no plano z → espalha as bagas por toda a tela
  function medir() {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const alt = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    meia.h = alt / 2 + 1;
    meia.w = (alt * camera.aspect) / 2 + 1;
    itens.forEach((it) => {
      const k = (camera.position.z - it.z) / camera.position.z; // mais fundo = área maior
      it.base.set((it.ux * 2 - 1) * meia.w * k, (it.uy * 2 - 1) * meia.h * k, it.z);
    });
  }
  medir();
  new ResizeObserver(medir).observe(container);

  // cursor empurra as bagas
  const mouse = new THREE.Vector2(9, 9), alvo = new THREE.Vector3();
  const ray = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const aoMover = (e) => {
    const b = container.getBoundingClientRect();
    mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
  };
  window.addEventListener('pointermove', aoMover, { passive: true });
  const aoSair = () => mouse.set(9, 9);
  document.addEventListener('pointerleave', aoSair);

  // hover: a baga sob o cursor para de fugir, cresce e mostra uma foto
  let cartao = null, fotoCartao = null, sobre = -1;
  const ptr = { x: 0, y: 0 };
  const guardarPtr = (e) => { if (e.pointerType !== 'touch') { ptr.x = e.clientX; ptr.y = e.clientY; } else mouse.set(9, 9); };
  if (galeria?.length) {
    galeria.forEach((src) => { new Image().src = src; }); // pré-carrega
    cartao = document.createElement('div');
    cartao.className = 'baga-foto';
    cartao.setAttribute('aria-hidden', 'true');
    fotoCartao = document.createElement('img');
    fotoCartao.alt = '';
    cartao.appendChild(fotoCartao);
    (container.parentElement || container).appendChild(cartao);
    window.addEventListener('pointermove', guardarPtr, { passive: true });
  }
  function marcar(i) {
    if (i === sobre || !cartao) return;
    sobre = i;
    const sec = container.parentElement || container;
    if (i < 0) { cartao.classList.remove('baga-foto--on'); sec.style.cursor = ''; return; }
    fotoCartao.src = galeria[i % galeria.length];
    cartao.classList.add('baga-foto--on');
    sec.style.cursor = 'pointer';
  }
  function posicionarCartao() {
    if (!cartao || sobre < 0) return;
    const b = (container.parentElement || container).getBoundingClientRect();
    const w = cartao.offsetWidth, h = cartao.offsetHeight;
    let x = ptr.x - b.left + 24, y = ptr.y - b.top - h / 2;
    if (x + w > b.width - 12) x = ptr.x - b.left - w - 24; // vira para a esquerda perto da borda
    y = Math.max(70, Math.min(y, b.height - h - 12));
    cartao.style.transform = `translate(${x}px, ${y}px)`;
  }

  let visivel = true;
  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }, { rootMargin: '100px' });
  io.observe(container);

  const m = new THREE.Matrix4(), qd = new THREE.Quaternion(), esc = new THREE.Vector3(), tmp = new THREE.Vector3();
  const passo = new THREE.Vector3(), eixo = new THREE.Vector3(), qr = new THREE.Quaternion();
  let antes = performance.now();
  let t = 0;
  function quadro() {
    if (!visivel) return;
    const agora = performance.now();
    const dt = Math.min((agora - antes) / 1000, 0.05);
    antes = agora;
    if (!reduce) t += dt;
    ray.setFromCamera(mouse, camera);
    ray.ray.intersectPlane(plano, alvo);

    // deslocamento pela rolagem: bagas sobem um pouco conforme a seção passa
    let desl = 0;
    if (rolagem && !reduce) {
      const b = container.getBoundingClientRect();
      desl = (-b.top / innerHeight) * 2.2;
    }

    // qual baga está sob o cursor (a mais perto da câmera)
    let achou = -1;
    if (cartao) {
      let perto = Infinity;
      itens.forEach((it, i) => {
        const r2 = (it.s * (it.cresce || 1)) ** 2;
        if (ray.ray.distanceSqToPoint(it.p) < r2) {
          const d = it.p.distanceToSquared(camera.position);
          if (d < perto) { perto = d; achou = i; }
        }
      });
      marcar(achou);
      posicionarCartao();
    }

    itens.forEach((it, i) => {
      it.cresce = THREE.MathUtils.lerp(it.cresce || 1, i === achou ? 1.15 : 1, 0.15);
      // queda contínua com volta pelo topo
      let y = it.base.y - t * queda * it.vq + desl * (1 + it.z * 0.08);
      const faixa = meia.h * 2 + 2;
      y = ((((y + meia.h + 1) % faixa) + faixa) % faixa) - meia.h - 1;
      it.p.set(
        it.base.x + Math.sin(t * 0.4 + it.fase) * 0.35,
        y + Math.cos(t * 0.5 + it.fase) * 0.2,
        it.base.z,
      );
      // empurrão do cursor (só perto do plano da frente)
      tmp.copy(it.p).sub(alvo); tmp.z = 0;
      const d = tmp.length(), raio = 2.4;
      if (i === achou) it.empurra.multiplyScalar(0.9); // a baga em hover fica parada sob o cursor
      else if (d < raio && it.z > -2.5) it.empurra.lerp(tmp.normalize().multiplyScalar((1 - d / raio) * 1.6), 0.12);
      else it.empurra.multiplyScalar(0.94);
      it.p.add(it.empurra);

      // empurrada faz a baga rolar: gira em torno do eixo perpendicular ao movimento
      passo.subVectors(it.empurra, it.ultimo);
      it.ultimo.copy(it.empurra);
      if (!reduce) {
        if (passo.dot(it.empurra) > 0) it.w.add(eixo.set(-passo.y, passo.x, 0).multiplyScalar(5 / it.s));
        it.w.multiplyScalar(Math.pow(0.08, dt)); // perde força em ~1 s
        const ang = it.w.length() * dt;
        if (ang > 1e-5) {
          qr.setFromAxisAngle(eixo.copy(it.w).normalize(), ang);
          it.extra.premultiply(qr);
        }
      }

      qd.setFromAxisAngle(it.giro, t * it.vg + it.fase);
      qd.multiply(it.q).premultiply(it.extra);
      esc.setScalar(it.s * it.cresce);
      m.compose(it.p, qd, esc);
      bagas.setMatrixAt(i, m);
      coroas.setMatrixAt(i, m);
    });
    bagas.instanceMatrix.needsUpdate = true;
    coroas.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(quadro);

  return {
    parar() {
      renderer.setAnimationLoop(null);
      io.disconnect();
      window.removeEventListener('pointermove', aoMover);
      window.removeEventListener('pointermove', guardarPtr);
      document.removeEventListener('pointerleave', aoSair);
      cartao?.remove();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
