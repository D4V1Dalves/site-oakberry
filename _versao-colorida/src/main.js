import {
  animate,
  createTimeline,
  createDrawable,
  createAnimatable,
  onScroll,
  splitText,
  stagger,
  utils,
} from 'animejs';
import produtos from './produtos.json';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(any-pointer: fine)').matches;
const POP = 'outBack(2.2)'; // aproxima cubic-bezier(.175,.885,.32,1.6)

if (reduce) document.documentElement.classList.add('no-motion');

/* ---------- helpers ---------- */
function inView(el, cb, threshold = 0.25) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { cb(e.target); io.unobserve(e.target); }
    });
  }, { threshold });
  io.observe(el);
}

/* ---------- Produtos (render) ---------- */

const filtersEl = $('.products__filters');
const gridEl = $('.grid');
const descEl = $('.products__desc span');
let catAtual = produtos[0].cat;

filtersEl.innerHTML = produtos.map((c, i) =>
  `<button class="pill${i === 0 ? ' is-active' : ''}" role="tab" aria-selected="${i === 0}" data-cat="${c.cat}">${c.cat}</button>`
).join('');

function renderGrid(cat) {
  const c = produtos.find((p) => p.cat === cat);
  descEl.textContent = c.desc;
  gridEl.innerHTML = c.itens.map((p, i) => `
    <a class="prod" href="https://www.oakberry.com.br/?country=BR#products" target="_blank" rel="noopener">
      <div class="prod__media">
        <img class="prod__img" src="${p.img}" alt="${p.nome} — ${p.sub}" loading="lazy" />
      </div>
      <div class="prod__meta">
        <div class="prod__row"><span class="prod__name">${p.nome}</span><span class="prod__size">${p.tam}</span></div>
        <p class="prod__sub">${p.sub}${p.cal && p.cal !== '0' ? ` · ${p.cal}` : ''}</p>
      </div>
    </a>`).join('');
}

function setCategoria(cat, animado = true) {
  if (cat === catAtual && animado) return;
  catAtual = cat;
  $$('.pill', filtersEl).forEach((b) => {
    const on = b.dataset.cat === cat;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', on);
  });
  if (reduce || !animado) { renderGrid(cat); return; }
  animate('.prod', {
    opacity: 0, y: 20, duration: 200, ease: 'inQuad', delay: stagger(30),
    onComplete: () => {
      renderGrid(cat);
      animate('.prod', { opacity: [0, 1], y: [30, 0], duration: 500, ease: 'outQuart', delay: stagger(70) });
    },
  });
}

filtersEl.addEventListener('click', (e) => {
  const b = e.target.closest('.pill');
  if (b) setCategoria(b.dataset.cat);
});
$$('[data-cat]').forEach((a) => {
  if (a.closest('.products__filters')) return;
  a.addEventListener('click', () => setCategoria(a.dataset.cat));
});
renderGrid(catAtual);

/* ---------- Galeria (render) ---------- */
const mosaico = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => `/img/mosaic${n}.webp`);
const faixa = 'Antioxidante • Vegano • Sem Xarope • Livre de Corantes • ';
const cards = [];
mosaico.forEach((src, i) => {
  cards.push(`<div class="social__card"><img src="${src}" alt="" loading="lazy" /></div>`);
  if (i % 4 === 1) {
    cards.push(`<div class="social__card social__card--brand${i % 8 === 1 ? '' : ' is-yellow'}"><img src="/img/arara.webp" alt="" loading="lazy" /><b>${faixa.repeat(4)}</b></div>`);
  }
});
$('.social__track').innerHTML = cards.join('') + cards.join(''); // duplicado para o loop

