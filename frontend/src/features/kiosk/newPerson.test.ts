import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { KEYBOARD, typeLetter, typeSentence } from "../../utils/keyboard.ts";
import { alreadyHere, namesake, splitName } from "./newPerson.ts";

describe("adding a person in the kasse", () => {
  it("has every Norwegian letter", () => {
    assert.equal([...KEYBOARD.flat()].sort().join(""), [..."-ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ"].sort().join(""));
  });

  it("writes capitals where names start", () => {
    assert.equal([..."OLE-MARTIN ØDEGÅRD"].reduce(typeLetter, ""), "Ole-Martin Ødegård");
  });

  it("writes a capital only where a description starts", () => {
    assert.equal([..."STUDENTKORT NR 2"].reduce(typeSentence, ""), "Studentkort nr 2");
  });

  it("splits off the last name", () => {
    assert.deepEqual(splitName(" Anna  Maria Berg "), { firstName: "Anna Maria", lastName: "Berg" });
    assert.deepEqual(splitName("Håkon "), { firstName: "Håkon", lastName: "" });
    assert.deepEqual(splitName("  "), { firstName: "", lastName: "" });
  });

  it("finds someone with the same name, however it's written", () => {
    const people = [
      { firstName: "Åse", lastName: "Ødegård" },
      { firstName: "Ola Jakob", lastName: "" },
    ];
    assert.equal(namesake(people, " åse ", "ØDEGÅRD")?.firstName, "Åse");
    assert.equal(namesake(people, "Ola", "Jakob")?.firstName, "Ola Jakob");
    assert.equal(namesake(people, "Åse", "Ødegård B"), undefined);
    assert.equal(namesake(people, " ", ""), undefined);
  });

  it("finds those who may be the same person", () => {
    const people = [
      { firstName: "Kari", lastName: "Nordmann" },
      { firstName: "Karianne", lastName: "Li" },
      { firstName: "Ola", lastName: "" },
    ];
    const found = (name: string) => alreadyHere(people, name).map(({ firstName }) => firstName);
    assert.deepEqual(found("kari"), ["Kari", "Karianne"]);
    assert.deepEqual(found("Kari  nordmann "), ["Kari"]);
    assert.deepEqual(found("OLA"), ["Ola"]);
    assert.deepEqual(found("K"), []);
    assert.deepEqual(found("Nordmann"), []);
  });
});
