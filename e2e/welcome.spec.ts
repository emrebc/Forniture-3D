import { test, expect, type Page } from "@playwright/test";
import type { Project } from "../src/types";
function button(p: Page, name: string) {
  return p.getByRole("button", { name, exact: true });
}
function saved(p: Page) {
  return p.evaluate((): Project =>
    JSON.parse(
      localStorage.getItem(
        "forniture-3d.project." + localStorage.getItem("forniture-3d.active"),
      )!,
    ),
  );
}
test("Karşılama demosu serbestçe döner ve boş çizime aktarılmaz", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(p.getByRole("heading", { name: /hoş geldin/ })).toBeVisible();
  await expect(p.locator("nav, aside, .app, .tools")).toHaveCount(0);
  const demo = p.getByRole("slider", { name: "Örnek salonu döndür" });
  const box = (await demo.boundingBox())!;
  await p.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.55);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.42, {
    steps: 4,
  });
  await p.mouse.up();
  await expect(demo).not.toHaveAttribute("aria-valuenow", "32");
  await demo.press("Home");
  await expect(demo).toHaveAttribute("aria-valuenow", "32");
  await button(p, "Projeni oluştur").click();
  await expect(p.getByText("0 köşe", { exact: true })).toBeVisible();
  await expect(p.locator(".welcome,.app")).toHaveCount(0);
  await p.getByLabel("Proje adı", { exact: true }).fill("Deniz evi");
  await p.getByLabel("Duvar uzunluğu", { exact: true }).fill("450");
  await button(p, "Sağa duvar ekle").click();
  await p.getByLabel("Duvar uzunluğu", { exact: true }).fill("325");
  await button(p, "Aşağı duvar ekle").click();
  await button(p, "Odayı kapat").click();
  await button(p, "Kapat").click();
  await button(p, "Çizime dön").click();
  await expect(p.getByLabel("Proje adı", { exact: true })).toHaveValue(
    "Deniz evi",
  );
  expect(await p.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await button(p, "Projeyi oluştur").click();
  await expect(button(p, "Oda seç")).toContainText("14,63 m²");
  const data = await saved(p);
  expect(data.name).toBe("Deniz evi");
  expect(data.rooms).toHaveLength(1);
  expect(data.rooms[0].items).toEqual([]);
  expect(data.rooms[0].points).toEqual([
    { x: 0, y: 0 },
    { x: 450, y: 0 },
    { x: 450, y: 325 },
    { x: 0, y: 325 },
  ]);
  await button(p, "Karşılama sayfası").click();
  await button(p, "Projeni oluştur").click();
  await expect(p.getByText("0 köşe", { exact: true })).toBeVisible();
  await button(p, "Vazgeç").click();
  await button(p, "Proje aç").click();
  await p.getByRole("button", { name: /Deniz evi/ }).click();
  await expect(button(p, "Oda seç")).toContainText("14,63 m²");
  expect(await saved(p)).toEqual(data);
});
test("Salonda kiriş ve iki yöndeki duvar detayı alan, çakışma ve geçmişle tutarlı", async ({
  page: p,
}) => {
  await p.goto("/");
  const click = async (name: string) => button(p, name).click();
  await click("Projeni oluştur");
  await click("Dikdörtgen");
  await click("Projeyi oluştur");
  const panel = p.getByRole("dialog", { name: "Kiriş ve duvar detayı" });
  const fill = async (name: string, value: string) =>
    panel.getByLabel(name, { exact: true }).fill(value);
  await click("Kiriş ve duvar detayı");
  await click("Duvar çıkıntısı");
  await fill("A’dan uzaklık", "40");
  await fill("Uzunluk", "50");
  await fill("Derinlik", "30");
  await click("Çıkıntıyı ekle");
  await expect(button(p, "Oda seç")).toContainText("19,85 m²");
  await click("Yapı");
  await click("Kiriş ve duvar detayı");
  await click("Duvar girintisi");
  await fill("A’dan uzaklık", "75");
  await fill("Uzunluk", "100");
  await fill("Derinlik", "25");
  await click("Girintiyi ekle");
  await expect(button(p, "Oda seç")).toContainText("20,1 m²");
  await click("Geri al (⌘Z)");
  await expect(button(p, "Oda seç")).toContainText("19,85 m²");
  await click("Yinele (⇧⌘Z)");
  await click("Kiriş ve duvar detayı");
  await panel.getByLabel("Seçili duvar").selectOption("4");
  await fill("A’dan uzaklık", "30,5");
  await fill("Uzunluk", "210");
  await fill("Derinlik", "35");
  await fill("Tavandan sarkma", "42");
  await click("Kirişi ekle");
  await expect(button(p, "Oda seç")).toContainText("20,1 m²");
  const data = await saved(p);
  const room = data.rooms[0];
  expect(room.points).toHaveLength(12);
  expect(room.items[0]).toMatchObject({
    x: 225.5,
    y: 17.5,
    base: 228,
    w: 210,
    d: 35,
    h: 42,
    kind: "beam",
  });
  await click("Kiriş ve duvar detayı");
  await panel.getByLabel("Seçili duvar").selectOption("4");
  await expect(panel.getByRole("status")).toContainText("temas");
  await expect(button(p, "Kirişi ekle")).toBeDisabled();
  await click("Vazgeç");
  await p.locator(".modes button").last().click();
  await expect(p.locator(".modes button").last()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await saved(p)).toEqual(data);
});

test("Eski kayıt ve görünüm açılır, sonraki kayıtta plan listede tek kalır", async ({
  page: p,
}) => {
  await p.goto("/?plan=110&view=2d");
  await expect(button(p, "Oda seç")).toBeVisible();
  const project = await saved(p);
  await p.evaluate((project) => {
    localStorage.clear();
    localStorage.setItem("forma.project.daire-110", JSON.stringify(project));
    localStorage.setItem("forma.active", "daire-110");
    localStorage.setItem(
      "forma.view.daire-110",
      JSON.stringify({
        plan: true,
        all: false,
        focus: project.rooms[3].id,
      }),
    );
  }, project);
  await p.goto("/");
  await expect(p).toHaveTitle(/Forniture 3D/);
  await button(p, "Proje aç").click();
  await p.locator(".saved-list button").click();
  await expect(button(p, "Oda seç")).toContainText(project.rooms[3].name);
  await expect(p.locator(".modes button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await saved(p)).toEqual(project);
  await button(p, "Karşılama sayfası").click();
  await button(p, "Proje aç").click();
  await expect(p.locator(".saved-list button")).toHaveCount(1);
});
