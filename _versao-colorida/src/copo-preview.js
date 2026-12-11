import { animate } from 'animejs';
import { criarCopo } from './copo-glb.js';

// direção da câmera (normalizada) × distância calculada pelo tamanho do modelo
const dirs = {
  frente: { d: [0, 0.4, 1], rot: 0 },
  lado: { d: [0, 0.4, 1], rot: Math.PI * 0.75 },
  cima: { d: [0, 1.6, 0.6], rot: 0.3 },
  baixo: { d: [0, -0.9, 1], rot: 0.2 },
};

const { camera, controls, state, raio } = await criarCopo(document.getElementById('stage'), {
  fundoCor: '#2E3133',
  controles: true,
});

const dist = raio * 3.6;
const vistas = Object.fromEntries(Object.entries(dirs).map(([k, v]) => {
  const n = Math.hypot(...v.d);
  return [k, { cam: v.d.map((c) => (c / n) * dist), rot: v.rot }];
}));

let giro = null;
function irPara(nome) {
  document.querySelectorAll('.ui button').forEach((b) => b.classList.toggle('on', b.dataset.view === nome));
  giro?.pause(); giro = null;
  if (nome === 'girar') {
    giro = animate(state, { rot: [state.rot, state.rot + Math.PI * 2], duration: 6000, ease: 'linear', loop: true });
    return;
  }
  const v = vistas[nome];
  animate(camera.position, { x: v.cam[0], y: v.cam[1], z: v.cam[2], duration: 900, ease: 'inOutQuart', onUpdate: () => controls.update() });
  animate(state, { rot: v.rot, duration: 900, ease: 'inOutQuart' });
}

document.querySelector('.ui').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) irPara(b.dataset.view);
});

// atalho para gerar prints: copo.html?vista=lado
const q = new URLSearchParams(location.search).get('vista');
if (q && vistas[q]) {
  const v = vistas[q];
  camera.position.set(...v.cam); state.rot = v.rot; controls.update();
  document.querySelectorAll('.ui button').forEach((b) => b.classList.toggle('on', b.dataset.view === q));
}
window.__copoPronto = true;
