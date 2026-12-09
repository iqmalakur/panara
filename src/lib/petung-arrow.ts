import { createArrowModel } from "./arrow-model";
import { PETUNG_STYLE } from "./arrow-style";

export { disposeArrowModel as disposePetungArrow } from "./arrow-model";

export function createPetungArrow() {
  return createArrowModel(PETUNG_STYLE);
}
