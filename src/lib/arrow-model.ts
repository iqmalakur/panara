import {
  BufferGeometry, Color, CylinderGeometry, DataTexture, DoubleSide,
  ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry,
  LinearFilter, LineBasicMaterial, LineSegments, Mesh,
  MeshStandardMaterial, RepeatWrapping, Shape, SRGBColorSpace,
  TorusGeometry, Vector2, type Texture, type Material, type Object3D,
} from "three";
import type { ArrowStyle } from "./arrow-style";

export const ARROW_LENGTH = 8.4;
export const ARROW_ENTRY_OFFSET = 0.66;

type ArrowPart = "shaft" | "point" | "nock" | "index-fletching" | "fletching";

export function getArrowPart(model: Object3D, role: ArrowPart) {
  return model.children.find((part) => part.userData.arrowPart === role)!;
}

function createGrainTexture(color: string, bamboo: boolean) {
  const width = 128;
  const height = 512;
  const data = new Uint8Array(width * height * 4);
  const base = new Color(color).getRGB(new Color(), SRGBColorSpace);

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const grain = Math.sin(column * 12.7 + Math.sin(row * 0.018) * 0.6);
      const fibers = Math.pow(Math.abs(Math.sin(column * 3.71)), 12);
      const cedarGrain = 9 * Math.sin(column * 0.73 + Math.sin(row * 0.012) * 1.8);
      const variation = grain * 7 - fibers * 22 + Math.sin(row * 0.04) * 3 + (bamboo ? 0 : cedarGrain);
      const offset = (row * width + column) * 4;
      data[offset] = Math.round(base.r * 255) + variation;
      data[offset + 1] = Math.round(base.g * 255) + variation;
      data[offset + 2] = Math.round(base.b * 255) + variation * 0.6;
      data[offset + 3] = 255;
    }
  }

  const texture = new DataTexture(data, width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createFeather(color: string) {
  const feather = new Group();
  const shape = new Shape();
  shape.moveTo(0.048, 0);
  shape.bezierCurveTo(0.2, 0.02, 0.36, 0.12, 0.35, 0.3);
  shape.bezierCurveTo(0.34, 0.67, 0.18, 1.12, 0.048, 1.3);
  shape.closePath();

  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 16,
  });
  geometry.translate(0, 0, -0.0045);
  feather.add(new Mesh(geometry, new MeshStandardMaterial({
    color, roughness: 0.91, side: DoubleSide,
  })));

  const barbs: number[] = [];
  for (let index = 1; index < 44; index++) {
    const height = index * 0.026;
    const width = height < 0.3
      ? 0.12 + height * 0.7
      : 0.35 * (1 - Math.pow((height - 0.3) / 1.03, 1.15));

    for (const depth of [-0.008, 0.008]) {
      barbs.push(0.052, height, depth, Math.max(0.055, width), height + 0.105, depth);
    }
  }

  const barbGeometry = new BufferGeometry();
  barbGeometry.setAttribute("position", new Float32BufferAttribute(barbs, 3));
  feather.add(new LineSegments(barbGeometry, new LineBasicMaterial({
    color: "#61432a", transparent: true, opacity: 0.38,
  })));
  feather.position.y = 0.43;
  return feather;
}

function createVane(profile: "parabolic" | "high", color: string) {
  const shape = new Shape();
  shape.moveTo(0.048, 0);
  if (profile === "parabolic") {
    shape.bezierCurveTo(0.31, 0.06, 0.35, 0.38, 0.27, 0.66);
    shape.quadraticCurveTo(0.23, 0.92, 0.048, 1.24);
  } else {
    shape.quadraticCurveTo(0.39, 0.04, 0.4, 0.28);
    shape.bezierCurveTo(0.39, 0.54, 0.29, 0.68, 0.048, 0.93);
  }
  shape.closePath();

  const geometry = new ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false, curveSegments: 14 });
  geometry.translate(0, 0, -0.009);
  const vane = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.52, side: DoubleSide }));
  vane.position.y = 0.43;

  return vane;
}

function addBinding(arrow: Group, height: number, turns: number) {
  const thread = new MeshStandardMaterial({
    color: "#503322", roughness: 0.95,
  });
  const geometry = new TorusGeometry(0.052, 0.004, 5, 24);

  for (let index = 0; index < turns; index++) {
    const loop = new Mesh(geometry, thread);
    loop.rotation.x = Math.PI / 2;
    loop.position.y = height + index * 0.009;
    arrow.add(loop);
  }
}

