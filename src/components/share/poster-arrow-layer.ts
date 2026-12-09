import {
  BufferAttribute, BufferGeometry, DirectionalLight, HemisphereLight,
  InstancedMesh, LineSegments, Mesh, OrthographicCamera, Scene, Vector3,
  WebGLRenderer, type Object3D,
} from "three";
import { createArrowModel, disposeArrowModel } from "@/lib/arrow-model";
import type { ArrowStyle } from "@/lib/arrow-style";
import { insideBox } from "@/lib/target-geometry";
import type { TargetConfig } from "@/types/target";
import type { ArrowEntry } from "@/types/target-session";
import { createArrowShadows } from "../scoring/arrow-shadows";
import {
  createScoringArrow, poseScoringArrow, scoringArrowRotation,
} from "../scoring/target-arrow-pose";

function createMeshBatches(group: Object3D, count: number) {
  const byGeometry = new Map<BufferGeometry, Mesh[]>();
  group.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const parts = byGeometry.get(part.geometry);
    if (parts) parts.push(part);
    else byGeometry.set(part.geometry, [part]);
  });

  return Array.from(byGeometry, ([geometry, parts]) => {
    const first = parts[0];
    const mesh = new InstancedMesh(geometry, first.material, parts.length * count);
    mesh.count = 0;
    mesh.castShadow = first.castShadow;
    mesh.layers.mask = first.layers.mask;
    mesh.frustumCulled = false;
    return { mesh, parts };
  });
}

function createFeatherLines(model: Object3D, count: number) {
  const parts: LineSegments[] = [];
  model.traverse((part) => {
    if (part instanceof LineSegments) parts.push(part);
  });

  return parts.map((part) => {
    const source = part.geometry.getAttribute("position");
    const positions = new Float32Array(source.count * count * 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    const mesh = new LineSegments(geometry, part.material);
    mesh.frustumCulled = false;
    return { part, mesh, source, positions };
  });
}

function addPose(
  meshBatches: ReturnType<typeof createMeshBatches>,
  featherLines: ReturnType<typeof createFeatherLines>,
  index: number,
) {
  for (const { mesh, parts } of meshBatches) {
    for (const part of parts) {
      if (!part.visible) continue;
      mesh.setMatrixAt(mesh.count, part.matrixWorld);
      mesh.count += 1;
    }
  }

  const vertex = new Vector3();
  for (const { part, source, positions } of featherLines) {
    for (let offset = 0; offset < source.count; offset += 1) {
      vertex.fromBufferAttribute(source, offset).applyMatrix4(part.matrixWorld);
      vertex.toArray(positions, (index * source.count + offset) * 3);
    }
  }
}

export function renderPosterArrows(
  target: TargetConfig,
  entries: ArrowEntry[],
  width: number,
  height: number,
  style: ArrowStyle,
): HTMLCanvasElement {
  const snapshot = document.createElement("canvas");
  snapshot.width = width;
  snapshot.height = height;
  type Impact = Extract<ArrowEntry, { status: "hit" | "miss" }>;
  const impacts = entries.filter((entry): entry is Impact => (
    (entry.status === "hit" || entry.status === "miss") && insideBox(target, entry)
  ));
  if (!impacts.length) return snapshot;

  const context = snapshot.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable");
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  const template = createArrowModel(style);
  const arrow = createScoringArrow(template);
  const scene = new Scene();
  const key = new DirectionalLight("#fff3da", 4);
  const shadows = createArrowShadows(renderer, scene, key);
  const meshBatches = arrow.children.flatMap((group) => createMeshBatches(group, impacts.length));
  const featherLines = createFeatherLines(arrow.children[0], impacts.length);

  try {
    // Use display-scale coordinates while rendering at poster resolution.
    const scale = 310 / Math.max(width, height / 2);
    const boardWidth = width * scale;
    const boardHeight = height * scale;
    const camera = new OrthographicCamera(
      -boardWidth / 2, boardWidth / 2, boardHeight / 2, -boardHeight / 2, 0.1, 4800,
    );
    camera.position.z = 2400;
    const center = new Vector3();
    const arrowSize = Math.min(170, boardWidth * 0.476) * 3 * 0.9;

    impacts.forEach((impact, index) => {
      arrow.position.set(
        impact.x / target.box.halfWidth * boardWidth / 2,
        -impact.y / target.box.halfHeight * boardHeight / 2,
        0,
      );
      poseScoringArrow(arrow, arrowSize, true, scoringArrowRotation(arrow.position, center));
      arrow.updateMatrixWorld(true);
      addPose(meshBatches, featherLines, index);
    });

    for (const { mesh } of meshBatches) {
      if (mesh.count) scene.add(mesh);
    }
    for (const { mesh } of featherLines) scene.add(mesh);
    scene.add(new HemisphereLight("#fff1d1", "#65776d", 3), key, shadows.surface);
    shadows.update(center, boardWidth, boardHeight);

    renderer.setSize(snapshot.width, snapshot.height, false);
    renderer.render(scene, camera);
    context.drawImage(renderer.domElement, 0, 0);
    return snapshot;
  } finally {
    for (const { mesh } of meshBatches) mesh.dispose();
    for (const { mesh } of featherLines) mesh.geometry.dispose();
    shadows.dispose();
    disposeArrowModel(template);
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
