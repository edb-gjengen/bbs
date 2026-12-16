import assert from "node:assert/strict";
import { test } from "node:test";

import { loadPage } from "./loadPage.ts";

const setup = ({ online = true } = {}) => {
  const stored = new Map<string, string>();
  const state = { time: 1_000_000_000, reloads: 0 };
  const browser = {
    now: () => state.time,
    storage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    },
    online: () => Promise.resolve(online),
    reload: () => void state.reloads++,
  };
  return { state, browser };
};
const gone = () => Promise.reject(new Error("gone"));
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

test("a page that loads is just loaded", async () => {
  const { state, browser } = setup();
  assert.equal(await loadPage(() => Promise.resolve("page"), browser), "page");
  assert.equal(state.reloads, 0);
});

test("a file that is gone reloads the app once, and then shows the error", async () => {
  const { state, browser } = setup();
  void loadPage(gone, browser);
  await settled();
  assert.equal(state.reloads, 1);

  state.time += 5_000;
  await assert.rejects(loadPage(gone, browser), /gone/);
  assert.equal(state.reloads, 1);
});

test("the next deploy reloads it again", async () => {
  const { state, browser } = setup();
  void loadPage(gone, browser);
  await settled();
  state.time += 3_600_000;
  void loadPage(gone, browser);
  await settled();
  assert.equal(state.reloads, 2);
});

test("it isn't reloaded when the server doesn't answer", async () => {
  const { state, browser } = setup({ online: false });
  await assert.rejects(loadPage(gone, browser), /gone/);
  assert.equal(state.reloads, 0);
});
