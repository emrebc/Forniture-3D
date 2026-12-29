import { expect, test, type Page } from "@playwright/test";
import type { Project } from "../src/types";

const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const stored = (p: Page) =>
  p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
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
  await expect(btn(p, "Odayı düzenle")).toHaveCount(0);
  await p.locator(".room-list button").filter({ hasText: a.name }).click();
  await click("Odayı düzenle");
  await expect(p.getByLabel("Oda adı", { exact: true })).toHaveValue(a.name);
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

test("Tüm ev görünümünde oda işlemleri gizlenir, Oda ekle boş bir çizim açar", async ({
  page: p,
}) => {
  await p.goto("/?plan=110&view=3d");
  const sidebar = p.locator(".rooms-panel");
  const menu = p.locator(".room-choice .popup");
  const name = "Odayı düzenle";
  await expect(sidebar.getByRole("button", { name: "Oda ekle" })).toBeVisible();
  await expect(btn(p, name)).toHaveCount(0);
  await expect(btn(p, "Odayı sil")).toHaveCount(0);
  await expect(sidebar.getByText("Evdeki konumu")).toHaveCount(0);
  const before = await stored(p);
  await btn(p, "Oda ekle").click();
  const add = p.getByRole("dialog", { name: "Yeni oda" });
  await expect(add.getByLabel("Oda adı", { exact: true })).toHaveValue("Oda 9");
  await expect(
    add.getByRole("button", { name: "Planı kaydet" }),
  ).toBeDisabled();
  await add.getByRole("button", { name: "Geri dön" }).click();
  await expect(add).toHaveCount(0);
  await expect(btn(p, "Oda seç")).toContainText("Tüm ev");
  await p.locator(".room-list button").filter({ hasText: "Mutfak" }).click();
  await expect(btn(p, "Odayı sil")).toBeVisible();
  await btn(p, name).click();
  const edit = p.getByRole("dialog", { name });
  await expect(edit.getByLabel("Oda adı", { exact: true })).toHaveValue(
    "Mutfak",
  );
  await edit.getByRole("button", { name: "Kapat", exact: true }).click();
  await btn(p, "Oda seç").click();
  await menu.getByRole("button", { name: "Tüm ev" }).click();
  await expect(btn(p, name)).toHaveCount(0);
  await expect(btn(p, "Kiriş ve duvar detayı")).toHaveCount(0);
  await btn(p, "Oda seç").click();
  await expect(menu.getByRole("button", { name })).toHaveCount(0);
  await expect(menu.getByRole("button", { name: "Oda ekle" })).toBeVisible();
  await btn(p, "Oda seç").click();
  await btn(p, "Yapı").click();
  await expect(btn(p, name)).toHaveCount(0);
  await btn(p, "Duvar ve kiriş için oda seç").click();
  await p.locator(".room-list button").filter({ hasText: "Salon" }).click();
  await btn(p, "Yapı").click();
  await btn(p, name).click();
  await expect(edit.getByLabel("Oda adı", { exact: true })).toHaveValue(
    "Salon",
  );
  await edit.getByRole("button", { name: "Kapat", exact: true }).click();
  expect(await stored(p)).toEqual(before);
});
test("Telefonun oda menüsünde düzenleme yalnız seçilen odayı açar", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 780 });
  await p.goto("/?plan=110&view=2d");
  const menu = p.locator(".room-choice .popup");
  await btn(p, "Oda seç").click();
  await expect(menu.getByRole("button", { name: "Odayı düzenle" })).toHaveCount(
    0,
  );
  await menu.getByRole("button", { name: /Hobi odası/ }).click();
  await btn(p, "Oda seç").click();
  await menu.getByRole("button", { name: "Odayı düzenle" }).click();
  await expect(p.getByLabel("Oda adı", { exact: true })).toHaveValue(
    "Hobi odası",
  );
  await btn(p, "Kapat").click();
  await btn(p, "Oda seç").click();
  await menu.getByRole("button", { name: "Tüm ev" }).click();
  await btn(p, "Odalar").click();
  await expect(btn(p, "Odayı düzenle")).toHaveCount(0);
  await expect(btn(p, "Oda ekle")).toBeVisible();
});
