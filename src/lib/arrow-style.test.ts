import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArrowStyle, PETUNG_STYLE, SHAFTS, type ArrowStyle } from "./arrow-style";
import { writeArrowStyle } from "./arrow-style-storage";

const custom: ArrowStyle = {
  ...PETUNG_STYLE,
  shaft: "carbon",
  shaftColor: SHAFTS.carbon.finishes[1].color,
  fletching: "high",
  point: "bullet",
};

test("the global preference stores a small versioned record and restores every selection", () => {
  const values = new Map<string, string>();
  const storage = { setItem: (key: string, value: string) => { values.set(key, value); } };

  writeArrowStyle(custom, storage);

  assert.equal(values.size, 1);
  assert.ok(values.get("panara:arrow-style")!.length < 300);
  assert.deepEqual(parseArrowStyle(values.get("panara:arrow-style")!), custom);
});

test("missing, malformed, or unsupported styles restore Petung", () => {
  const unsupported = [
    null, "{", "null", "[]", JSON.stringify({ ...custom, version: 2 }),
    JSON.stringify({ ...custom, shaft: "__proto__" }),
    JSON.stringify({ ...custom, shaftColor: SHAFTS.cedar.finishes[0].color }),
    JSON.stringify({ ...custom, indexColor: "purple" }),
    JSON.stringify({ ...custom, point: "other" }),
  ];

  for (const raw of unsupported) assert.equal(parseArrowStyle(raw), PETUNG_STYLE);
});

test("a storage failure does not replace the committed preference", () => {
  const values = new Map<string, string>();
  const storage = {
    setItem(key: string, value: string) {
      if (values.has(key)) throw new Error("Storage blocked");
      values.set(key, value);
    },
  };
  writeArrowStyle(PETUNG_STYLE, storage);

  assert.throws(() => writeArrowStyle(custom, storage), /Storage blocked/);
  assert.deepEqual(parseArrowStyle(values.get("panara:arrow-style")!), PETUNG_STYLE);
});