function addShaft(arrow: Group, style: ArrowStyle) {
  const bamboo = style.shaft === "bamboo";
  const wood = bamboo || style.shaft === "cedar";
  const aluminum = style.shaft === "aluminum";
  const material = new MeshStandardMaterial({
    color: wood ? "#ffffff" : style.shaftColor,
    map: wood ? createGrainTexture(style.shaftColor, bamboo) : null,
    roughness: aluminum ? 0.36 : style.shaft === "carbon" ? 0.79 : 0.53,
    metalness: aluminum ? 0.6 : 0,
  });
  const shaft = new Mesh(new CylinderGeometry(0.042, 0.05, 7.6, 24), material);
  shaft.name = `${style.shaft}-shaft`;
  shaft.userData.arrowPart = "shaft" satisfies ArrowPart;
  shaft.position.y = 3.98;
  arrow.add(shaft);

  if (!bamboo) return;

  const nodeMaterial = new MeshStandardMaterial({
    color: "#9b713c", roughness: 0.68,
  });
  for (const height of [2.1, 4.55, 6.7]) {
    const radius = 0.05 - ((height - 0.18) / 7.6) * 0.008;
    const node = new Mesh(
      new TorusGeometry(radius, 0.0028, 6, 24), nodeMaterial,
    );
    node.rotation.x = Math.PI / 2;
    node.position.y = height;
    arrow.add(node);
  }
}

function createPoint(style: ArrowStyle) {
  const steel = new MeshStandardMaterial({
    color: style.pointColor, metalness: 0.88, roughness: 0.27,
  });
  const profile = style.point === "cone"
    ? [[0, 7.69], [0.05, 7.69], [0.057, 7.72], [0.057, 7.91],
        [0.065, 7.94], [0.065, 8.02], [0.048, 8.13], [0, ARROW_LENGTH]]
    : [[0, 7.69], [0.05, 7.69], [0.056, 7.74], [0.062, 7.8], [0.062, 8.03],
        [0.054, 8.19], [0.042, 8.3], [0.025, 8.37], [0.012, 8.395], [0, ARROW_LENGTH]];
  const point = new Mesh(new LatheGeometry(profile.map(([radius, height]) => new Vector2(radius, height)), 24), steel);
  point.name = style.point === "cone" ? "steel-point" : "bullet-point";
  point.userData.arrowPart = "point" satisfies ArrowPart;
  return point;
}

function createNock(style: ArrowStyle) {
  const plastic = style.nock === "plastic";
  const nockShape = new Shape();
  nockShape.moveTo(-0.047, plastic ? 0.29 : 0.2);
  if (plastic) nockShape.lineTo(-0.057, 0.13);
  nockShape.lineTo(-0.047, 0);
  nockShape.lineTo(-0.019, 0);
  nockShape.lineTo(-0.019, 0.11);
  nockShape.quadraticCurveTo(0, 0.14, 0.019, 0.11);
  nockShape.lineTo(0.019, 0);
  nockShape.lineTo(0.047, 0);
  if (plastic) nockShape.lineTo(0.057, 0.13);
  nockShape.lineTo(0.047, plastic ? 0.29 : 0.2);
  nockShape.closePath();
  const nockGeometry = new ExtrudeGeometry(nockShape, {
    depth: 0.07, bevelEnabled: true, bevelSize: 0.004,
    bevelThickness: 0.004, bevelSegments: 2, steps: 1,
  });
  nockGeometry.translate(0, 0, -0.035);
  const nock = new Mesh(nockGeometry, new MeshStandardMaterial({
    color: plastic ? style.nockColor : style.shaft === "bamboo" ? "#dcc49a" : style.shaftColor,
    roughness: plastic ? 0.36 : 0.48,
  }));
  nock.name = plastic ? "plastic-nock" : "slotted-nock";
  nock.userData.arrowPart = "nock" satisfies ArrowPart;
  return nock;
}

/** The tip is the origin and the shaft extends along negative Y. */
export function createArrowModel(style: ArrowStyle) {
  const arrow = new Group();
  arrow.name = style.shaft === "bamboo" ? "petung-arrow" : `${style.shaft}-arrow`;

  addShaft(arrow, style);
  arrow.add(createPoint(style));

  const { fletching } = style;
  const natural = fletching === "feather";
  for (let index = 0; index < 3; index++) {
    const color = index === 0 ? style.indexColor : style.fletchingColor;
    const part = natural ? createFeather(color) : createVane(fletching, color);
    part.name = `${natural ? "feather" : "vane"}-${index + 1}`;
    part.userData.arrowPart = (index === 0 ? "index-fletching" : "fletching") satisfies ArrowPart;
    part.rotation.y = index * Math.PI * 2 / 3;
    arrow.add(part);
  }

  arrow.add(createNock(style));
  if ((style.shaft === "bamboo" || style.shaft === "cedar") && style.fletching === "feather") {
    addBinding(arrow, 0.23, 14);
    addBinding(arrow, 1.72, 10);
  }
  if (style.shaft === "bamboo" && style.point === "cone") addBinding(arrow, 7.55, 12);

  for (const part of arrow.children) part.position.y -= ARROW_LENGTH;
  return arrow;
}

export function disposeArrowModel(arrow: Group) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();

  arrow.traverse((part) => {
    if (!(part instanceof Mesh || part instanceof LineSegments)) return;

    geometries.add(part.geometry);
    const entries = Array.isArray(part.material) ? part.material : [part.material];
    for (const material of entries) {
      materials.add(material);
      if (material instanceof MeshStandardMaterial && material.map) {
        textures.add(material.map);
      }
    }
  });

  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}
