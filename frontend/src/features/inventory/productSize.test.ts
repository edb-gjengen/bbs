import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { nameWithSize, productSize } from "./productSize.ts";

describe("productSize", () => {
  it("names the volume and the container", () => {
    assert.equal(productSize({ volumeLiter: "0.330", productType: "BOKS" }), "0,33l boks");
    assert.equal(productSize({ volumeLiter: "0.500", productType: "FLASKE" }), "0,5l flaske");
  });

  it("leaves out what it doesn't know, or what doesn't tell sizes apart", () => {
    assert.equal(productSize({ volumeLiter: "0.500", productType: null }), "0,5l");
    assert.equal(productSize({ volumeLiter: null, productType: "BOKS" }), "boks");
    assert.equal(productSize({ volumeLiter: null, productType: "SNACKS" }), "");
    assert.equal(productSize({ volumeLiter: "0.040", productType: "SHOT" }), "0,04l");
  });
});

describe("nameWithSize", () => {
  it("puts the size after the name", () => {
    assert.equal(
      nameWithSize({ name: "Solo Super", volumeLiter: "0.330", productType: "BOKS" }),
      "Solo Super, 0,33l boks",
    );
  });

  it("is just the name when the size is unknown", () => {
    assert.equal(nameWithSize({ name: "Snickers", volumeLiter: null, productType: "SNACKS" }), "Snickers");
  });
});
