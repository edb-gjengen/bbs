import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fieldKind } from "./keyboard.ts";

describe("the keyboard on the screen", () => {
  it("has the keys that the field can take", () => {
    assert.equal(fieldKind({ tagName: "INPUT", type: "text" }), "text");
    assert.equal(fieldKind({ tagName: "INPUT", type: "search" }), "text");
    assert.equal(fieldKind({ tagName: "TEXTAREA", type: "textarea" }), "text");
    assert.equal(fieldKind({ tagName: "INPUT", type: "email" }), "email");
    assert.equal(fieldKind({ tagName: "INPUT", type: "text", inputMode: "decimal" }), "decimal");
    assert.equal(fieldKind({ tagName: "INPUT", type: "number" }), "integer");
  });

  it("stays away from what isn't typed in", () => {
    for (const type of ["date", "checkbox", "file", "submit"]) {
      assert.equal(fieldKind({ tagName: "INPUT", type }), null);
    }
    assert.equal(fieldKind({ tagName: "SELECT", type: "select-one" }), null);
    assert.equal(fieldKind({ tagName: "BUTTON", type: "button" }), null);
    assert.equal(fieldKind({ tagName: "INPUT", type: "text", disabled: true }), null);
    assert.equal(fieldKind({ tagName: "INPUT", type: "text", readOnly: true }), null);
  });
});
