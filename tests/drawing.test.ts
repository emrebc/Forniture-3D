import { describe, expect, it } from "vitest";
import { bounds, area, polygonError } from "../src/geometry";
import {
  preset,
  presetType,
  stretch,
  moveWall,
  moveVertex,
  setLength,
  indent,
  closeCorners,
} from "../src/drawing";
const frame = { minX: -20, minY: 50, w: 400, d: 300 };
const rect = preset(frame);
describe("oda düzenleyici", () => {
  it("dört köşeyi de doğru ölçülerde L planına dönüştürür", () => {
    for (const right of [true, false])
      for (const bottom of [true, false]) {
        const cut = { right, bottom, width: 105, depth: 83 };
        const p = preset(frame, cut);
        expect(presetType(p)).toEqual(cut);
        expect(presetType([...p].reverse())).toEqual(cut);
        expect(area(p)).toBe(120000 - 105 * 83);
        expect(polygonError(p)).toBeNull();
      }
  });
  it("oda sol üst konumunu korur ve ölçülendirir", () => {
    const next = stretch(rect, 510.5, 250);
    expect(bounds(next)).toMatchObject({ ...frame, w: 510.5, d: 250 });
    const p = moveWall(next, 3, 10, 30);
    expect(bounds(p)).toMatchObject({ minX: -10, w: 500.5, d: 250 });
  });
  it("duvar veya kilitli köşe taşındığında dik açıları korur", () => {
    expect(moveVertex(rect, 1, { x: 420, y: 30 }, true)).toEqual(
      preset({ ...frame, minY: 30, w: 440, d: 320 }),
    );
    expect(setLength(rect, 0, 680)).toEqual(preset({ ...frame, w: 680 }));
    expect(moveVertex(rect, 1, { x: 420, y: 30 }, false)[0]).toEqual(rect[0]);
  });
  it("her duvar yönünde hem girinti hem çıkıntı ekler", () => {
    for (const points of [rect, [...rect].reverse()])
      for (let i = 0; i < 4; i++)
        for (const inward of [true, false]) {
          const p = indent(points, i, {
            width: 100,
            depth: 50,
            offset: 10,
            inward,
          });
          expect(polygonError(p)).toBeNull();
          expect(area(p)).toBe(inward ? 115000 : 125000);
        }
  });
  it("köşeden başlayan girintide çakışan duvar bırakmaz", () => {
    for (const offset of [0, 200]) {
      const p = indent(rect, 3, {
        width: 100,
        depth: 50,
        offset,
        inward: true,
      });
      expect(polygonError(p)).toBeNull();
      expect(p.length).toBe(6);
      expect(area(p)).toBe(115000);
    }
  });
  it("açık planı dik açı ile veya doğrudan bağlar", () => {
    const points = rect.slice(0, 3);
    expect(closeCorners(points, true)).toEqual(rect);
    expect(closeCorners(points, false)).toEqual(points);
  });
});
