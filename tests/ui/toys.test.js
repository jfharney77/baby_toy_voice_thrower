import test from "node:test";
import assert from "node:assert/strict";
import { ToyBox, MAX_TOYS, TOYS_KEY } from "../../src/profiles.js";

const store = (m = {}) => ({ m, getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = v) });

test("toys are remembered, limited in number, and the last one stays", () => {
  const s = store();
  const box = new ToyBox(s, { voiceId: "bear", volume: 0.4 });
  assert.equal(box.active.name, "My toy");
  const b = box.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.2 });
  box.select(b.id);
  const again = new ToyBox(s, {  voiceId: "normal", volume: 0.1 });
  assert.equal(again.active.name, "Bun");
  assert.equal(again.toys[0].voiceId, "bear");
  assert.equal(again.remove(b.id).name, "My toy");
  again.remove("toy-1");
  assert.equal(again.toys.length, 1);
  while (again.toys.length < MAX_TOYS) again.add({ name: "x", voiceId: "bear", volume: 0.1 });
  assert.throws(() => again.add({ name: "x", voiceId: "bear", volume: 0.1 }), /room/);
});

test("damaged toy data falls back to one toy", () => {
  for (const bad of ["{", "[]", '{"toys":[]}', '{"toys":[{"id":"a"}]}', '{"toys":[{"id":"a","name":"A","volume":7}]}']) {
    const box = new ToyBox(store({ [TOYS_KEY]: bad }), { voiceId: "bear", volume: 0.4 });
    assert.deepEqual([box.toys.length, box.active.voiceId], [1, "bear"], bad);
  }
});

test("a removed toy can be put back where it was", () => {
  const s = store();
  const box = new ToyBox(s, { voiceId: "bear", volume: 0.4 });
  const b = box.add({ name: "Bun", emoji: "🐰", voiceId: "mouse", volume: 0.2 });
  box.add({ name: "Cat", emoji: "🐱", voiceId: "normal", volume: 0.3 });
  box.remove(b.id);
  assert.deepEqual(box.toys.map((t) => t.name), ["My toy", "Cat"]);
  assert.equal(box.restore(b, 1), true);
  assert.deepEqual(box.toys.map((t) => t.name), ["My toy", "Bun", "Cat"]);
  assert.deepEqual(new ToyBox(s, { voiceId: "bear", volume: 0.4 }).toys[1], b);
  assert.equal(box.restore(b, 1), false, "not twice");
  box.remove(b.id);
  while (box.toys.length < MAX_TOYS) box.add({ name: "X", emoji: "🐰", voiceId: "normal", volume: 0.3 });
  assert.equal(box.restore(b, 1), false, "no room");
  assert.equal(box.toys.length, MAX_TOYS);
});

test("a new toy gets a name no other toy has", () => {
  const box = new ToyBox(store(), { voiceId: "bear", volume: 0.4 });
  const add = () => box.add({ name: box.nextName(), emoji: "🐰", voiceId: "normal", volume: 0.3 });
  assert.equal(add().name, "Toy 2");
  const three = add();
  assert.equal(three.name, "Toy 3");
  box.remove("toy-2");
  assert.equal(add().name, "Toy 4", "not a second Toy 3");
  box.update(three.id, { name: "toy 5" });
  box.remove("toy-2");
  assert.equal(box.nextName(), "Toy 3");
  add();
  add();
  assert.equal(box.nextName(), "Toy 6", "skips a name typed in another case");
});
