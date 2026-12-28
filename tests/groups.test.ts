import { expect, test } from "vitest";
import { catalog } from "../src/catalog";
import { groups, findProducts, structures } from "../src/groups";
import { diningKinds } from "../src/dining";

test("Yeni ürünlerin tamamına kategori veya yapı araçlarından erişilir", () => {
  const cards = groups.flatMap((group) => group.products);
  const expected = catalog.filter((product) => product.kind !== "roundTable");
  expect(new Set([...cards, ...structures])).toEqual(new Set(expected));
  expect(cards.some((item) => item.category === 7)).toBe(false);
  expect(structures.map((item) => item.kind)).toContain("balcony");
  expect(
    groups
      .find((group) => group.label === "Yemek masası")
      ?.products.map((item) => item.kind)
      .sort(),
  ).toEqual([...diningKinds].sort());
});

test("Arama Türkçe karakterleri ve birden fazla sözcüğü destekler", () => {
  const matches = (q: string) => findProducts(q).map((p) => p.kind);
  expect(matches("CALISMA")[0]).toEqual("desk");
  expect(matches("MUTFAK")[0]).toEqual("kitchen");
  expect(matches("yuvarlak masa")).toEqual(["roundDining"]);
  expect(matches("L koltuk")).toEqual(["sectional", "cornerRight"]);
  expect(matches("sol köşe")).toEqual(["sectional"]);
  expect(matches("BALKON KAPISI")).toEqual(["balcony"]);
  expect(matches("şifonyer")).toContain("dresser");
  expect(matches("masa")).not.toContain("roundTable");
});