/* ---------- Copo 3D (Three.js carregado só quando chega perto) ---------- */
const spin3d = $('.spin__3d');
inView(spin3d, async () => {
  try {
    const { criarCopo } = await import('./copo-glb.js'); // modelo .glb (o copo procedural está em cup3d.js)
    const { state } = await criarCopo(spin3d, { sombra: true, chao: false, escuro: true, enquadre: 0.72 });
    spin3d.classList.add('is-3d');
    if (!reduce) {
      // entrada: sobe de baixo, em diagonal, conforme a seção chega
      animate(state, {
        y: [-6, 0],
        x: [-2.2, 0],
        incl: [0.55, 0.22], // termina levemente inclinado
        ease: 'outQuad',
        autoplay: onScroll({ target: '.spin', enter: 'bottom top', leave: 'top top', sync: 0.6 }),
      });
      // rolagem = uma volta inteira + leve inclinação
      animate(state, {
        rot: [-0.6, Math.PI * 2 - 0.6],
        tilt: [0.18, -0.08],
        ease: 'linear',
        autoplay: onScroll({ target: '.spin', enter: 'top top', leave: 'bottom bottom', sync: 0.5 }),
      });
    }
    // arrastar para girar (solta e volta com mola)
    let x0 = null;
    spin3d.addEventListener('pointerdown', (e) => { x0 = e.clientX - state.arrasto * 200; spin3d.setPointerCapture(e.pointerId); });
    spin3d.addEventListener('pointermove', (e) => { if (x0 !== null) state.arrasto = (e.clientX - x0) / 200; });
    const soltar = () => {
      if (x0 === null) return;
      x0 = null;
      if (!reduce) animate(state, { arrasto: 0, duration: 1200, ease: 'outElastic(1, .6)' });
      else state.arrasto = 0;
    };
    spin3d.addEventListener('pointerup', soltar);
    spin3d.addEventListener('pointercancel', soltar);
  } catch (e) {
    console.warn('Copo 3D indisponível, usando a foto', e); // a foto já está no lugar
  }
}, 0);

/* ---------- Cabeçalho, gaveta, megamenu ---------- */
const header = $('.header');
const onScrollHeader = () => header.classList.toggle('is-stuck', window.scrollY > 40);
window.addEventListener('scroll', onScrollHeader, { passive: true });
onScrollHeader();

$('.header__burger').addEventListener('click', (e) => {
  const open = document.body.classList.toggle('drawer-open');
  e.currentTarget.setAttribute('aria-expanded', open);
  $('.drawer').setAttribute('aria-hidden', !open);
  if (open && !reduce) {
    animate('.drawer nav a', { opacity: [0, 1], x: [-30, 0], delay: stagger(50, { start: 150 }), duration: 450, ease: 'outQuart' });
  }
});
$$('.drawer a').forEach((a) => a.addEventListener('click', () => {
  document.body.classList.remove('drawer-open');
  $('.header__burger').setAttribute('aria-expanded', false);
}));

/* ---------- Acordeão ---------- */
$$('.acc__item').forEach((item) => {
  $('.acc__head', item).addEventListener('click', () => {
    const abrir = !item.classList.contains('is-open');
    $$('.acc__item.is-open').forEach((o) => { if (o !== item) toggleAcc(o, false); });
    toggleAcc(item, abrir);
  });
});
function toggleAcc(item, abrir) {
  const body = $('.acc__body', item);
  const head = $('.acc__head', item);
  head.setAttribute('aria-expanded', abrir);
  if (reduce) { item.classList.toggle('is-open', abrir); body.style.height = abrir ? 'auto' : '0px'; return; }
  const from = body.offsetHeight;
  item.classList.toggle('is-open', abrir);
  const to = abrir ? body.scrollHeight : 0;
  animate(body, {
    height: [from, to], duration: 450, ease: 'inOutQuart',
    onComplete: () => { body.style.height = abrir ? 'auto' : '0px'; },
  });
}


/* ======================================================
   MOVIMENTO (pulado se prefers-reduced-motion)
   ====================================================== */
