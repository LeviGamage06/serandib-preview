/* Original Serandib ring sculpture. Three.js is locally vendored under MIT. */
import * as THREE from "./assets/vendor/three/three.module.min.js";
export function createRingSculpture(
  canvas,
  { onState = () => {}, context } = {},
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);
  camera.position.set(0, 0.2, 4.55);
  camera.lookAt(0, 0, 0);
  // A procedural studio environment creates real reflections without an image download.
  const studio = document.createElement("canvas");
  studio.width = 512;
  studio.height = 256;
  const ctx = studio.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#fffaf0");
  g.addColorStop(0.45, "#b6a487");
  g.addColorStop(0.56, "#4f4237");
  g.addColorStop(1, "#e9dec4");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  for (const [x, width] of [
    [35, 40],
    [170, 70],
    [360, 30],
  ]) {
    ctx.fillStyle = "#fffaf1";
    ctx.fillRect(x, 20, width, 180);
  }
  const studioTexture = new THREE.CanvasTexture(studio);
  studioTexture.mapping = THREE.EquirectangularReflectionMapping;
  studioTexture.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(studioTexture);
  scene.environment = environment.texture;
  studioTexture.dispose();
  pmrem.dispose();
  const sculpture = new THREE.Group();
  scene.add(sculpture);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd8b77a,
    metalness: 1,
    roughness: 0.21,
    envMapIntensity: 1.5,
  });
  const rose = new THREE.MeshStandardMaterial({
    color: 0xe1bd89,
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.3,
  });
  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.075, 20, 96),
    gold,
  );
  ringA.position.set(-0.35, 0.04, 0);
  ringA.rotation.set(0.2, 0.35, -0.36);
  sculpture.add(ringA);
  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(0.73, 0.068, 20, 96),
    rose,
  );
  ringB.position.set(0.35, -0.1, 0.12);
  ringB.rotation.set(-0.22, 1.05, 0.42);
  sculpture.add(ringB);
  scene.add(new THREE.HemisphereLight(0xfff5df, 0x60513f, 2.1));
  const key = new THREE.DirectionalLight(0xffefd4, 3);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 2);
  rim.position.set(3, 1, -2);
  scene.add(rim);
  let contextLost = false,
    renderedFrames = 0;
  let turn = 0.15,
    targetTurn = 0.15,
    px = 0,
    py = 0,
    visible = true,
    playing = true,
    destroyed = false,
    frame = 0,
    last = 0,
    phase = 0;
  function size() {
    const box = canvas.parentElement.getBoundingClientRect();
    renderer.setSize(box.width, box.height, false);
    camera.aspect = box.width / Math.max(1, box.height);
    camera.updateProjectionMatrix();
    draw();
  }
  function draw() {
    if (destroyed || renderer.getContext().isContextLost()) return;
    sculpture.rotation.set(0.18 + py * 0.12, turn + px * 0.2, -0.15);
    sculpture.position.y = playing ? Math.sin(phase) * 0.025 : 0;
    renderer.render(scene, camera);
    canvas.dataset.triangles = String(renderer.info.render.triangles);
    canvas.dataset.frames = String(++renderedFrames);
  }
  function tick(time) {
    frame = 0;
    if (destroyed || contextLost || !visible || !playing || document.hidden)
      return;
    if (time - last > 31) {
      phase += Math.min((time - last) / 1000, 0.05);
      last = time;
      turn += (targetTurn - turn) * 0.12;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (playing && visible && !contextLost && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else {
      turn = targetTurn;
      draw();
    }
  }
  const resize = new ResizeObserver(size);
  resize.observe(canvas.parentElement);
  function lost(event) {
    event.preventDefault();
    contextLost = true;
    cancelAnimationFrame(frame);
    frame = 0;
    onState("lost");
  }
  function restored() {
    contextLost = false;
    size();
    onState("webgl");
    sync();
  }
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  size();
  onState("webgl");
  sync();
  return {
    setMotion(value) {
      playing = value;
      sync();
    },
    setVisible(value) {
      visible = value;
      sync();
    },
    pointer(x, y) {
      px = x;
      py = y;
      if (!playing) draw();
    },
    rotate() {
      targetTurn += Math.PI / 3;
      if (!playing) {
        turn = targetTurn;
        draw();
      } else sync();
    },
    dispose() {
      destroyed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      sculpture.traverse((o) => {
        o.geometry?.dispose();
      });
      gold.dispose();
      rose.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
