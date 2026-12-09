import {
  ACESFilmicToneMapping, Box3, DirectionalLight, Group,
  HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ARROW_LENGTH, createArrowModel, disposeArrowModel, getArrowPart } from "@/lib/arrow-model";
import type { ArrowStyle } from "@/lib/arrow-style";

export type ArrowView = "full" | "point" | "tail";

export function createArrowViewer(
  container: HTMLDivElement,
  initialStyle: ArrowStyle,
  onError: () => void,
  onReady: () => void,
) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.domElement.setAttribute("aria-label", "Model 3D panah");
  renderer.domElement.setAttribute("role", "img");
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  let style = initialStyle;
  let arrow = createArrowModel(style);
  const display = new Group();
  display.add(arrow);
  arrow.position.y = ARROW_LENGTH / 2;
  scene.add(display);

  scene.add(new HemisphereLight("#fff3d9", "#56776c", 3));
  const key = new DirectionalLight("#fff4da", 4);
  key.position.set(3, 4, 6);
  const rim = new DirectionalLight("#b8ded8", 3);
  rim.position.set(-3, 1, -3);
  scene.add(key, rim);

  const camera = new PerspectiveCamera(35, 1, 0.01, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.minDistance = 0.3;
  controls.maxDistance = 30;
  controls.enablePan = false;
  let view: ArrowView = "full";
  let contextLost = false;

  const render = () => {
    if (!contextLost) renderer.render(scene, camera);
  };
  const frame = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;

    renderer.setSize(width, height);
    camera.aspect = width / height;
    display.rotation.set(0, 0, width > height ? -Math.PI / 2.4 : -0.16);
    display.updateMatrixWorld(true);

    const bounds = new Box3();
    if (view === "point") bounds.setFromObject(getArrowPart(arrow, "point"));
    else if (view === "tail") {
      bounds.setFromObject(getArrowPart(arrow, "index-fletching"));
      bounds.expandByObject(getArrowPart(arrow, "nock"));
    } else bounds.setFromObject(display);
    const target = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    const halfFov = camera.fov * Math.PI / 360;
    const distance = Math.max(size.y, size.x / camera.aspect)
      / (2 * Math.tan(halfFov)) * 1.45;

    camera.position.copy(target).add(new Vector3(0.15, 0.12, distance));
    controls.target.copy(target);
    camera.updateProjectionMatrix();
    controls.update();
    render();
  };
  const lost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    onError();
  };
  const restored = () => {
    contextLost = false;
    frame();
    onReady();
  };
  renderer.domElement.addEventListener("webglcontextlost", lost);
  renderer.domElement.addEventListener("webglcontextrestored", restored);
  controls.addEventListener("change", render);
  const observer = new ResizeObserver(frame);
  observer.observe(container);
  frame();

  return {
    setStyle(next: ArrowStyle) {
      if (style === next) return;

      const replacement = createArrowModel(next);
      replacement.position.copy(arrow.position);
      display.remove(arrow);
      disposeArrowModel(arrow);
      arrow = replacement;
      style = next;
      display.add(arrow);
      render();
    },
    show(next: ArrowView) {
      view = next;
      frame();
    },
    rotate(direction: number) {
      display.rotation.y += direction * Math.PI / 6;
      render();
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      renderer.domElement.removeEventListener("webglcontextrestored", restored);
      disposeArrowModel(arrow);
      renderer.dispose();
      renderer.domElement.remove();
      renderer.forceContextLoss();
    },
  };
}