if (!reduce) {
  /* Letreiros: loop horizontal contínuo */
  $$('[data-marquee]').forEach((track) => {
    track.innerHTML += track.innerHTML; // duplica para fechar o loop
    const speed = Number(track.dataset.marquee) || 50; // px/s
    const dist = track.scrollWidth / 2;
    animate(track, { x: [0, -dist], duration: (dist / speed) * 1000, ease: 'linear', loop: true });
  });
  const socialTrack = $('.social__track');
  animate(socialTrack, { x: [0, () => -socialTrack.scrollWidth / 2], duration: 70000, ease: 'linear', loop: true });

  /* Títulos: letras surgindo (scale 0 → 1, 0.03s por letra) */
  const titles = $$('[data-title]').map((el) => {
    const split = splitText(el, { words: { class: 'w' }, chars: { class: 'c' } });
    utils.set(split.chars, { scale: 0 });
    return { el, chars: split.chars };
  });
  const playTitle = ({ chars }) => animate(chars, { scale: [0, 1], duration: 400, ease: POP, delay: stagger(30) });

  /* Parágrafos: sobem por trás da máscara */
  const reveals = $$('[data-reveal] > span');
  utils.set(reveals, { y: '110%', rotate: 5, transformOrigin: 'left top' });
  const playReveal = (el) => animate(el, { y: '0%', rotate: 0, duration: 600, ease: 'inOutQuad', delay: 150 });

  /* Pop: arara, plantas, selos */
  const pops = $$('[data-pop]');
  utils.set(pops, { scale: 0 });
  const playPop = (el) => animate(el, { scale: [0, 1], duration: 900, ease: 'outElastic(1, .55)', delay: 250 });

  /* Tudo que está no hero / primeira dobra espera o loader */
  const comecar = () => {
    titles.forEach((t) => inView(t.el, () => playTitle(t), 0.2));
    reveals.forEach((el) => inView(el.parentElement, () => playReveal(el), 0.2));
    pops.forEach((el) => inView(el, playPop, 0.3));
    animate('.hero .cta', { opacity: [0, 1], y: [30, 0], duration: 700, delay: 350, ease: 'outQuart' });
  };

  /* Manifesto: palavras acendem conforme a rolagem (a "cortina") */
  const wipe = $('[data-wipe]');
  const wipeWords = splitText(wipe, { words: { class: 'w' } }).words;
  animate(wipeWords, {
    opacity: [0.2, 1],
    delay: stagger(120),
    ease: 'linear',
    autoplay: onScroll({ target: wipe, enter: 'bottom top', leave: 'center bottom', sync: 0.4 }),
  });

  /* Profundidade: cada [data-depth] desliza numa velocidade (positivo = mais perto) */
  $$('[data-depth]').forEach((el) => {
    const d = Number(el.dataset.depth) || 0.3;
    animate(el, {
      y: [`${d * 18}vh`, `${-d * 18}vh`],
      ease: 'linear',
      autoplay: onScroll({ target: el.closest('section, footer') || el, enter: 'bottom top', leave: 'top bottom', sync: 0.5 }),
    });
  });

  /* Lifestyle: voo da arara atrelado à rolagem */
  animate('.lifestyle__arara', {
    x: ['-30vw', '110vw'],
    y: ['0vh', '40vh'],
    rotate: [-6, 8],
    ease: 'linear',
    autoplay: onScroll({ target: '.lifestyle', enter: 'bottom top', leave: 'top bottom', sync: 0.6 }),
  });

  /* Copo girando + palavra deslizando atrás */
  const spinSync = () => onScroll({ target: '.spin', enter: 'top top', leave: 'bottom bottom', sync: 0.5 });
  animate('.spin__word', { x: ['0%', '-45%'], color: ['#7D5393', '#FFFFFF'], ease: 'linear', autoplay: spinSync() });

  /* Delivery: aviãozinho atravessa */
  animate('.delivery__plane', {
    x: ['40vw', '-40vw'], y: [40, -40], ease: 'linear', // voa da direita para a esquerda (para onde o avião aponta)
    autoplay: onScroll({ target: '.delivery', enter: 'bottom top', leave: 'top bottom', sync: 0.6 }),
  });

  /* Hero: leve zoom-out da foto com a rolagem */
  animate('.hero__bg', {
    scale: [1, 1.12], ease: 'linear',
    autoplay: onScroll({ target: '.hero', enter: 'top top', leave: 'bottom top', sync: true }),
  });

  /* Loader: logo → rabisco amarelo cobre a tela → rabisco se desenrola revelando a página */
  document.body.classList.add('is-loading');
  utils.set('.hero .cta', { opacity: 0 });
  const [scribble] = createDrawable('.loader__scribble path');
  utils.set(scribble, { draw: '0 0' });
  createTimeline({
    onComplete: () => {
      $('.loader').remove();
      document.body.classList.remove('is-loading');
      comecar();
    },
  })
    .add('.loader__logo', { opacity: [0, 1], scale: [0.85, 1], duration: 600, ease: POP }, 0)
    .add(scribble, { draw: ['0 0', '0 1'], duration: 1000, ease: 'inOutQuad' }, 700)
    .add('.loader__logo', { opacity: 0, duration: 250 }, 1350)
    .add('.loader__fill', { opacity: 0, duration: 10 }, 1720)
    .add(scribble, { draw: ['0 1', '1 1'], duration: 900, ease: 'inOutQuad' }, 1750);
} else {
  $('.loader')?.remove();
}
