import { expect, test } from "vitest";
import { alignRotation, rotatedAngle } from "../src/furnitureRotation";
import { blankRoom, createItem } from "../src/catalog";
import { gripAt, type Grip } from "../src/resizeHandles";

test("Başlangıç açısını ve imlecin köşeye göre farkını korur", () => {
  const from = { x: -20, y: 15 };
  expect(rotatedAngle(43.4, from, { x: -40, y: 30 })).toBeCloseTo(43.4);
  expect(rotatedAngle(43.4, from, { x: -30, y: -40 })).toBeCloseTo(133.4);
  expect(rotatedAngle(43.4, from, { x: 15, y: 20 })).toBeCloseTo(-46.6);
});

test("Açı 0° sınırından her iki yönde geçer, Alt serbest bırakır, Shift 15° adımlar", () => {
  expect(alignRotation(-2.2, false, false)).toBe(357.8);
  expect(alignRotation(359.99, false, false)).toBe(0);
  expect(alignRotation(361, true, false)).toBe(0);
  expect(alignRotation(-43, true, false)).toBe(315);
  expect(alignRotation(48.1, true, false)).toBe(48.1);
  expect(alignRotation(57, false, true)).toBe(60);
});

test("Köşenin içi boyutlandırır, dışı döndürür, dokunma hedefi değişmez", () => {
  const common = {
    item: createItem("sofa"),
    room: blankRoom(),
    cursor: "",
    radius: 30,
  };
  const corner = { x: 5, y: 5 };
  const resize: Grip = { ...common, handle: { x: 1, y: 1 }, point: corner };
  const turn: Grip = {
    ...common,
    corner,
    point: { x: 16, y: 16 },
    arrow: "",
    radius: 12,
  };
  const grips = [resize, turn];
  expect(gripAt(grips, { x: 9, y: 9 }, false)).toBe(resize);
  expect(gripAt(grips, { x: 13, y: 13 }, false)).toBe(turn);
  expect(gripAt(grips, { x: 13, y: 13 }, true)).toBe(resize);
  expect(gripAt(grips, { x: 26, y: 26 }, false)).toBeUndefined();
});
