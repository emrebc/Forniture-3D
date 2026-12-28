import { expect, test, type Page } from "@playwright/test";
import type { Project } from "../src/types";

const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const stored = (p: Page) =>
  p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forma.project." + localStorage.getItem("forma.active"),
      )!,
    ),
  );
test("Dört noktadan sonra kapı ve ikinci oda tek planda oluşturulur", async ({
  page: p,
}) => {
  await p.goto("/");
  const click = (name: string) => btn(p, name).click();
  await click("Projeni oluştur");
  await expect(btn(p, "Oda sayısıyla başla")).toHaveCount(0);
  const canvas = p.locator(".re-draw");
  const c = (await canvas.boundingBox())!;
  const point = async (x: number, y: number) =>
    p.mouse.click(c.x + c.width * x, c.y + c.height * y);
  for (const [x, y] of [
    [0.26, 0.21],
    [0.69, 0.21],
    [0.69, 0.8],
    [0.26, 0.8],
  ])
    await point(x, y);
  await expect(canvas).toHaveCSS("outline-style", "none");
  await expect(p.getByText("4 köşe", { exact: true })).toBeVisible();
  await click("Kapı ekle");
  await p.getByLabel("Seçili duvar", { exact: true }).selectOption("1");
  await p.getByLabel("Genişlik", { exact: true }).fill("95");
  await click("Ortala");
  await expect(p.locator(".re-door[data-status=valid]")).toBeVisible();
  await click("Kapıyı yerleştir");
  await click("Oda ekle");
  await expect(p.locator(".re-door[data-status=neighbor]")).toBeVisible();
  await p.getByLabel("Oda adı", { exact: true }).fill("Mutfak");
  const poly = await p
    .locator(".re-neighbor-shape")
    .evaluate((el: SVGPolygonElement) =>
      [...el.points].map((p) => ({ x: p.x, y: p.y })),
    );
  const q = poly[1],
    end = poly[2];
  const hit = async (x: number, y: number) => p.mouse.click(c.x + x, c.y + y);
  await hit(q.x + 2, q.y + 1);
  await hit(q.x + 215, q.y + 1);
  await hit(q.x + 215, end.y);
  await hit(end.x + 1, end.y + 1);
  await click("Odayı kapat");
  await click("Kapı ekle");
  await p.getByLabel("Seçili duvar", { exact: true }).selectOption("3");
  await expect(btn(p, "Kapıyı yerleştir")).toBeDisabled();
  await expect(p.getByRole("status")).toContainText("Ortak duvarda");
  await expect(p.locator(".re-door[data-status=invalid]")).toBeVisible();
  await click("İptal");
  await click("Oda ekle");
  await point(0.77, 0.34);
  await point(0.88, 0.34);
  await click("Odayı iptal et");
  await expect(p.locator(".re-room-select option")).toHaveCount(2);
  await click("Projeyi oluştur");
  await expect(btn(p, "Oda seç")).toContainText("Tüm ev");
  const data = await stored(p);
  expect(data.rooms).toHaveLength(2);
  const [a, b] = data.rooms;
  expect(a.items).toHaveLength(1);
  expect(a.items[0]).toMatchObject({ kind: "door", w: 95, angle: 90 });
  expect(b).toMatchObject({
    name: "Mutfak",
    items: [],
    x: a.points[1].x,
    y: 0,
  });
  expect(b.points[2].y).toBe(a.points[2].y);
  await p
    .getByRole("button", { name: "Odayı çiz ve düzenle", exact: true })
    .click();
  await p.getByLabel("Oda adı", { exact: true }).fill("Yeni salon");
  await click("Kapat");
  await click("Çizime dön");
  await expect(p.getByLabel("Oda adı", { exact: true })).toHaveValue(
    "Yeni salon",
  );
  await click("Kapat");
  await click("Değişiklikleri at");
  expect(await stored(p)).toEqual(data);
});
