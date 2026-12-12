/* =========================================================
   OAKBERRY — versão limpa
   Movimento discreto: títulos sobem por linha, blocos aparecem
   ao entrar na tela, bagas de açaí 3D e bowl 3D girando.
   ========================================================= */
import { animate, onScroll, stagger, utils } from 'animejs';
import produtos from './produtos.json';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function aoVer(el, cb, { limiar = 0.2, margem = '0px' } = {}) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { cb(e.target); io.unobserve(e.target); }
  }), { threshold: limiar, rootMargin: margem });
  io.observe(el);
}

/* ---------- cabeçalho ganha fundo depois da abertura ---------- */
const topo = $('.topo');
const marcarTopo = () => topo.classList.toggle('rolou', scrollY > innerHeight * 0.85);
addEventListener('scroll', marcarTopo, { passive: true });
marcarTopo();

/* ---------- produtos: abas + vitrine ---------- */
const abas = $('.abas');
const vitrine = $('.vitrine');
$('.produtos__total').textContent = produtos.reduce((n, c) => n + c.itens.length, 0);

abas.innerHTML = produtos.map((c, i) =>
  `<button class="aba" role="tab" aria-selected="${i === 0}" data-cat="${c.cat}">${c.cat}</button>`
).join('');

function mostrar(cat) {
  const c = produtos.find((p) => p.cat === cat);
  vitrine.innerHTML = c.itens.map((p) => `
    <a class="produto" href="https://www.oakberry.com.br/?country=BR#products" target="_blank" rel="noopener">
      <div class="produto__foto"><img src="${import.meta.env.BASE_URL}${p.img.slice(1)}" alt="${p.nome} — ${p.sub}" loading="lazy" /></div>
      <div class="produto__info">
        <span>${p.nome.charAt(0)}${p.nome.slice(1).toLowerCase()}</span><span>${p.tam}</span>
        <span>${p.sub}</span><span>${p.cal && p.cal !== '0' ? p.cal : ''}</span>
      </div>
    </a>`).join('');
  vitrine.scrollLeft = 0;
  if (!reduce) animate('.produto', { opacity: [0, 1], y: [24, 0], duration: 600, delay: stagger(60), ease: 'outQuart' });
}
mostrar(produtos[0].cat);

abas.addEventListener('click', (e) => {
  const b = e.target.closest('.aba');
  if (!b || b.getAttribute('aria-selected') === 'true') return;
  $$('.aba', abas).forEach((x) => x.setAttribute('aria-selected', x === b));
  mostrar(b.dataset.cat);
});

/* ---------- bagas de açaí 3D (carregadas quando chegam perto) ---------- */
const carregarBagas = (el, opcoes) => aoVer(el, async () => {
  try {
    const { criarBagas } = await import('./acai-3d.js');
    criarBagas(el, opcoes);
  } catch (err) { console.warn('Bagas 3D indisponíveis', err); }
}, { limiar: 0, margem: '300px' });

// hover nas bagas da abertura: fotos do trabalho do Eduardo Crepaldi (Behance) para a OAKBERRY
const galeria = [
  ...Array.from({ length: 8 }, (_, i) => `post-${i + 1}.webp`),
  'story-1.webp', 'story-2.webp', 'story-3.webp',
].map((f) => `${import.meta.env.BASE_URL}img/behance/${f}`);
carregarBagas($('.abertura__bagas'), { quantidade: 16, queda: 0.22, tamanho: [0.28, 0.62], semente: 3, galeria });
carregarBagas($('.respeito__bagas'), { quantidade: 26, queda: 0.55, tamanho: [0.25, 0.75], semente: 11 });

/* ---------- bowl 3D na seção escura ---------- */
const bowl = $('.escura__bowl');
aoVer(bowl, async () => {
  try {
    const { criarCopo } = await import('./copo-glb.js');
    const { state } = await criarCopo(bowl, { sombra: true, chao: false, escuro: true, luzDireita: true, enquadre: 0.72, elevacao: 0.42 });
    // em diagonal: boca do bowl virada para a luz da direita
    state.incl = -0.32;
    state.tilt = 0.12;
    if (!reduce) {
      animate(state, {
        rot: [-0.8, Math.PI * 1.2],
        y: [-0.25, 0.1], // sobe pouco: a base continua escondida pela próxima seção
        ease: 'linear',
        autoplay: onScroll({ target: '.escura', enter: 'bottom top', leave: 'top bottom', sync: 0.4 }),
      });
    }
    // arrastar para girar
    let x0 = null;
    bowl.addEventListener('pointerdown', (e) => { x0 = e.clientX - state.arrasto * 200; bowl.setPointerCapture(e.pointerId); });
    bowl.addEventListener('pointermove', (e) => { if (x0 !== null) state.arrasto = (e.clientX - x0) / 200; });
    const soltar = () => {
      if (x0 === null) return;
      x0 = null;
      if (!reduce) animate(state, { arrasto: 0, duration: 1200, ease: 'outElastic(1, .7)' });
      else state.arrasto = 0;
    };
    bowl.addEventListener('pointerup', soltar);
    bowl.addEventListener('pointercancel', soltar);
  } catch (err) { console.warn('Bowl 3D indisponível', err); }
}, { limiar: 0, margem: '400px' });

/* ======================================================
   MOVIMENTO (pulado se prefers-reduced-motion)
   ====================================================== */
if (!reduce) {
  // títulos: cada linha sobe por trás da máscara
  const linhas = (raiz) => $$('.linha > span', raiz);
  utils.set($$('.linha > span'), { y: '105%' });
  const subir = (raiz, atraso = 0) =>
    animate(linhas(raiz), { y: ['105%', '0%'], duration: 1100, delay: stagger(110, { start: atraso }), ease: 'outExpo' });

  subir($('.abertura'), 150);
  animate(['.abertura__nota', '.mini-card'], { opacity: [0, 1], y: [12, 0], duration: 800, delay: stagger(100, { start: 900 }), ease: 'outQuart' });
  aoVer($('.respeito'), (el) => subir(el), { limiar: 0.3 });

  // blocos aparecem ao entrar na tela
  $$('[data-sobe]').forEach((el) => {
    utils.set(el, { opacity: 0, y: 30 });
    aoVer(el, () => animate(el, { opacity: 1, y: 0, duration: 900, ease: 'outQuart' }));
  });

  // foto: leve parallax
  animate('.foto__img', {
    y: ['-6%', '6%'], ease: 'linear',
    autoplay: onScroll({ target: '.foto', enter: 'bottom top', leave: 'top bottom', sync: 0.5 }),
  });
}
