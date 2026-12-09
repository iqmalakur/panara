import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Mesh } from "three";
import { ARROW_LENGTH, createArrowModel, disposeArrowModel, getArrowPart } from "./arrow-model";
import { PETUNG_STYLE, SHAFTS } from "./arrow-style";
import { createPetungArrow, disposePetungArrow } from "./petung-arrow";

const arrow = createPetungArrow();
const bounds = new Box3().setFromObject(arrow);

assert.ok(Math.abs(bounds.max.y) < 0.00001, "The tip stays at the origin");
assert.ok(bounds.min.y < -8.39, "The arrow extends behind the tip");
assert.equal(arrow.children.filter((part) => part.name.startsWith("feather-")).length, 3);
assert.ok(arrow.getObjectByName("slotted-nock"));

arrow.traverse((part) => {
  if (!(part instanceof Mesh)) return;

  const positions = part.geometry.getAttribute("position");
  assert.ok(Array.from(positions.array).every(Number.isFinite));
});

const shaft = arrow.getObjectByName("bamboo-shaft") as Mesh;
let geometryDisposed = false;
shaft.geometry.addEventListener("dispose", () => { geometryDisposed = true; });

disposePetungArrow(arrow);

assert.ok(geometryDisposed, "Disposing the model releases its geometry");
console.log("petung-arrow: all checks passed");

test("all shaft styles and both modern vane profiles preserve the model anchors", () => {
  for (const shaft of Object.keys(SHAFTS) as (keyof typeof SHAFTS)[]) {
    for (const fletching of ["parabolic", "high"] as const) {
      const model = createArrowModel({
        ...PETUNG_STYLE, shaft, shaftColor: SHAFTS[shaft].finishes[0].color,
        fletching, nock: "plastic", point: "bullet",
      });
      const modelBounds = new Box3().setFromObject(model);

      assert.ok(Math.abs(modelBounds.max.y) < 0.00001);
      assert.ok(Math.abs(modelBounds.min.y + ARROW_LENGTH) < 0.01);
      assert.equal(getArrowPart(model, "shaft").name, `${shaft}-shaft`);
      assert.equal(getArrowPart(model, "point").name, "bullet-point");
      assert.equal(getArrowPart(model, "nock").name, "plastic-nock");
      assert.equal(getArrowPart(model, "index-fletching").name, "vane-1");

      disposeArrowModel(model);
    }
  }
});
