/* =========================================================
   Ilhas React com componentes do React Bits (reactbits.dev)
   Cada componente é montado num ponto do HTML; o resto do
   site continua em JS puro + anime.js.
   Licença dos componentes: src/react-bits/LICENSE.md
   ========================================================= */
import { createRoot } from 'react-dom/client';
import { useLayoutEffect, useRef } from 'react';

import Noise from './react-bits/Noise.jsx';
import ClickSpark from './react-bits/ClickSpark.jsx';
import CircularText from './react-bits/CircularText.jsx';
import TiltedCard, { TiltedCardLayer } from './react-bits/TiltedCard.jsx';
import ScrollVelocity from './react-bits/ScrollVelocity.jsx';
import Magnet from './react-bits/Magnet.jsx';
import ScrollFloat from './react-bits/ScrollFloat.jsx';
import ShinyText from './react-bits/ShinyText.jsx';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(any-pointer: fine)').matches;

const montar = (el, jsx) => { if (el) createRoot(el).render(jsx); };
const ponto = (classe, pai, antes = null) => {
  const d = document.createElement('div');
  d.className = classe;
  pai.insertBefore(d, antes);
  return d;
};

/* Encaixa um nó já existente do HTML dentro de um componente React */
function Encaixe({ no }) {
  const ref = useRef(null);
  useLayoutEffect(() => { ref.current.appendChild(no); }, [no]);
  return <span ref={ref} style={{ display: 'contents' }} />;
}

/* 1. Granulado de filme por cima da página inteira (textura e profundidade) */
montar(ponto('ilha-noise', document.body), (
  <Noise fixed opacity={0.035} blendMode="soft-light" fps={reduce ? 0 : 18} contrast={0.7} zIndex={60} />
));

/* 2. Faíscas ao clicar em qualquer lugar */
if (!reduce) {
  const camada = ponto('ilha-faisca', document.body);
  const ref = { current: null };
  montar(camada, (
    <ClickSpark ref={ref} sparkColor={['#FFBB33', '#E74C54', '#FFFFFF']} sparkCount={10} sparkRadius={34} sparkSize={12} shape="star" gravity={300} />
  ));
  document.addEventListener('pointerdown', (e) => { if (e.button === 0) ref.current?.spark(e.clientX, e.clientY); });
}

/* 3. Selos de texto circular girando */
const hero = $('.hero');
if (hero) {
  montar(ponto('selo selo--hero', hero), (
    <CircularText text="AÇAÍ DA AMAZÔNIA ✦ MARCA #1 ✦ " size={170} fontSize={15} fontWeight={700} color="#FFBB33" onHover="goBonkers" spinDuration={18} tilt={12} hoverTilt={20}>
      <img src="/img/globeicon.svg" alt="" className="selo__centro" />
    </CircularText>
  ));
}
const oakArt = $('.oakville__art');
if (oakArt) {
  montar(ponto('selo selo--oak', oakArt), (
    <CircularText text="SUSTENTÁVEL ✦ SUPERFOOD ✦ " size={150} fontSize={14} fontWeight={700} color="#FFFFFF" direction="counterclockwise" onHover="speedUp" spinDuration={22} ring ringColor="rgba(255,255,255,.35)" />
  ));
}

/* 4. Letreiro do delivery que acelera e inclina com a velocidade da rolagem */
const letreiro = $('.marquee--delivery');
if (letreiro) {
  const novo = document.createElement('div');
  novo.className = 'velocity';
  novo.setAttribute('aria-label', letreiro.getAttribute('aria-label'));
  letreiro.replaceWith(novo);
  montar(novo, (
    <ScrollVelocity
      texts={['Peça seu OAK pelo delivery ✦ ', 'Delivery ou retirada ✦ ']}
      velocity={reduce ? 0 : 60}
      numCopies={6}
      outlineAlternate
      skewWithVelocity={reduce ? 0 : 8}
      className="velocity__txt"
    />
  ));
}

/* 5. Foto do lifestyle: cartão que inclina em 3D com reflexo e sombra */
const foto = $('.lifestyle__photo');
if (foto) {
  const img = $('img', foto);
  const alt = img?.alt || '';
  foto.innerHTML = '';
  montar(foto, (
    <TiltedCard
      imageSrc="/img/usopen.webp"
      altText={alt}
      containerHeight="min(44vw, 620px)"
      imageHeight="min(44vw, 620px)"
      imageWidth="100%"
      rotateAmplitude={7}
      scaleOnHover={1.03}
      showTooltip={false}
      flipOnClick={false}
      radius={14}
      glare={0.35}
      shadow={0.7}
      perspective={1200}
      gyroscope={false}
      displayOverlayContent
      overlayContent={(
        <TiltedCardLayer depth={40}>
          <div className="tilt-selo"><b>#1</b><span>marca de açaí do mundo</span></div>
        </TiltedCardLayer>
      )}
    />
  ));
}

/* 6. Frase do lifestyle: letras flutuando conforme a rolagem */
const frase = $('.lifestyle .statement');
if (frase && !reduce) {
  const texto = frase.textContent.trim();
  const novo = document.createElement('div');
  novo.className = 'statement-float';
  frase.replaceWith(novo);
  montar(novo, (
    <ScrollFloat textClassName="statement statement--float" splitBy="words" stagger={0.06} distance={90} animationDuration={1}>
      {texto}
    </ScrollFloat>
  ));
}

/* 7. Brilho passando no subtítulo do hero */
const sub = $('.hero__sub > span');
if (sub) {
  const texto = sub.textContent;
  sub.textContent = '';
  montar(sub, <ShinyText text={texto} speed={3} color="#ffffff" shineColor="#FFBB33" />);
}

/* 8. Botões principais com ímã (puxam o cursor de perto) */
if (finePointer && !reduce) {
  $$('.cta').forEach((cta) => {
    const casa = document.createElement('span');
    casa.className = 'cta-ima';
    cta.replaceWith(casa);
    montar(casa, (
      <Magnet padding={70} magnetStrength={3} tilt={6}>
        <Encaixe no={cta} />
      </Magnet>
    ));
  });
}
