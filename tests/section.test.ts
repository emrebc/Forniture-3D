import { expect, it } from "vitest";
import { daire } from "../src/daire";
import { sharedDoors } from "../src/geometry";
import { planSection } from "../src/section";
it("kesitte hol boyunca her iki yüzde de aynı genişlikte yedi geçiş bulunur", () => {
  const { rooms } = daire();
  const spans = rooms.map((r) =>
    planSection(
      r,
      rooms,
      sharedDoors(r, rooms).map((l) => l.face),
    )
      .walls.flat()
      .filter((span) => span?.opening)
      .map((a) => a!.end - a!.start),
  );
  const doors = rooms
    .filter((r) => r.name !== "Hol")
    .map((r) => r.items.find((i) => i.kind === "door")!.w)
    .sort();
  expect(spans[4].sort()).toEqual(doors);
  expect(
    spans
      .filter((_, i) => i !== 4)
      .flat()
      .sort(),
  ).toEqual(doors);
  expect(
    planSection(rooms[0], [rooms[0]], []).walls.every((x) => x === null),
  ).toBe(true);
});
