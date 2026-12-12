/* =========================================================
   Modelo 3D carregado de arquivo (.glb)
   Modelo: "Acai Bowl" — Jeremy E. Grayson (Sketchfab), CC BY 4.0
   https://sketchfab.com/3d-models/acai-bowl-a69e652174fa43a4adc58828d13bdfe5
   Mesma interface de cup3d.js: criarCopo(container, opções) → { state, ... }
   ========================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const MODELO_URL = `${import.meta.env.BASE_URL}models/acai-bowl.glb`;

export async function criarCopo(container, {
  fundoCor = null,
  sombra = true,
  chao = sombra,       // plano que recebe a sombra
  escuro = false,      // luz mais baixa e contrastada
  enquadre = 1.12,     // folga em volta do modelo (menor = modelo maior na tela)
  controles = false,
  url = MODELO_URL,
  elevacao = 0.42, // ângulo da câmera acima do horizonte (rad): tigela fica melhor vista de cima
  onProgresso = null,
  luzDireita = false,  // luz principal vindo da direita (sombra do lado esquerdo)
} = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: fundoCor === null, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = escuro ? 0.6 : 1.0;
  renderer.shadowMap.enabled = sombra;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  if (fundoCor) scene.background = new THREE.Color(fundoCor);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = escuro ? 0.28 : 0.6;

  scene.add(new THREE.HemisphereLight('#ffffff', '#1c1024', escuro ? 0.25 : 0.7));
  const key = new THREE.DirectionalLight('#fff4e8', escuro ? 2.8 : 2.0);
  key.position.set(escuro ? 5 : 4, 8, escuro ? 3 : 5); // mais lateral = sombreamento mais forte
  if (luzDireita) {
    // luz rasante pela direita: o lado esquerdo do bowl cai na sombra
    renderer.toneMappingExposure = 0.5;
    scene.environmentIntensity = 0.12;
    key.position.set(9, 3.5, 1.5);
    key.intensity = 3.4;
  }
  key.castShadow = sombra;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(escuro ? '#B98CFF' : '#FFC9A0', escuro ? 1.4 : 1.0); // contraluz roxa no modo escuro
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  if (luzDireita) {
    scene.children.find((o) => o.isHemisphereLight).intensity = 0.08;
    rim.intensity = 0.5; // só um fio de contraluz roxa à esquerda
  }

  // carrega e normaliza: centraliza e escala para ~3 unidades de largura
  const gltf = await new GLTFLoader().loadAsync(url, (e) => {
    if (onProgresso && e.total) onProgresso(e.loaded / e.total);
  });
  const modelo = gltf.scene;
  modelo.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  const caixa = new THREE.Box3().setFromObject(modelo);
  const tam = caixa.getSize(new THREE.Vector3());
  const escala = 3 / Math.max(tam.x, tam.y, tam.z);
  modelo.scale.setScalar(escala);
  caixa.setFromObject(modelo);
  const centro = caixa.getCenter(new THREE.Vector3());
  modelo.position.sub(centro);              // centro no (0,0,0)
  const piso = caixa.min.y - centro.y;      // altura da base

  const copo = new THREE.Group(); // gira em volta do próprio eixo; a inclinação vem depois
  copo.rotation.order = 'ZYX';
  copo.add(modelo);
  scene.add(copo);

  if (sombra && chao) {
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.25 }));
    chao.rotation.x = -Math.PI / 2; chao.position.y = piso - 0.01; chao.receiveShadow = true;
    scene.add(chao);
  }

  // câmera enquadra a esfera que envolve o modelo
  const raio = new THREE.Box3().setFromObject(copo).getBoundingSphere(new THREE.Sphere()).radius;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const enquadrar = () => {
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const fovH = 2 * Math.atan(Math.tan(fov / 2) * camera.aspect);
    const dist = (raio * enquadre) / Math.sin(Math.min(fov, fovH) / 2);
    camera.position.set(0, Math.sin(elevacao) * dist, Math.cos(elevacao) * dist);
    camera.lookAt(0, 0, 0);
  };

  let controls = null;
  if (controles) {
    const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
  }

  const state = { rot: 0, arrasto: 0, tilt: 0, x: 0, y: 0, incl: 0 };

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!controls) enquadrar();
  }
  resize();
  if (controls) { enquadrar(); controls.target.set(0, 0, 0); controls.minDistance = raio * 1.5; controls.maxDistance = raio * 8; controls.update(); }
  new ResizeObserver(resize).observe(container);

  let visivel = true;
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(container);

  renderer.setAnimationLoop(() => {
    if (!visivel) return;
    copo.rotation.y = state.rot + state.arrasto;
    copo.rotation.x = state.tilt;
    copo.rotation.z = state.incl;
    copo.position.set(state.x, state.y, 0);
    controls?.update();
    renderer.render(scene, camera);
  });

  return { renderer, scene, camera, copo, state, controls, raio };
}
